begin;

select pg_advisory_xact_lock(hashtext('sfl:h6-hosted-l2:scope:v1'));

do $precondition$
begin
  if to_regclass('organization.node') is null
    or to_regclass('organization.nodeclosure') is null
    or to_regclass('identity.realm') is null
    or to_regclass('access.platformowner') is null
    or to_regprocedure('identity.realm_contains_account_realm(text,text)') is null then
    raise exception 'H6_HOSTED_L2_SCOPE_PREDECESSOR_INVALID';
  end if;
  if not exists(select 1 from organization.node
      where id='node:hbbtzn:l1' and line_id='line:zhudatuan:commerce:v1'
        and sovereignty_tier='sovereign' and node_profile='operating_mall' and status='active') then
    raise exception 'H6_HOSTED_L2_EXECUTION_HOST_INVALID';
  end if;
end
$precondition$;

create table if not exists organization.hostednoderuntimebinding(
  node_id text primary key references organization.node(id),
  logical_owner_node_id text not null unique references organization.node(id),
  execution_host_node_id text not null references organization.node(id),
  realm_id text not null unique references identity.realm(id),
  mall_id text not null unique references organization.organization(id),
  data_scope_ref text not null unique,
  permission_binding_set_ref text not null unique,
  status text not null check(status in('provisioning','shadow','active','suspended')),
  created_at timestamptz not null,
  updated_at timestamptz not null,
  check(node_id=logical_owner_node_id and node_id<>execution_host_node_id)
);

insert into organization.organization(id,kind,parent_id,name,timezone,status,version,created_at,updated_at)
values('platform:hbbtzn-h6:l2','platform',null,'H6 Hosted L2 独立数据根','Asia/Shanghai','active',1,
  '2026-09-15T08:30:00.000Z','2026-09-15T08:30:00.000Z')
on conflict(id) do nothing;

insert into organization.organization(id,kind,parent_id,name,timezone,status,version,created_at,updated_at)
values('mall:hbbtzn-h6:l2','mall','platform:hbbtzn-h6:l2','H6 商城','Asia/Shanghai','active',1,
  '2026-09-15T08:30:00.000Z','2026-09-15T08:30:00.000Z')
on conflict(id) do nothing;

insert into organization.unitclosure(ancestor_id,descendant_id,depth) values
  ('platform:hbbtzn-h6:l2','platform:hbbtzn-h6:l2',0),
  ('mall:hbbtzn-h6:l2','mall:hbbtzn-h6:l2',0),
  ('platform:hbbtzn-h6:l2','mall:hbbtzn-h6:l2',1)
on conflict(ancestor_id,descendant_id) do nothing;

insert into identity.realm(
  id,node_id,status,created_at,updated_at,version,node_profile,mall_id,host_node_id,host_node_profile
) values(
  'realm:hbbtzn-h6-l2','node:hbbtzn-h6:l2','disabled','2026-09-15T08:30:00.000Z',
  '2026-09-15T08:30:00.000Z',0,'operating_mall','mall:hbbtzn-h6:l2',null,null
)
on conflict(id) do nothing;

insert into identity.realmentry(host,realm_id,kind,status,created_at) values
  ('accounts.h6.shadow.hbbtzn.invalid','realm:hbbtzn-h6-l2','accounts','disabled','2026-09-15T08:30:00.000Z'),
  ('api.h6.shadow.hbbtzn.invalid','realm:hbbtzn-h6-l2','api','disabled','2026-09-15T08:30:00.000Z'),
  ('h6.shadow.hbbtzn.invalid','realm:hbbtzn-h6-l2','storefront','disabled','2026-09-15T08:30:00.000Z')
on conflict(host) do nothing;

insert into identity.realmtarget(
  realm_id,surface,target,membership_client,membership_organization_id,application_slug,
  return_origin,created_at,node_profile
) values
  ('realm:hbbtzn-h6-l2','admin','console','operator','mall:hbbtzn-h6:l2',null,
    'https://console.h6.shadow.hbbtzn.invalid','2026-09-15T08:30:00.000Z','operating_mall'),
  ('realm:hbbtzn-h6-l2','consumer','storefront','storefront','mall:hbbtzn-h6:l2','hbbtzn-h6-shadow',
    'https://h6.shadow.hbbtzn.invalid','2026-09-15T08:30:00.000Z','operating_mall')
on conflict(realm_id,target) do nothing;

