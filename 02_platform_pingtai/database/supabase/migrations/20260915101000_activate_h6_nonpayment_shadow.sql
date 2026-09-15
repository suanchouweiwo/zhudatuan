begin;

select pg_advisory_xact_lock(hashtext('sfl:h6-hosted-l2:nonpayment-shadow:v1'));

do $precondition$
begin
  if not exists(select 1 from organization.hostednoderuntimebinding
      where node_id='node:hbbtzn-h6:l2'
        and logical_owner_node_id='node:hbbtzn-h6:l2'
        and execution_host_node_id='node:hbbtzn:l1'
        and realm_id='realm:hbbtzn-h6-l2'
        and mall_id='mall:hbbtzn-h6:l2'
        and data_scope_ref='data-scope:hbbtzn-h6:l2'
        and permission_binding_set_ref='permission-binding:hbbtzn-h6:l2') then
    raise exception 'H6_NONPAYMENT_SHADOW_BINDING_MISSING';
  end if;
  if exists(select 1 from access.rolepermission mapping
      join access.permission permission on permission.id=mapping.permission_id
      where mapping.role_id='role:hbbtzn-h6:l2:owner' and permission.code like 'payment.%') then
    raise exception 'H6_NONPAYMENT_SHADOW_PAYMENT_PERMISSION_PRESENT';
  end if;
end
$precondition$;

update identity.realm
set status='active',updated_at='2026-09-15T09:10:00.000Z',version=greatest(version,1)
where id='realm:hbbtzn-h6-l2';

update identity.realmentry
set status='active'
where realm_id='realm:hbbtzn-h6-l2'
  and host in(
    'accounts.h6.shadow.hbbtzn.invalid',
    'api.h6.shadow.hbbtzn.invalid',
    'h6.shadow.hbbtzn.invalid'
  );

update organization.node
set status='active',updated_at='2026-09-15T09:10:00.000Z'
where id='node:hbbtzn-h6:l2';

update organization.hostednoderuntimebinding
set status='shadow',updated_at='2026-09-15T09:10:00.000Z'
where node_id='node:hbbtzn-h6:l2';

do $assert$
begin
  if not exists(select 1 from identity.realm
      where id='realm:hbbtzn-h6-l2' and node_id='node:hbbtzn-h6:l2'
        and mall_id='mall:hbbtzn-h6:l2' and status='active')
    or (select count(*) from identity.realmentry
      where realm_id='realm:hbbtzn-h6-l2' and status='active') <> 3
    or not exists(select 1 from organization.node
      where id='node:hbbtzn-h6:l2' and sovereignty_tier='hosted'
        and node_profile='operating_mall' and status='active')
    or not exists(select 1 from organization.hostednoderuntimebinding
      where node_id='node:hbbtzn-h6:l2' and logical_owner_node_id='node:hbbtzn-h6:l2'
        and execution_host_node_id='node:hbbtzn:l1' and realm_id='realm:hbbtzn-h6-l2'
        and mall_id='mall:hbbtzn-h6:l2' and data_scope_ref='data-scope:hbbtzn-h6:l2'
        and permission_binding_set_ref='permission-binding:hbbtzn-h6:l2' and status='shadow')
    or exists(select 1 from access.rolepermission mapping
      join access.permission permission on permission.id=mapping.permission_id
      where mapping.role_id='role:hbbtzn-h6:l2:owner' and permission.code like 'payment.%')
    or exists(select 1 from identity.realmentry
      where realm_id='realm:hbbtzn-h6-l2' and host='h6.hbbtzn.com') then
    raise exception 'H6_NONPAYMENT_SHADOW_ACTIVATION_INCOMPLETE';
  end if;
end
$assert$;

commit;
