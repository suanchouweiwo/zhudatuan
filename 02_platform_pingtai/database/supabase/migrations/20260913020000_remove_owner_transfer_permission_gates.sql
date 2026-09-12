begin;

drop trigger if exists platform_owner_operator_coverage_permission on access.permission;
drop trigger if exists platform_owner_operator_coverage_role on access.role;
drop trigger if exists platform_owner_operator_coverage_rolepermission on access.rolepermission;
drop trigger if exists platform_owner_operator_coverage_capability on capability.capability;
drop trigger if exists platform_owner_operator_coverage_entitlement on capability.entitlement;
drop trigger if exists platform_owner_operator_coverage_operation on capability.operation;
drop function if exists access.enforce_platform_owner_operator_coverage();

drop function if exists access.create_owner_transfer(text,text,text,text,bigint,bigint);
drop function if exists access.commit_owner_transfer(text,text,text,text,bigint,bigint,bigint);
drop function if exists access.cancel_owner_transfer(text,text,text,text,bigint,bigint,bigint,text);
drop function if exists access.expire_owner_transfers();

drop policy if exists owneractionproof_shopapp on access.owneractionproof;
revoke all on table access.owneractionproof from shopapp;
drop table if exists access.owneractionproof;

delete from access.membershiprole where role_id='role-platform-owner-successor-v1';
delete from access.rolepermission where role_id='role-platform-owner-successor-v1';
delete from access.role where id='role-platform-owner-successor-v1';

delete from capability.entitlement where capability_id in(
  'identity.stepup.start',
  'identity.stepup.complete',
  'access.ownership.transfers.preview',
  'access.ownership.transfers.accept.preview',
  'access.ownership.transfers.cancel.preview',
  'access.roles.manage',
  'access.scopes.manage',
  'capability.assignments.manage',
  'capability.assignments.read',
  'channel.quotas.manage'
);
delete from capability.dependency where capability_id in(
  'identity.stepup.start',
  'identity.stepup.complete',
  'access.ownership.transfers.preview',
  'access.ownership.transfers.accept.preview',
  'access.ownership.transfers.cancel.preview',
  'access.roles.manage',
  'access.scopes.manage',
  'capability.assignments.manage',
  'capability.assignments.read',
  'channel.quotas.manage'
) or depends_on_id in(
  'identity.stepup.start',
  'identity.stepup.complete',
  'access.ownership.transfers.preview',
  'access.ownership.transfers.accept.preview',
  'access.ownership.transfers.cancel.preview',
  'access.roles.manage',
  'access.scopes.manage',
  'capability.assignments.manage',
  'capability.assignments.read',
  'channel.quotas.manage'
);
delete from capability.capability where id in(
  'identity.stepup.start',
  'identity.stepup.complete',
  'access.ownership.transfers.preview',
  'access.ownership.transfers.accept.preview',
  'access.ownership.transfers.cancel.preview',
  'access.roles.manage',
  'access.scopes.manage',
  'capability.assignments.manage',
  'capability.assignments.read',
  'channel.quotas.manage'
);
delete from runtime.operation where id in(
  'identity.stepup.start',
  'identity.stepup.complete',
  'access.ownership.transfers.preview',
  'access.ownership.transfers.accept.preview',
  'access.ownership.transfers.cancel.preview',
  'access.roles.manage',
  'access.scopes.manage',
  'capability.assignments.manage',
  'capability.assignments.read',
  'channel.quotas.manage'
);

alter table access.ownertransfer
  drop column if exists cooling_until,
  drop column if exists expires_at;

update access.ownertransfer transfer
set target_access_version=membership.access_version
from access.membership membership
where transfer.state='pending_acceptance' and membership.id=transfer.target_membership_id;

create function access.create_owner_transfer(
  p_transfer text,
  p_actor text,
  p_session text,
  p_target_membership text,
  p_former_owner_mode text,
  p_former_owner_role text,
  p_former_owner_role_version bigint,
  p_ownership_version bigint,
  p_target_access_version bigint
) returns jsonb
language plpgsql security definer set search_path=pg_catalog,pg_temp as $function$
declare
  ownerrow access.platformowner%rowtype;
  requested timestamptz:=clock_timestamp();
  target_member text;
  target_principal text;
  target_display_name text;
