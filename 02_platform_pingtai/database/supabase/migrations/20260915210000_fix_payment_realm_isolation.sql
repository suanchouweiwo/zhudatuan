begin;

select pg_advisory_xact_lock(hashtext('payment:realm-isolation:p0:v1'));

do $roles$
declare role_name text;
begin
  foreach role_name in array array['zhudatuanpaymentjob','hbbtznpaymentjob'] loop
    if not exists(select 1 from pg_roles where rolname=role_name) then
      if not coalesce((select rolsuper or rolcreaterole from pg_roles where rolname=current_user),false) then
        raise exception 'PAYMENT_JOB_ROLE_PREPROVISION_REQUIRED:%',role_name;
      end if;
      execute format('create role %I nologin noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls',role_name);
    end if;
    if exists(select 1 from pg_roles where rolname=role_name
      and (rolsuper or rolcreatedb or rolcreaterole or rolinherit or rolreplication or rolbypassrls)) then
      raise exception 'PAYMENT_JOB_ROLE_UNSAFE:%',role_name;
    end if;
    if not exists(select 1 from pg_auth_members membership
      where membership.roleid=to_regrole('shopjob') and membership.member=to_regrole(role_name)
        and membership.inherit_option and not membership.set_option) then
      if not coalesce((select rolsuper or rolcreaterole from pg_roles where rolname=current_user),false) then
        raise exception 'PAYMENT_JOB_ROLE_MEMBERSHIP_PREPROVISION_REQUIRED:%',role_name;
      end if;
      execute format('grant shopjob to %I with inherit true,set false',role_name);
    end if;
  end loop;
  if coalesce((select rolsuper or rolcreaterole from pg_roles where rolname=current_user),false) then
    alter role shopapp nologin password null noinherit;
    alter role shopread nologin password null noinherit;
  elsif exists(select 1 from pg_roles where rolname in('shopapp','shopread') and (rolcanlogin or rolinherit)) then
    raise exception 'RETIRED_PAYMENT_ROLE_PREPROVISION_REQUIRED';
  end if;
end
$roles$;

create table if not exists access.paymentjobscopebinding(
  database_role text primary key,
  realm_id text not null unique references identity.realm(id),
  mall_id text not null unique references organization.organization(id),
  data_scope_id text not null unique,
  status text not null check(status in('active','disabled')),
  created_at timestamptz not null,
  updated_at timestamptz not null
);

revoke all on access.paymentjobscopebinding from public,shopapp,shopjob,shopread,
  zhudatuanpaymentjob,hbbtznpaymentjob;

insert into access.paymentjobscopebinding(
  database_role,realm_id,mall_id,data_scope_id,status,created_at,updated_at
) values
  ('zhudatuanpaymentjob','realm:l0','mall-zhudatuan','organization-platform-root','active',
    '2026-09-15T13:00:00.000Z','2026-09-15T13:00:00.000Z'),
  ('hbbtznpaymentjob','realm:l1','mall:d1708f04df2dd8a61736852c4900fb43',
    'mall:d1708f04df2dd8a61736852c4900fb43','active',
    '2026-09-15T13:00:00.000Z','2026-09-15T13:00:00.000Z')
on conflict(database_role) do update set
  realm_id=excluded.realm_id,mall_id=excluded.mall_id,data_scope_id=excluded.data_scope_id,
  status=excluded.status,updated_at=excluded.updated_at;

create or replace function access.payment_job_mall_allowed(p_mall_id text)
returns boolean
language sql stable security definer
set search_path=pg_catalog,access,identity
set row_security=off
as $function$
  select exists(
    select 1
    from access.paymentjobscopebinding binding
    join identity.realm realm on realm.id=binding.realm_id and realm.mall_id=binding.mall_id and realm.status='active'
    where binding.database_role=session_user
      and binding.status='active'
      and binding.mall_id=p_mall_id
      and binding.data_scope_id=nullif(current_setting('app.scope_id',true),'')
      and binding.mall_id=nullif(current_setting('app.mall_id',true),'')
      and binding.realm_id=nullif(current_setting('app.realm_id',true),'')
      and current_setting('app.workload',true)='jobs'
  )
$function$;

revoke all on function access.payment_job_mall_allowed(text) from public,shopapp,shopjob,shopread;
grant execute on function access.payment_job_mall_allowed(text) to zhudatuanpaymentjob,hbbtznpaymentjob;

alter table payment.merchantreceipt enable row level security;
alter table payment.supplierrefundallocation enable row level security;

