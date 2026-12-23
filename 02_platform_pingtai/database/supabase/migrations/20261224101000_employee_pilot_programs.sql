begin;
-- Test payroll: each company owns its roster and each employee gets a distinct
-- voucher per plan. No cash posting, no change to normal account balances.
create table benefit.pilot_company(
 id text primary key references organization.organization, mall text not null references organization.organization,
 code text not null, unique(mall,code));
create table benefit.pilot_staff(
 id text primary key,company text not null references benefit.pilot_company,department text not null references organization.organization,
 employee_no text not null, employee_name text not null, membership_id text unique references access.membership,
 unique(company,employee_no));
create table benefit.pilot_plan(
 program text primary key references voucher.program, mall text not null references organization.organization,
 kind text not null check(kind in ('welfare','meal')), unit_minor bigint not null check(unit_minor>0));
create table benefit.pilot_card(
 staff text references benefit.pilot_staff,program text references benefit.pilot_plan,
 voucher_id text unique references voucher.voucher, primary key(staff,program));
create table benefit.pilot_entry(
 voucher_id text references benefit.pilot_card(voucher_id),ref text,operation text not null check(operation in ('grant','spend','return')),
 amount_minor bigint not null,order_id text references ordering.orderrecord,occurred_at timestamptz default clock_timestamp(),
 primary key(voucher_id,ref));
revoke all on benefit.pilot_company,benefit.pilot_staff,benefit.pilot_plan,benefit.pilot_card,benefit.pilot_entry from public;

create function voucher.pilot_import(pid text,card_kind text,roster jsonb) returns void language plpgsql security definer
set search_path=pg_catalog,pg_temp as $$
declare pr record; emp record; company_id text; dept_id text; staff_id text; item jsonb;
begin
 select * into strict pr from voucher.program where id=pid and scope_id='mall-zhudatuan'
 and access.scope_allowed(scope_id) and approval_required and status='active' and version=1;
 if jsonb_array_length(roster) not between 1 and 500 then raise exception 'EMPLOYEE_COUNT_INVALID';end if;
 insert into benefit.pilot_plan values(pid,pr.scope_id,card_kind,pr.value_minor);
 for item in select value from jsonb_array_elements(roster) loop
  if jsonb_array_length(item)<>5 or coalesce(item->>0,'')!~'^[A-Za-z0-9_-]{1,32}$' or coalesce(item->>3,'')!~'^[A-Za-z0-9_-]{1,32}$'
    or coalesce(length(trim(item->>1)),0) not between 1 and 60 or coalesce(length(trim(item->>2)),0) not between 1 and 60 or coalesce(length(trim(item->>4)),0) not between 1 and 60 then raise exception 'EMPLOYEE_ROW_INVALID';end if;
  company_id:='enterprise:pilot:'||pr.scope_id||':'||(item->>0);
  dept_id:='department:'||company_id||':'||(item->>2);
  staff_id:=company_id||':'||(item->>3);
  insert into organization.organization(id,kind,parent_id,name,timezone,status,version,created_at,updated_at)
   values(company_id,'enterprise','tenant-zhudatuan',item->>1,'Asia/Shanghai','active',1,now(),now()) on conflict(id) do nothing;
  if not exists(select 1 from organization.organization where id=company_id and name=item->>1 and status='active') then raise exception 'COMPANY_NAME_CONFLICT';end if;
  insert into benefit.pilot_company values(company_id,pr.scope_id,item->>0) on conflict(id) do nothing;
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

create function voucher.pilot_bind(pid text,company_code text,staff_code text,member_code text) returns text language plpgsql security definer
set search_path=pg_catalog,pg_temp as $$
declare sid text; mid text; card record;
begin
 select e.id into strict sid from benefit.pilot_staff e join benefit.pilot_company c on c.id=e.company
 join benefit.pilot_card k on k.staff=e.id where k.program=pid and c.code=company_code and e.employee_no=staff_code
 and c.mall='mall-zhudatuan' and access.scope_allowed(c.mall) and e.membership_id is null for update of e;
 select id into strict mid from access.membership where member_id=member_code and organization_id='mall-zhudatuan' and client='storefront' and status='active';
 if exists(select 1 from benefit.trial_employee where membership_id=mid) then raise exception 'MEMBER_ALREADY_IN_TRIAL';end if;
 update benefit.pilot_staff set membership_id=mid where id=sid;
 for card in select a.id from benefit.pilot_card k join voucher.voucher a on a.id=k.voucher_id where k.staff=sid and a.state='created' for update of a loop
  update voucher.voucher set member_id=member_code,state='bound',version=version+2 where id=card.id;
  insert into voucher.statusevent(voucher_id,sequence,previous_state,next_state,reason,actor_id,occurred_at)
  values(card.id,2,'created','active','pilot activation','system',now()),(card.id,3,'active','bound','employee delivery',member_code,now());
 end loop;
 return staff_code;