begin
  if current_setting('transaction_isolation')<>'serializable' then
    raise exception 'OWNER_TRANSFER_SERIALIZABLE_REQUIRED';
  end if;
  if nullif(current_setting('app.actor_id',true),'')<>p_actor
    or nullif(current_setting('app.membership_id',true),'') is null then
    raise exception 'OWNER_TRANSFER_FORBIDDEN';
  end if;

  perform pg_advisory_xact_lock(hashtext('zhudatuan:platform-owner-transfer:v1'));
  select * into ownerrow from access.platformowner where singleton=true for update;

  if ownerrow.state<>'active'
    or ownerrow.version<>p_ownership_version
    or ownerrow.membership_id<>nullif(current_setting('app.membership_id',true),'') then
    raise exception 'VERSION_CONFLICT';
  end if;
  if not exists(
    select 1
    from access.membership source
    join member.profile profile on profile.id=source.member_id and profile.status='active'
    join identity.principal principal on principal.id=profile.principal_id and principal.status='active'
    where source.id=ownerrow.membership_id
      and source.organization_id='tenant-zhudatuan'
      and source.client='operator'
      and source.status='active'
      and profile.principal_id=p_actor
  ) then
    raise exception 'OWNER_TRANSFER_FORBIDDEN';
  end if;
  if exists(select 1 from access.ownertransfer where state='pending_acceptance') then
    raise exception 'OWNER_TRANSFER_ALREADY_PENDING';
  end if;

  select profile.id,profile.principal_id,profile.display_name
  into target_member,target_principal,target_display_name
  from access.membership target
  join member.profile profile on profile.id=target.member_id and profile.status='active'
  join identity.principal principal on principal.id=profile.principal_id and principal.status='active'
  where target.id=p_target_membership
    and target.id<>ownerrow.membership_id
    and target.organization_id='tenant-zhudatuan'
    and target.client='operator'
    and target.status='active'
    and target.id!~'^membership:temp-'
    and target.access_version=p_target_access_version
  for update of target,profile,principal;
  if target_member is null then
    raise exception 'OWNER_TRANSFER_TARGET_INVALID';
  end if;

  if p_former_owner_mode='retain_admin' then
    if p_former_owner_role is null or p_former_owner_role_version is null
      or not exists(
        select 1 from access.role role
        where role.id=p_former_owner_role
          and role.version=p_former_owner_role_version
          and role.scope_id='tenant-zhudatuan'
          and role.status='active'
          and role.id not in(
            'role:self','role-platform-owner-v2','role-platform-owner-successor-v1',
            'role-zhudatuan-pending-operator'
          )
      ) then
      raise exception 'OWNER_TRANSFER_ROLE_INVALID';
    end if;
  elsif p_former_owner_mode<>'remove_admin'
    or p_former_owner_role is not null
    or p_former_owner_role_version is not null then
    raise exception 'OWNER_TRANSFER_ROLE_INVALID';
  end if;

  insert into access.ownertransfer(
    id,source_membership_id,target_membership_id,former_owner_mode,former_owner_role_id,
    former_owner_role_version,requested_by,requested_session,ownership_version,
    target_access_version,state,requested_at,version
  ) values(
    p_transfer,ownerrow.membership_id,p_target_membership,p_former_owner_mode,p_former_owner_role,
    p_former_owner_role_version,p_actor,p_session,ownerrow.version,p_target_access_version,
    'pending_acceptance',requested,1
  );

  return jsonb_build_object(
    'id',p_transfer,
    'state','pending_acceptance',
    'sourceMembership',ownerrow.membership_id,
    'targetMembership',p_target_membership,
    'targetMember',target_member,
    'targetPrincipal',target_principal,
    'targetDisplayName',target_display_name,
    'formerOwnerMode',p_former_owner_mode,
    'formerOwnerRole',p_former_owner_role,
    'version',1
  );
