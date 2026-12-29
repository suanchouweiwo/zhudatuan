import type { ModuleContext } from '../../bootstrap/ModuleRegistry';
import { AUDIT_SINK } from '../../foundation/application/AuditSink';
import { ModuleOperations, requireAccess } from '../../foundation/application/ModuleOperations';
import { keysetResult, queryPage } from '../../foundation/interface/Validation';
import { DATABASE_POOL } from '../../foundation/persistence/Pool';
import { WEB_BENEFIT_OPERATION_IDS } from './WebBusinessOperationIds';

export function webBenefitOperations(context: ModuleContext): ModuleOperations {
  const pool = context.container.get(DATABASE_POOL);
  return new ModuleOperations('benefit', pool, context.container.get(AUDIT_SINK), {
    'benefit.accounts.read': async (request, database) => {
      const access = requireAccess(request);
      const page = queryPage(request);
      const result = await database.query(`select * from (select account.id,account.kind,account.currency,balance.available_minor::float8 available_minor,
        balance.reserved_minor::float8 reserved_minor,account.version,
        coalesce((select jsonb_agg(jsonb_build_object('id',lot.id,'remainingMinor',lot.remaining_minor,'effectiveAt',lot.effective_at,
          'expiresAt',lot.expires_at,'state',lot.state) order by lot.effective_at,lot.id) from benefit.lot lot where lot.account_id=account.id
          and lot.state in('pending','active')),'[]'::jsonb) lots,null::jsonb trial
        from benefit.web_account_balance($1,$2) balance join benefit.account account on account.id=balance.account_id
        union all select w.account_id,'welfare','CNY',w.available::float8,0,1,'[]'::jsonb,
          jsonb_build_object('employee',w.employee_no,'enterprise',w.enterprise,'budget',w.budget,'stage',w.stage)
          from benefit.trial_wallet($1,$2) w
        union all select w.account_id,w.kind,'CNY',w.available::float8,0,1,'[]'::jsonb,
         jsonb_build_object('employee',w.employee_no,'enterprise',w.enterprise,'department',w.department,'announcements',benefit.employee_announcements($1,$2),'pilot',true,'stage','bound')
         from benefit.pilot_wallet($1,$2) w) account
        where ($3::text is null or (account.kind,account.id)>($3,$4))
        order by account.kind,account.id limit $5`, [access.membership.id, access.actor.session, page.sort, page.id, page.fetch]);
      return keysetResult(result, page, 'kind');
    },
    'benefit.ledgers.read': async (request, database) => {
      const access = requireAccess(request);
      const page = queryPage(request);
      const result = await database.query(`select ledger.id,ledger.account_id account,ledger.kind,ledger.currency,
        ledger.amount_minor::float8 "amountMinor",ledger.reference_type "referenceType",ledger.reference_id "referenceId",
        ledger.description,ledger.occurred_at "occurredAt" from (select * from benefit.web_ledger($1,$2)
          union all select x->>'id',w.account_id,'welfare','CNY',(x->>'amountMinor')::bigint,x->>'referenceType',x->>'referenceId',
          '测试员工福利券',(x->>'occurredAt')::timestamptz from benefit.trial_wallet($1,$2) w cross join lateral jsonb_array_elements(w.history) x
        union all select x->>'id',w.account_id,w.kind,'CNY',(x->>'amountMinor')::bigint,x->>'referenceType',x->>'referenceId',
          case when w.kind='meal' then '测试餐卡' else '测试福利卡' end,(x->>'occurredAt')::timestamptz from benefit.pilot_wallet($1,$2) w cross join lateral jsonb_array_elements(w.history) x) ledger
        where ($3::timestamptz is null or (ledger.occurred_at,ledger.id)<($3::timestamptz,$4))
        order by ledger.occurred_at desc,ledger.id desc limit $5`,
      [access.membership.id, access.actor.session, page.sort, page.id, page.fetch]);
      return keysetResult(result, page, 'occurredAt');
    },
  }, WEB_BENEFIT_OPERATION_IDS);
}