do $policies$
declare table_name text;
begin
  foreach table_name in array array[
    'allocation','attempt','capture','deadletterreview','effect','intent','intenttender','merchantreceipt',
    'observation','payment','prepay','providerattempt','recoverycase','recoveryrequest','refund',
    'refundcommand','refundtender'
  ] loop
    execute format('drop policy if exists appscope on payment.%I',table_name);
    execute format('drop policy if exists jobscope on payment.%I',table_name);
    execute format('drop policy if exists paymentjobscope on payment.%I',table_name);
    execute format(
      'create policy paymentjobscope on payment.%I for all to zhudatuanpaymentjob,hbbtznpaymentjob using(access.payment_job_mall_allowed(mall_id)) with check(access.payment_job_mall_allowed(mall_id))',
      table_name
    );
  end loop;
  drop policy if exists appscope on payment.supplierrefundallocation;
  drop policy if exists jobscope on payment.supplierrefundallocation;
  drop policy if exists paymentjobscope on payment.supplierrefundallocation;
  create policy paymentjobscope on payment.supplierrefundallocation for all
    to zhudatuanpaymentjob,hbbtznpaymentjob
    using(exists(select 1 from payment.refund refund
      where refund.id=supplierrefundallocation.refund_id and access.payment_job_mall_allowed(refund.mall_id)))
    with check(exists(select 1 from payment.refund refund
      where refund.id=supplierrefundallocation.refund_id and access.payment_job_mall_allowed(refund.mall_id)));
  drop policy if exists appscope on payment.tender;
  drop policy if exists jobscope on payment.tender;
end
$policies$;

revoke all privileges on all tables in schema payment from shopapp,shopjob,shopread;
revoke all privileges on all sequences in schema payment from shopapp,shopjob,shopread;
revoke all privileges on all functions in schema payment from shopapp,shopjob,shopread;
revoke all privileges on schema payment from shopapp,shopjob,shopread;

grant usage on schema payment,access to zhudatuanpaymentjob,hbbtznpaymentjob;
grant select,update on payment.intent,payment.intenttender to zhudatuanpaymentjob,hbbtznpaymentjob;
grant select,insert,update on payment.attempt,payment.providerattempt,payment.refund,payment.refundtender,
  payment.recoverycase,payment.capture,payment.supplierrefundallocation to zhudatuanpaymentjob,hbbtznpaymentjob;
grant select,insert,update on payment.payment to zhudatuanpaymentjob,hbbtznpaymentjob;
grant select,insert on payment.allocation,payment.merchantreceipt to zhudatuanpaymentjob,hbbtznpaymentjob;
grant select,insert on payment.observation to zhudatuanpaymentjob,hbbtznpaymentjob;
grant select,delete on payment.prepay to zhudatuanpaymentjob,hbbtznpaymentjob;

do $assert$
begin
  if exists(select 1 from pg_roles where rolname in('shopapp','shopread')
      and (rolcanlogin or rolsuper or rolcreatedb or rolcreaterole or rolinherit or rolreplication or rolbypassrls))
    or exists(select 1 from information_schema.role_table_grants
      where table_schema='payment' and grantee in('shopapp','shopjob','shopread'))
    or exists(select 1 from information_schema.role_usage_grants
      where object_schema='payment' and grantee in('shopapp','shopjob','shopread'))
    or exists(select 1 from information_schema.role_routine_grants
      where specific_schema='payment' and grantee in('shopapp','shopjob','shopread'))
    or exists(select 1 from (values('shopapp'),('shopjob'),('shopread')) role(name)
      where has_schema_privilege(role.name,'payment','USAGE'))
    or exists(select 1 from pg_policies
      where schemaname='payment' and policyname in('appscope','jobscope'))
    or exists(select 1 from pg_policies
      where schemaname='payment' and ('shopapp'=any(roles) or 'shopjob'=any(roles) or 'shopread'=any(roles)))
    or exists(select 1 from pg_class relation join pg_namespace namespace on namespace.oid=relation.relnamespace
      where namespace.nspname='payment' and relation.relkind in('r','p') and not relation.relrowsecurity)
    or (select count(*) from access.paymentjobscopebinding where status='active')<>2
    or exists(select 1 from pg_roles where rolname in('zhudatuanpaymentjob','hbbtznpaymentjob')
      and (rolsuper or rolcreatedb or rolcreaterole or rolinherit or rolreplication or rolbypassrls)) then
    raise exception 'PAYMENT_REALM_ISOLATION_INCOMPLETE';
  end if;
end
$assert$;

commit;