insert into organization.node(
  id,line_id,sovereignty_tier,node_profile,realm_id,mall_id,status,created_at,updated_at
) values(
  'node:hbbtzn-h6:l2','line:zhudatuan:commerce:v1','hosted','operating_mall',
  'realm:hbbtzn-h6-l2','mall:hbbtzn-h6:l2','provisioning','2026-09-15T08:30:00.000Z','2026-09-15T08:30:00.000Z'
)
on conflict(id) do nothing;

insert into organization.noderelation(
  line_id,node_id,parent_node_id,original_parent_node_id,signed_level,host_sovereign_node_id,
  relation_version,effective_at
) select
  'line:zhudatuan:commerce:v1','node:hbbtzn-h6:l2','node:hbbtzn:l1','node:hbbtzn:l1',
  'L2','node:hbbtzn:l1',1,greatest(parent.effective_at,'2026-09-15T08:30:00.000Z'::timestamptz)+interval '1 microsecond'
from organization.noderelation parent
where parent.line_id='line:zhudatuan:commerce:v1' and parent.node_id='node:hbbtzn:l1'
  and parent.superseded_at is null
  and not exists(select 1 from organization.noderelation
    where line_id='line:zhudatuan:commerce:v1' and node_id='node:hbbtzn-h6:l2' and relation_version=1);

