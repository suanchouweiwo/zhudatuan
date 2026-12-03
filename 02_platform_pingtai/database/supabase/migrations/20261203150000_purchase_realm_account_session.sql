begin;

create or replace function access.purchase_session_context(
  p_membership text,p_session text,p_require_aal2 boolean
) returns table(principal_id text,member_id text,mall_id text)
language plpgsql stable security definer
set search_path=pg_catalog,pg_temp
set row_security=off as $function$
declare v_principal text; v_member text; v_mall text; v_assurance smallint;
begin
  if session_user<>'zhudatuanpurchaseapi' then
    raise exception 'PURCHASE_SESSION_INVALID';
  end if;

  select principal.id,profile.id,membership.organization_id,
    case when session.assurance_level>=2 and exists(
      select 1 from identity.assurance evidence
      where evidence.account_id=account.id and evidence.realm_id=account.realm_id
        and evidence.method='phone_otp' and evidence.level=2
        and evidence.verified_at<=clock_timestamp() and evidence.expires_at>clock_timestamp()
    ) then 2::smallint else 1::smallint end
  into v_principal,v_member,v_mall,v_assurance
  from identity.session session
  join identity.account account on account.id=session.account_id and account.realm_id=session.realm_id
    and account.legacy_principal_id=session.principal_id and account.status='active'
    and account.credential_version=session.credential_version
  join identity.principal principal on principal.id=session.principal_id and principal.status='active'
  join access.membership membership on membership.id=session.membership_id
    and membership.account_id=account.id and membership.realm_id=account.realm_id
    and membership.client='storefront' and membership.status='active' and membership.access_version=session.access_version
  join member.profile profile on profile.id=membership.member_id and profile.principal_id=principal.id and profile.status='active'
  join organization.organization organization on organization.id=membership.organization_id
    and organization.kind='mall' and organization.status='active'
  where session.id=p_session and session.membership_id=p_membership and session.client='storefront'
    and session.revoked_at is null and session.expires_at>clock_timestamp();

  if v_principal is null or v_member is null or v_mall is null or (p_require_aal2 and v_assurance<2) then
    raise exception 'PURCHASE_SESSION_INVALID';
  end if;
  return query select v_principal,v_member,v_mall;
end
$function$;

insert into runtime.schemaversion(version,checksum)
values('20261203150000',encode(public.digest('purchase-realm-account-session:v1','sha256'),'hex'));

commit;
