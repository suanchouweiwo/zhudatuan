begin;

create or replace function access.web_member_context(p_membership text,p_session text)
returns table(
  id text,
  display_name text,
  status text,
  mobile_bound boolean,
  membership_id text,
  organization_id text,
  employee_no text,
  joined_at timestamptz,
  access_version bigint
)
language plpgsql stable security definer
set search_path=pg_catalog,pg_temp
set row_security=off as $function$
begin
  if session_user<>'zhudatuanwebapi'
    or p_membership is distinct from nullif(current_setting('app.membership_id',true),'') then
    raise exception 'WEB_MEMBER_CONTEXT_INVALID';
  end if;

  return query
  select profile.id,profile.display_name,profile.status,profile.mobile_token is not null,
    membership.id,membership.organization_id,membership.employee_no,membership.joined_at,membership.access_version
  from identity.session session
  join identity.account account on account.id=session.account_id and account.realm_id=session.realm_id
    and account.legacy_principal_id=session.principal_id and account.status='active'
  join identity.principal principal on principal.id=session.principal_id and principal.status='active'
  join access.membership membership on membership.id=session.membership_id
    and membership.account_id=account.id and membership.realm_id=account.realm_id
    and membership.client=session.client and membership.status='active'
    and membership.access_version=session.access_version
  join member.profile profile on profile.id=membership.member_id
    and profile.principal_id=principal.id and profile.status='active'
  where session.id=p_session and session.membership_id=p_membership
    and session.principal_id=nullif(current_setting('app.actor_id',true),'')
    and session.revoked_at is null and session.expires_at>clock_timestamp()
    and session.credential_version=account.credential_version;

  if not found then raise exception 'WEB_MEMBER_CONTEXT_INVALID'; end if;
end
$function$;

insert into runtime.schemaversion(version,checksum)
values('20261203081000',encode(public.digest('web-member-context-realm-account-v1','sha256'),'hex'));

commit;
