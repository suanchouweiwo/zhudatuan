begin;
grant select (member_id,code,effective_at,expires_at) on qualification.tag to zhudatuanidentityapi;
create policy operator_preview on qualification.tag for select to zhudatuanidentityapi using (exists(select 1 from qualification.profile p where p.member_id=tag.member_id and p.scope_id=current_setting('app.scope_id',true) and access.scope_allowed(p.scope_id)));
grant insert on qualification.resource to zhudatuanidentityapi;
create policy operator_resource on qualification.resource for insert to zhudatuanidentityapi with check (exists(select 1 from qualification.policy p where p.id=policy_id and access.scope_allowed(p.scope_id)));
commit;
