begin;

do $precondition$
begin
  if not exists(
      select 1 from runtime.schemaversion where version='20260913020000'
    )
    or to_regprocedure('finance.require_policy_action_proof(text,text,text,bigint,text)') is null
    or to_regprocedure('finance.require_repair_action_proof(text,text,text,text,text,bigint,text)') is null
    or to_regprocedure('finance.manage_configurable_policy(text,text,text,text,bigint,text,text,text,jsonb,text)') is null
    or to_regprocedure('finance.decide_reconciliation_repair(text,text,text,text,bigint,text,text,jsonb,text)') is null
  then
    raise exception 'FINANCE_MINIMAL_APPROVAL_PRECONDITION_FAILED';
  end if;
end
$precondition$;

-- Compatibility boundary: the API already derives actor, scope, idempotency,
-- expected version and request hash from the authenticated request.  Keep that
-- binding, but stop waiting for the retired SMS/Step-Up authorization marker.
create or replace function finance.require_policy_action_proof(
  p_scope text,
  p_actor text,
  p_idempotency text,
  p_expected_version bigint,
  p_request_hash text
) returns boolean
language plpgsql volatile security definer
set search_path=access,finance,pg_temp as $function$
begin
  if p_scope is null or p_scope=''
    or p_actor is null or p_actor=''
    or p_idempotency is null or p_idempotency='' or length(p_idempotency)>255
    or p_expected_version is null or p_expected_version<0
    or p_request_hash is null or p_request_hash!~'^[0-9a-f]{64}$'
    or current_setting('app.workload',true)<>'api'
    or current_setting('app.scope_id',true) is distinct from p_scope
    or current_setting('app.actor_id',true) is distinct from p_actor
    or not access.scope_allowed(p_scope)
  then
    raise exception 'FINANCE_POLICY_CONTEXT_INVALID';
  end if;
  return true;
end
$function$;

create or replace function finance.require_repair_action_proof(
  p_operation text,
  p_resource text,
  p_scope text,
  p_actor text,
  p_idempotency text,
  p_expected_version bigint,
  p_request_hash text
) returns boolean
language plpgsql volatile security definer
set search_path=access,finance,pg_temp as $function$
begin
  if p_operation not in(
      'finance.reconciliationrepairs.submit',
      'finance.reconciliationrepairs.decide',
      'finance.reconciliationrepairs.reverse'
    )
    or p_resource is null or p_resource=''
    or p_scope is null or p_scope=''
    or p_actor is null or p_actor=''
    or p_idempotency is null or p_idempotency='' or length(p_idempotency)>255
    or p_expected_version is null or p_expected_version<0
    or p_request_hash is null or p_request_hash!~'^[0-9a-f]{64}$'
    or current_setting('app.workload',true)<>'api'
    or current_setting('app.scope_id',true) is distinct from p_scope
    or current_setting('app.actor_id',true) is distinct from p_actor
    or not access.scope_allowed(p_scope)
  then
    raise exception 'FINANCE_REPAIR_CONTEXT_INVALID';
  end if;
  return true;
end
$function$;

revoke all on function finance.require_policy_action_proof(text,text,text,bigint,text)
  from public,anon,authenticated,service_role,shopapp,shopjob;
revoke all on function finance.require_repair_action_proof(text,text,text,text,text,bigint,text)
  from public,anon,authenticated,service_role,shopapp,shopjob;

insert into runtime.schemaversion(version,checksum)
values('20260913022000','0b4468e7664430ebdee8e8429a4f7fb349d227a0c0ed6e2b7ed66c731ac8f7be');

do $assert$
declare
  policy_gate text:=pg_get_functiondef(
    'finance.require_policy_action_proof(text,text,text,bigint,text)'::regprocedure
  );
  repair_gate text:=pg_get_functiondef(
    'finance.require_repair_action_proof(text,text,text,text,text,bigint,text)'::regprocedure
  );
  policy_workflow text:=pg_get_functiondef(
    'finance.manage_configurable_policy(text,text,text,text,bigint,text,text,text,jsonb,text)'::regprocedure
  );
  repair_workflow text:=pg_get_functiondef(
    'finance.decide_reconciliation_repair(text,text,text,text,bigint,text,text,jsonb,text)'::regprocedure
  );
begin
  if policy_gate like '%policyactionauthorization%'
    or repair_gate like '%repairactionauthorization%'
    or policy_gate not like '%app.actor_id%'
    or policy_gate not like '%access.scope_allowed%'
    or repair_gate not like '%app.actor_id%'
    or repair_gate not like '%access.scope_allowed%'
    or policy_workflow not like '%FINANCE_POLICY_SEPARATION_REQUIRED%'
    or repair_workflow not like '%FINANCE_REPAIR_FOUR_EYES_REQUIRED%'
    or not exists(
      select 1 from runtime.schemaversion
      where version='20260913022000'
        and checksum='0b4468e7664430ebdee8e8429a4f7fb349d227a0c0ed6e2b7ed66c731ac8f7be'
    )
  then
    raise exception 'FINANCE_MINIMAL_APPROVAL_INCOMPLETE';
  end if;
end
$assert$;

commit;