end
$function$;
revoke all on function access.create_owner_transfer(text,text,text,text,text,text,bigint,bigint,bigint) from public;
grant execute on function access.create_owner_transfer(text,text,text,text,text,text,bigint,bigint,bigint) to zhudatuanidentityapi;

create function access.commit_owner_transfer(
  p_transfer text,
  p_actor text,
  p_session text,
  p_transfer_version bigint,
  p_ownership_version bigint,
  p_target_access_version bigint
) returns jsonb
language plpgsql security definer set search_path=pg_catalog,pg_temp as $function$
declare
  transferrow access.ownertransfer%rowtype;
  ownerrow access.platformowner%rowtype;
  next_target_version bigint;
  target_member text;
  target_principal text;
  target_display_name text;
  transferred_at timestamptz:=clock_timestamp();
begin
  if current_setting('transaction_isolation')<>'serializable' then
    raise exception 'OWNER_TRANSFER_SERIALIZABLE_REQUIRED';
  end if;
  if nullif(current_setting('app.actor_id',true),'')<>p_actor then
    raise exception 'OWNER_TRANSFER_FORBIDDEN';
  end if;

  perform pg_advisory_xact_lock(hashtext('zhudatuan:platform-owner-transfer:v1'));
  select * into ownerrow from access.platformowner where singleton=true for update;
  select * into transferrow from access.ownertransfer where id=p_transfer for update;

  if transferrow.id is null
    or transferrow.state<>'pending_acceptance'
    or transferrow.version<>p_transfer_version
    or ownerrow.state<>'active'
    or ownerrow.membership_id<>transferrow.source_membership_id
    or ownerrow.version<>p_ownership_version
    or transferrow.target_access_version<>p_target_access_version
    or nullif(current_setting('app.membership_id',true),'')<>transferrow.target_membership_id then
    raise exception 'VERSION_CONFLICT';
  end if;

  select profile.id,profile.principal_id,profile.display_name
  into target_member,target_principal,target_display_name
  from access.membership target
  join member.profile profile on profile.id=target.member_id and profile.status='active'
  join identity.principal principal on principal.id=profile.principal_id and principal.status='active'
  where target.id=transferrow.target_membership_id
    and target.organization_id='tenant-zhudatuan'
    and target.client='operator'
    and target.status='active'
    and target.id!~'^membership:temp-'
    and target.access_version=p_target_access_version
  for update of target,profile,principal;
  if target_member is null then
    raise exception 'OWNER_TRANSFER_TARGET_INVALID';
  end if;
  if target_principal<>p_actor then
    raise exception 'OWNER_TRANSFER_FORBIDDEN';
  end if;

  update access.membershiprole set expires_at=transferred_at
  where membership_id=transferrow.source_membership_id
    and role_id<>'role:self'
    and (expires_at is null or expires_at>transferred_at);
  update access.membershiprole set expires_at=transferred_at
  where membership_id=transferrow.target_membership_id
    and (expires_at is null or expires_at>transferred_at);

  insert into access.membershiprole(membership_id,role_id,effective_at,delegated_by) values
    (transferrow.target_membership_id,'role-platform-owner-v2',transferred_at,p_actor),
    (transferrow.target_membership_id,'role:self',transferred_at,p_actor);

  if transferrow.former_owner_mode='retain_admin' then
    insert into access.membershiprole(membership_id,role_id,effective_at,delegated_by)
    select transferrow.source_membership_id,role.id,transferred_at,p_actor
    from access.role role
    where role.id=transferrow.former_owner_role_id
      and role.scope_id='tenant-zhudatuan'
      and role.status='active'
      and role.version=transferrow.former_owner_role_version;
    if not found then
      raise exception 'VERSION_CONFLICT';
    end if;
  end if;

  update access.membershipoverride set revoked_at=transferred_at
  where membership_id in(transferrow.source_membership_id,transferrow.target_membership_id)
    and revoked_at is null
    and (expires_at is null or expires_at>transferred_at);

  update access.scopegrant set expires_at=transferred_at
  where membership_id=transferrow.source_membership_id
    and scope_kind='platform'
    and (expires_at is null or expires_at>transferred_at);
  if transferrow.former_owner_mode='remove_admin' then
    update access.scopegrant set expires_at=transferred_at
    where membership_id=transferrow.source_membership_id
      and scope_kind<>'self'
      and (expires_at is null or expires_at>transferred_at);
  end if;
  update access.scopegrant set expires_at=transferred_at
  where membership_id=transferrow.target_membership_id
    and (expires_at is null or expires_at>transferred_at);

  next_target_version:=p_target_access_version+1;
  insert into access.scopegrant(
    id,membership_id,scope_kind,scope_id,scope_path,effect,effective_at,access_version
  ) values
    ('scope:'||p_transfer||':platform',transferrow.target_membership_id,'platform',
      'organization-platform-root','organization-platform-root','allow',transferred_at,next_target_version),
    ('scope:'||p_transfer||':tenant',transferrow.target_membership_id,'tenant',
      'tenant-zhudatuan','tenant-zhudatuan','allow',transferred_at,next_target_version),
    ('scope:'||p_transfer||':self',transferrow.target_membership_id,'self',
      'self:'||target_principal,'self:'||target_principal,'allow',transferred_at,next_target_version);

  update access.membership
  set access_version=access_version+1,
    status=case
      when id=transferrow.source_membership_id and transferrow.former_owner_mode='remove_admin'
        then 'suspended'
      else status
    end
  where id in(transferrow.source_membership_id,transferrow.target_membership_id);

  update access.scopegrant set access_version=next_target_version
  where membership_id=transferrow.target_membership_id
    and effective_at<=transferred_at
    and (expires_at is null or expires_at>transferred_at);

  update identity.session
  set revoked_at=transferred_at,
    revoked_reason=case
      when membership_id=transferrow.source_membership_id then 'owner_transferred'
      else 'owner_acquired'
    end
  where membership_id in(transferrow.source_membership_id,transferrow.target_membership_id)
    and revoked_at is null;

  update access.ownertransfer
  set state='accepted',
    accepted_at=transferred_at,
    accepted_by=p_actor,
    accepted_session=p_session,
    version=version+1
  where id=p_transfer;

  update access.platformowner
  set membership_id=transferrow.target_membership_id,
    version=version+1,
    updated_at=transferred_at
  where singleton=true;

  return jsonb_build_object(
    'id',transferrow.id,
    'state','accepted',
    'sourceMembership',transferrow.source_membership_id,
    'targetMembership',transferrow.target_membership_id,
    'targetMember',target_member,
    'targetPrincipal',target_principal,
    'targetDisplayName',target_display_name,
    'formerOwnerMode',transferrow.former_owner_mode,
    'formerOwnerRole',transferrow.former_owner_role_id,
    'version',transferrow.version+1,
    'ownershipVersion',ownerrow.version+1
  );
