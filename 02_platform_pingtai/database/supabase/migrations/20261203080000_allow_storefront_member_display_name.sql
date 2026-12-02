begin;

insert into runtime.operation(id,owner,method,path,contract_version)
values('member.profile.update','member','PATCH','/api/v1/members/me','1.0.0');

insert into capability.capability(id,kind,name,version,status)
values('member.profile.update','operation','member.profile.update',1,'active');

insert into capability.operation(operation_id,capability_id,permission_code,audience)
values('member.profile.update','member.profile.update','member.profile.read','member');

insert into capability.entitlement(id,scope_id,capability_id,state,quota,effective_at,expires_at,version)
select 'member-profile-update:'||entitlement.id,entitlement.scope_id,'member.profile.update',
  entitlement.state,null,entitlement.effective_at,entitlement.expires_at,0
from capability.entitlement entitlement
where entitlement.capability_id='member.profile.read';

create function access.update_web_member_display_name(p_membership text,p_session text,p_display_name text)
returns table(display_name text)
language plpgsql security definer
set search_path=pg_catalog,pg_temp
set row_security=off as $function$
begin
  p_display_name := btrim(p_display_name);
  if p_display_name is null or char_length(p_display_name) not between 1 and 64 then
    raise exception 'VALIDATION_FAILED:displayName';
  end if;

  return query
  update member.profile profile
  set display_name=p_display_name,version=profile.version+1,updated_at=clock_timestamp()
  from access.web_member_context(p_membership,p_session) current_member
  join identity.session session on session.id=p_session and session.client='storefront'
  where profile.id=current_member.id and profile.status='active'
  returning profile.display_name;
end
$function$;

revoke all on function access.update_web_member_display_name(text,text,text) from public;
grant execute on function access.update_web_member_display_name(text,text,text) to zhudatuanwebapi;

insert into runtime.schemaversion(version,checksum)
values('20261203080000',encode(public.digest('storefront-member-display-name-v1','sha256'),'hex'));

commit;
