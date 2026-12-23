import { createHash, randomUUID } from 'node:crypto';
import type { ModuleContext } from '../../../bootstrap/ModuleRegistry';
import { AUDIT_SINK } from '../../../foundation/application/AuditSink';
import { ModuleOperations, type OperationActions, requireAccess, rowResult } from '../../../foundation/application/ModuleOperations';
import { bodyRecord, keysetResult, queryPage, textField } from '../../../foundation/interface/Validation';
import { DATABASE_POOL } from '../../../foundation/persistence/Pool';

export function qualificationOperations(context: ModuleContext): ModuleOperations {
  const pool = context.container.get(DATABASE_POOL);
  return new ModuleOperations('qualification', pool, context.container.get(AUDIT_SINK), qualificationActions());
}

export function qualificationActions(): OperationActions {
  return {
    'qualification.center.read': async (request, database) => {
      const access = requireAccess(request);
      const page = queryPage(request, 200);
      const result = await database.query(`select policy.id,policy.name,policy.status,policy.active_version,policy.updated_at,version.rule,version.published_at
        from qualification.policy policy left join qualification.policyversion version on version.policy_id=policy.id and version.version=policy.active_version
        where policy.scope_id=$1 and ($2::timestamptz is null or (policy.updated_at,policy.id)<($2::timestamptz,$3))
        order by policy.updated_at desc,policy.id desc limit $4`, [access.scope.id, page.sort, page.id, page.fetch]);
      return keysetResult(result, page, 'updated_at');
    },
    'qualification.decisions.preview': async (request, database) => {
      const access = requireAccess(request);
      const body = bodyRecord(request);
      const result = await database.query(`select policy.id policy_id,policy.active_version policy_version,
        case when profile.status='active'
          and coalesce(v.rule->>'effect','') <> 'deny' and coalesce(v.rule->>'allowed','true') <> 'false'
          and (coalesce(v.rule->'cityCodes','[]'::jsonb)='[]'::jsonb or (v.rule->'cityCodes') ? profile.city_code)
          and not exists(select 1 from jsonb_array_elements_text(v.rule->'requiredTags') required(code) where not exists(select 1 from qualification.tag t where t.member_id=profile.member_id and t.code=required.code and (t.effective_at is null or t.effective_at<=now()) and (t.expires_at is null or t.expires_at>now())))
          and not exists(select 1 from qualification.tag t where t.member_id=profile.member_id and (v.rule->'excludedTags') ? t.code and (t.effective_at is null or t.effective_at<=now()) and (t.expires_at is null or t.expires_at>now()))
          and (not exists(select 1 from qualification.resource r where r.policy_id=policy.id and r.policy_version=policy.active_version)
            or exists(select 1 from qualification.resource r where r.policy_id=policy.id and r.policy_version=policy.active_version and r.resource_id=$3))
          then 'eligible' else 'ineligible' end decision
        from qualification.policy policy join qualification.profile profile on profile.scope_id=policy.scope_id and profile.member_id=$2
        join qualification.policyversion v on v.policy_id=policy.id and v.version=policy.active_version
        where policy.scope_id=$1 and policy.status='published' order by policy.id`, [access.scope.id, textField(body, 'member'), textField(body, 'resource')]);
      return { status: 200, body: { decisions: result.rows } };
    },
    'qualification.policies.manage': async (request, database) => {
      const access = requireAccess(request);
      const body = bodyRecord(request);
      const id = request.input.path.policyid!;
      const rule = body.rule;
      if (rule === null || typeof rule !== 'object' || Array.isArray(rule)) throw new Error('VALIDATION_FAILED:rule');
      const hash = createHash('sha256').update(JSON.stringify(rule)).digest('hex');
      const result = await database.query<{active_version:number}>(`
          insert into qualification.policy(id,scope_id,name,status,active_version,created_at,updated_at) values($1,$2,$3,'published',1,clock_timestamp(),clock_timestamp())
          on conflict(id) do update set name=excluded.name,status='published',active_version=coalesce(qualification.policy.active_version,0)+1,updated_at=clock_timestamp()
          where qualification.policy.scope_id=$2 returning *
        `,
      [id, (access.scope.id==='tenant-zhudatuan' && access.governance?.governanceLevel==='administrator' && !access.governance.isExactOwner && access.actor.target==='console' ? 'mall-zhudatuan' : access.scope.id), textField(body, 'name')]);
      const target=result.rows[0];
      if(!target)throw new Error('VERSION_CONFLICT');
      await database.query('insert into qualification.policyversion(policy_id,version,rule,rule_hash,published_at,created_by) values ($1,$2,$3::jsonb,$4,clock_timestamp(),$5)',[id,target.active_version,JSON.stringify(rule),hash,access.actor.id]);
      const resources=(rule as Record<string,unknown>).resources;
      if(result.rows.length && resources!==undefined){
        if(!Array.isArray(resources))throw new Error('VALIDATION_FAILED:resources');
        for(const resource of resources){
          if(!resource || !['product','sku','listing'].includes(resource.kind) || typeof resource.id!=='string'||!resource.id.trim())throw new Error('VALIDATION_FAILED:resources');
          await database.query('insert into qualification.resource(policy_id,policy_version,kind,resource_id) values ($1,$2,$3,$4)',[id,target.active_version,resource.kind,resource.id]);
        }
      }
      return rowResult(result);
    },
  };
}