end $$;
create function voucher.pilot_roster(pid text) returns jsonb language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select jsonb_build_object('kind',p.kind,'count',count(*),'budget',sum(p.unit_minor),'issued',count(v.id),
  'bound',count(v.member_id),'companies',count(distinct c.id),'departments',count(distinct d.id),
  'grant',sum(g.issued),'spent',sum(g.spent),'returned',sum(g.restored),'balance',sum(coalesce(v.remaining_minor,0)),
  'difference',sum(g.issued-g.spent+g.restored-coalesce(v.remaining_minor,0)),
  'rows',jsonb_agg(jsonb_build_array(c.code,o.name,d.name,e.employee_no,e.employee_name,e.membership_id is not null,
   p.unit_minor,g.issued,g.spent,g.restored,coalesce(v.remaining_minor,0)) order by c.code,e.employee_no))
 from benefit.pilot_plan p join benefit.pilot_card k on k.program=p.program join benefit.pilot_staff e on e.id=k.staff
 join benefit.pilot_company c on c.id=e.company join organization.organization o on o.id=c.id join organization.organization d on d.id=e.department
 left join voucher.voucher v on v.id=k.voucher_id
 cross join lateral(select coalesce(sum(amount_minor) filter(where operation='grant'),0) issued,
 coalesce(-sum(amount_minor) filter(where operation='spend'),0) spent,coalesce(sum(amount_minor) filter(where operation='return'),0) restored
 from benefit.pilot_entry where voucher_id=k.voucher_id) g
 where p.program=pid and access.scope_allowed(p.mall) group by p.program,p.kind
$$;

create function voucher.pilot_reserve(pid text,n integer) returns void language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
begin
 perform 1 from benefit.pilot_plan where program=pid for update;
 if not found then return;end if;
 if n<>(select count(*) from benefit.pilot_card where program=pid) or exists(select 1 from voucher.reserverequest where program_id=pid and state in ('submitted','approved','fulfilled')) then raise exception 'PILOT_ROSTER_OR_RESERVE_CONFLICT'; end if;
end $$;
revoke all on function voucher.pilot_import(text,text,jsonb),voucher.pilot_bind(text,text,text,text),voucher.pilot_roster(text),voucher.pilot_reserve(text,integer) from public;
grant execute on function voucher.pilot_import(text,text,jsonb),voucher.pilot_bind(text,text,text,text),voucher.pilot_roster(text),voucher.pilot_reserve(text,integer) to zhudatuanidentityapi;

alter function benefit.deliver_trial(text) rename to deliver_single_trial;
create function benefit.deliver_trial(p_batch text) returns boolean language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare cfg record; emp record; vid text; ids text[]; idx int:=0; person text;
begin
 select p.*,b.requested_count,b.issued_count,b.program_version,b.reserve_request_id into cfg from voucher.issuebatch b join benefit.pilot_plan p on p.program=b.program_id where b.id=p_batch;
 if not found then return benefit.deliver_single_trial(p_batch);end if;
 if cfg.issued_count<>cfg.requested_count or cfg.issued_count<>(select count(*) from benefit.pilot_card where program=cfg.program)
 or not exists(select 1 from voucher.reserverequest r join voucher.approval a on a.request_id=r.id and a.actor_id=r.resolved_by and a.decision='approved'
 where r.id=cfg.reserve_request_id and r.scope_id=cfg.mall and r.program_id=cfg.program and r.state='fulfilled' and r.requested_by<>r.resolved_by and r.requested_minor=cfg.unit_minor*cfg.issued_count and r.program_version=cfg.program_version)
 then raise exception 'PILOT_BATCH_MISMATCH';end if;
 select array_agg(id order by id) into ids from voucher.voucher where batch_id=p_batch and program_id=cfg.program and state='created' and initial_minor=cfg.unit_minor;
 for emp in select e.id,e.membership_id from benefit.pilot_card k join benefit.pilot_staff e on e.id=k.staff where k.program=cfg.program order by e.id for update of e,k loop
  idx:=idx+1;vid:=ids[idx];
  update benefit.pilot_card set voucher_id=vid where staff=emp.id and program=cfg.program and voucher_id is null;
  if not found then raise exception 'PILOT_DUPLICATE';end if;
  insert into benefit.pilot_entry(voucher_id,ref,operation,amount_minor) values(vid,'grant:'||vid,'grant',cfg.unit_minor);
  if emp.membership_id is not null then
   select member_id into strict person from access.membership where id=emp.membership_id and status='active' and organization_id=cfg.mall;
   update voucher.voucher set member_id=person,state='bound',version=version+2 where id=vid;
   insert into voucher.statusevent(voucher_id,sequence,previous_state,next_state,reason,actor_id,occurred_at)
   values(vid,2,'created','active','pilot activation','system',now()),(vid,3,'active','bound','employee delivery',person,now());
  end if;
 end loop;
 return true;
end $$;
revoke all on function benefit.deliver_trial(text) from public;
grant execute on function benefit.deliver_trial(text) to shopjob;
commit;