insert into organization.hostednodeprovisioning(
  idempotency_key,request_hash,node_id,line_id,parent_node_id,realm_id,node_profile,mall_id,signed_level,
  host_sovereign_node_id,relation_version,effective_at,requested_by,trace_id,created_at
) select
  'h6-hosted-l2-production-v1',
  encode(public.digest(convert_to(jsonb_build_object(
    'effective_at',to_char(relation.effective_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'idempotency_key','h6-hosted-l2-production-v1',
    'mall_id','mall:hbbtzn-h6:l2','node_id','node:hbbtzn-h6:l2','node_profile','operating_mall',
    'parent_node_id','node:hbbtzn:l1','realm_id','realm:hbbtzn-h6-l2','requested_by','release:h6-hosted-l2',
    'signed_level','L2','trace_id','trace:h6-hosted-l2-production-v1'
  )::text,'UTF8'),'sha256'),'hex'),
  'node:hbbtzn-h6:l2','line:zhudatuan:commerce:v1','node:hbbtzn:l1','realm:hbbtzn-h6-l2',
  'operating_mall','mall:hbbtzn-h6:l2','L2','node:hbbtzn:l1',1,relation.effective_at,
  'release:h6-hosted-l2','trace:h6-hosted-l2-production-v1','2026-09-15T08:30:00.000Z'
from organization.noderelation relation
where relation.line_id='line:zhudatuan:commerce:v1' and relation.node_id='node:hbbtzn-h6:l2'
  and relation.relation_version=1
on conflict(idempotency_key) do nothing;

insert into organization.hostednoderuntimebinding(
  node_id,logical_owner_node_id,execution_host_node_id,realm_id,mall_id,data_scope_ref,
  permission_binding_set_ref,status,created_at,updated_at
) values(
  'node:hbbtzn-h6:l2','node:hbbtzn-h6:l2','node:hbbtzn:l1','realm:hbbtzn-h6-l2',
  'mall:hbbtzn-h6:l2','data-scope:hbbtzn-h6:l2','permission-binding:hbbtzn-h6:l2',
  'provisioning','2026-09-15T08:30:00.000Z','2026-09-15T08:30:00.000Z'
)
on conflict(node_id) do nothing;

do $bind_owner$
declare
  v_member_id text;
  v_principal_id text;
begin
  select membership.member_id,profile.principal_id into v_member_id,v_principal_id
  from access.platformowner owner
  join access.membership membership on membership.id=owner.membership_id and membership.status='active'
  join member.profile profile on profile.id=membership.member_id and profile.status='active'
  where owner.singleton=true and owner.state='active';
  if not found then raise exception 'H6_HOSTED_L2_OWNER_MISSING'; end if;

  insert into identity.account(
    id,realm_id,legacy_principal_id,status,credential_version,assurance_level,created_at,updated_at,version
  ) values(
    'account:realm:hbbtzn-h6-l2:owner','realm:hbbtzn-h6-l2',v_principal_id,'active',1,0,
    '2026-09-15T08:30:00.000Z','2026-09-15T08:30:00.000Z',0
  ) on conflict(id) do nothing;

  insert into access.membership(
    id,member_id,organization_id,client,status,access_version,joined_at,realm_id,account_id,node_profile
  ) values(
    'membership:hbbtzn-h6:l2:owner',v_member_id,'mall:hbbtzn-h6:l2','operator','active',1,
    '2026-09-15T08:30:00.000Z','realm:hbbtzn-h6-l2','account:realm:hbbtzn-h6-l2:owner','operating_mall'
  ) on conflict(id) do nothing;
end
$bind_owner$;

insert into access.role(id,scope_id,name,status,version)
values('role:hbbtzn-h6:l2:owner','mall:hbbtzn-h6:l2','H6 Hosted L2 所有者','active',1)
on conflict(id) do nothing;

insert into access.rolepermission(role_id,permission_id,effect)
select 'role:hbbtzn-h6:l2:owner',mapping.permission_id,mapping.effect
from access.rolepermission mapping
join access.permission permission on permission.id=mapping.permission_id
where mapping.role_id='role-platform-owner-v2'
  and permission.code not like 'payment.%'
on conflict(role_id,permission_id,effect) do nothing;

insert into access.membershiprole(membership_id,role_id,effective_at)
values('membership:hbbtzn-h6:l2:owner','role:hbbtzn-h6:l2:owner','2026-09-15T08:30:00.000Z')
on conflict(membership_id,role_id,effective_at) do nothing;

insert into access.scopegrant(
  id,membership_id,scope_kind,scope_id,scope_path,effect,effective_at,access_version
) values(
  'scope:hbbtzn-h6:l2:owner:mall','membership:hbbtzn-h6:l2:owner','mall','mall:hbbtzn-h6:l2',
  'mall:hbbtzn-h6:l2','allow','2026-09-15T08:30:00.000Z',1
)
on conflict(id) do nothing;

do $assert$
begin
  if not exists(select 1 from organization.hostednoderuntimebinding binding
      where binding.node_id='node:hbbtzn-h6:l2' and binding.logical_owner_node_id=binding.node_id
        and binding.execution_host_node_id='node:hbbtzn:l1' and binding.realm_id='realm:hbbtzn-h6-l2'
        and binding.mall_id='mall:hbbtzn-h6:l2' and binding.data_scope_ref='data-scope:hbbtzn-h6:l2'
        and binding.permission_binding_set_ref='permission-binding:hbbtzn-h6:l2' and binding.status='provisioning')
    or not exists(select 1 from organization.noderelation relation
      where relation.node_id='node:hbbtzn-h6:l2' and relation.parent_node_id='node:hbbtzn:l1'
        and relation.signed_level='L2' and relation.host_sovereign_node_id='node:hbbtzn:l1'
        and relation.relation_version=1 and relation.superseded_at is null)
    or not exists(select 1 from organization.nodeclosure
      where descendant_node_id='node:hbbtzn-h6:l2' and ancestor_node_id='node:hbbtzn:l1' and depth=1)
    or not exists(select 1 from organization.nodeclosure
      where descendant_node_id='node:hbbtzn-h6:l2' and ancestor_node_id='node:zhudatuan:l0' and depth=2)
    or not exists(select 1 from access.membership membership
      where membership.id='membership:hbbtzn-h6:l2:owner' and membership.realm_id='realm:hbbtzn-h6-l2'
        and membership.account_id='account:realm:hbbtzn-h6-l2:owner'
        and membership.organization_id='mall:hbbtzn-h6:l2' and membership.status='active')
    or not exists(select 1 from access.membershiprole
      where membership_id='membership:hbbtzn-h6:l2:owner' and role_id='role:hbbtzn-h6:l2:owner')
    or exists(select 1 from access.rolepermission mapping
      join access.permission permission on permission.id=mapping.permission_id
      where mapping.role_id='role:hbbtzn-h6:l2:owner' and permission.code like 'payment.%')
    or not exists(select 1 from access.scopegrant
      where membership_id='membership:hbbtzn-h6:l2:owner' and scope_id='mall:hbbtzn-h6:l2' and effect='allow')
    or exists(select 1 from organization.membernoderegistration registration
      where (registration.realm_id='realm:hbbtzn-h6-l2' and registration.registration_host_node_id='node:hbbtzn:l1')
        or (registration.realm_id='realm:l1' and registration.registration_host_node_id='node:hbbtzn-h6:l2'))
    or exists(select 1 from access.membership membership
      where membership.id<>'membership:hbbtzn-h6:l2:owner' and membership.realm_id<>'realm:hbbtzn-h6-l2'
        and membership.organization_id='mall:hbbtzn-h6:l2') then
    raise exception 'H6_HOSTED_L2_SCOPE_MIGRATION_INCOMPLETE';
  end if;
end
$assert$;

commit;