end
$function$;
revoke all on function access.commit_owner_transfer(text,text,text,bigint,bigint,bigint) from public;
grant execute on function access.commit_owner_transfer(text,text,text,bigint,bigint,bigint) to zhudatuanidentityapi;

create function access.cancel_owner_transfer(
  p_transfer text,
  p_actor text,
  p_transfer_version bigint,
  p_ownership_version bigint,
  p_target_access_version bigint,
  p_reason text
) returns jsonb
language plpgsql security definer set search_path=pg_catalog,pg_temp as $function$
declare
  transferrow access.ownertransfer%rowtype;
  ownerrow access.platformowner%rowtype;
  target_member text;
  target_principal text;
  target_display_name text;
  cancelled timestamptz:=clock_timestamp();
begin
  if current_setting('transaction_isolation')<>'serializable' then
    raise exception 'OWNER_TRANSFER_SERIALIZABLE_REQUIRED';
  end if;
  if nullif(current_setting('app.actor_id',true),'')<>p_actor then
    raise exception 'OWNER_TRANSFER_FORBIDDEN';
  end if;

  perform pg_advisory_xact_lock(hashtext('zhudatuan:platform-owner-transfer:v1'));
  select * into ownerrow from access.platformowner where singleton=true for update;
  select * into transferrow from access.ownertransfer where id=p_transfer for update;

  if transferrow.id is null
    or transferrow.state<>'pending_acceptance'
    or transferrow.version<>p_transfer_version
    or ownerrow.state<>'active'
    or ownerrow.membership_id<>transferrow.source_membership_id
    or ownerrow.version<>p_ownership_version
    or transferrow.target_access_version<>p_target_access_version
    or nullif(current_setting('app.membership_id',true),'')<>transferrow.source_membership_id then
    raise exception 'VERSION_CONFLICT';
  end if;

  if not exists(
    select 1
    from access.membership source
    join member.profile profile on profile.id=source.member_id and profile.status='active'
    join identity.principal principal on principal.id=profile.principal_id and principal.status='active'
    where source.id=ownerrow.membership_id
      and source.organization_id='tenant-zhudatuan'
      and source.client='operator'
      and source.status='active'
      and profile.principal_id=p_actor
  ) then
    raise exception 'OWNER_TRANSFER_FORBIDDEN';
  end if;

  select profile.id,profile.principal_id,profile.display_name
  into target_member,target_principal,target_display_name
  from access.membership target
  join member.profile profile on profile.id=target.member_id
  where target.id=transferrow.target_membership_id
    and target.access_version=p_target_access_version
  for update of target,profile;
  if target_member is null then
    raise exception 'VERSION_CONFLICT';
  end if;

  update access.ownertransfer
  set state='cancelled',
    cancelled_at=cancelled,
    cancelled_by=p_actor,
    cancel_reason=coalesce(nullif(trim(p_reason),''),'用户取消'),
    version=version+1
  where id=p_transfer;

  return jsonb_build_object(
    'id',transferrow.id,
    'state','cancelled',
    'sourceMembership',transferrow.source_membership_id,
    'targetMembership',transferrow.target_membership_id,
    'targetMember',target_member,
    'targetPrincipal',target_principal,
    'targetDisplayName',target_display_name,
    'formerOwnerMode',transferrow.former_owner_mode,
    'formerOwnerRole',transferrow.former_owner_role_id,
    'version',transferrow.version+1
  );
