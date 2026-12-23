begin;
create or replace function voucher.pilot_import(pid text,card_kind text,roster jsonb) returns void language plpgsql security definer
set search_path=pg_catalog,pg_temp as $$
declare pr record; emp record; company_id text; dept_id text; staff_id text; item jsonb;
begin
 select * into strict pr from voucher.program where id=pid and scope_id in ('tenant-zhudatuan','mall-zhudatuan')
 and access.scope_allowed(scope_id) and approval_required and status='active' and version=1;
 if jsonb_array_length(roster) not between 1 and 500 then raise exception 'EMPLOYEE_COUNT_INVALID';end if;
 insert into benefit.pilot_plan values(pid,'mall-zhudatuan',card_kind,pr.value_minor);
 for item in select value from jsonb_array_elements(roster) loop
  if jsonb_array_length(item)<>5 or coalesce(item->>0,'')!~'^[A-Za-z0-9_-]{1,32}$' or coalesce(item->>3,'')!~'^[A-Za-z0-9_-]{1,32}$'
    or coalesce(length(trim(item->>1)),0) not between 1 and 60 or coalesce(length(trim(item->>2)),0) not between 1 and 60 or coalesce(length(trim(item->>4)),0) not between 1 and 60 then raise exception 'EMPLOYEE_ROW_INVALID';end if;
  company_id:='enterprise:pilot:'||'mall-zhudatuan'||':'||(item->>0);
  dept_id:='department:'||company_id||':'||(item->>2);
  staff_id:=company_id||':'||(item->>3);
  insert into organization.organization(id,kind,parent_id,name,timezone,status,version,created_at,updated_at)
   values(company_id,'enterprise','tenant-zhudatuan',item->>1,'Asia/Shanghai','active',1,now(),now()) on conflict(id) do nothing;
  if not exists(select 1 from organization.organization where id=company_id and name=item->>1 and status='active') then raise exception 'COMPANY_NAME_CONFLICT';end if;
  insert into benefit.pilot_company values(company_id,'mall-zhudatuan',item->>0) on conflict(id) do nothing;
  insert into organization.organization(id,kind,parent_id,name,timezone,status,version,created_at,updated_at)
   values(dept_id,'department',company_id,item->>2,'Asia/Shanghai','active',1,now(),now()) on conflict(id) do nothing;
  insert into organization.unitclosure(ancestor_id,descendant_id,depth)
   select ancestor_id,company_id,depth+1 from organization.unitclosure where descendant_id='tenant-zhudatuan'
   union all select company_id,company_id,0 on conflict do nothing;
  insert into organization.unitclosure(ancestor_id,descendant_id,depth)
   select ancestor_id,dept_id,depth+1 from organization.unitclosure where descendant_id=company_id
   union all select dept_id,dept_id,0 on conflict do nothing;
  insert into benefit.pilot_staff(id,company,department,employee_no,employee_name)
    values(staff_id,company_id,dept_id,item->>3,item->>4) on conflict(id) do nothing;
  select * into strict emp from benefit.pilot_staff where id=staff_id and department=dept_id and employee_name=item->>4 for update;
  insert into benefit.pilot_card(staff,program) values(staff_id,pid);
 end loop;
end $$;

commit;