end
$function$;
revoke all on function access.cancel_owner_transfer(text,text,bigint,bigint,bigint,text) from public;
grant execute on function access.cancel_owner_transfer(text,text,bigint,bigint,bigint,text) to zhudatuanidentityapi;

insert into runtime.schemaversion(version,checksum)
values('20260913020000','143daaa0999e7f75e2cc8a5d9dea0fcc4582c85ca13cf462401361138275164b');

do $assert$
begin
  if to_regclass('access.owneractionproof') is not null
    or to_regprocedure('access.create_owner_transfer(text,text,text,text,text,text,bigint,bigint,bigint)') is null
    or to_regprocedure('access.commit_owner_transfer(text,text,text,bigint,bigint,bigint)') is null
    or to_regprocedure('access.cancel_owner_transfer(text,text,bigint,bigint,bigint,text)') is null
    or not has_function_privilege(
      'zhudatuanidentityapi',
      'access.create_owner_transfer(text,text,text,text,text,text,bigint,bigint,bigint)',
      'EXECUTE'
    )
    or exists(
      select 1 from information_schema.columns
      where table_schema='access' and table_name='ownertransfer'
        and column_name in('cooling_until','expires_at')
    )
    or not exists(
      select 1 from runtime.schemaversion
      where version='20260913020000'
        and checksum='143daaa0999e7f75e2cc8a5d9dea0fcc4582c85ca13cf462401361138275164b'
    ) then
    raise exception 'OWNER_TRANSFER_CLEANUP_INCOMPLETE';
  end if;
end
$assert$;

commit;
