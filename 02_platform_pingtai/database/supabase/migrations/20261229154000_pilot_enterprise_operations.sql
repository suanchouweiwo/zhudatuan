begin;
alter table benefit.pilot_card add column prior_lifecycle text;
create or replace function voucher.pilot_change(pid text,company_code text,staff_code text,act text,note text,operator_id text,expected text) returns text language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare sid text; item record; dest text; newserial text; result text;
begin
 select e.id into strict sid from benefit.pilot_staff e join benefit.pilot_company c on c.id=e.company
 join benefit.pilot_card k on k.staff=e.id where k.program=pid and c.code=company_code and e.employee_no=staff_code
 and c.mall='mall-zhudatuan' and (access.scope_allowed(c.mall) or c.id=current_setting('app.scope_id',true)) and (e.departed_at is not null)=(act='reinstate') and k.serial=expected for update of e;
 if nullif(trim(note),'') is null then raise exception 'REASON_REQUIRED';end if;
 if act='reinstate' then
   update benefit.pilot_staff set departed_at=null where id=sid;
 elsif act='depart' then update benefit.pilot_staff set departed_at=clock_timestamp() where id=sid;end if;
 for item in select k.*,v.expires_at,v.remaining_minor from benefit.pilot_card k join voucher.voucher v on v.id=k.voucher_id
  where k.staff=sid and (act in ('depart','reinstate') or k.program=pid) order by k.program for update of k,v loop
  dest:=case
    when act='depart' then 'departed'
    when act='reinstate' and item.lifecycle='departed' then
      case when item.expires_at<=now() then 'expired' else coalesce(item.prior_lifecycle,'frozen') end
    when act='freeze' and item.lifecycle='normal' then 'frozen'
    when act='thaw' and item.lifecycle='frozen' and item.expires_at>now() then 'normal'
    when act='lost' and item.lifecycle='normal' then 'lost'
    when act='replace' and item.lifecycle='lost' and item.expires_at>now() then 'normal'
    when act='expire' and item.lifecycle='normal' then 'expired' end;
  if dest is null then raise exception 'PILOT_STATE_CONFLICT';end if;
  newserial:=case when act='replace' then gen_random_uuid()::text else item.serial end;
  update benefit.pilot_card set prior_lifecycle=case when act='depart' then lifecycle end,lifecycle=dest,serial=newserial where staff=sid and program=item.program;
  if act='expire' then update voucher.voucher set expires_at=least(expires_at,clock_timestamp()),version=version+1 where id=item.voucher_id;end if;
  insert into benefit.pilot_event(staff,program,operation,actor,reason,previous_serial,serial) values(sid,item.program,act,operator_id,note,item.serial,newserial);
  result:=staff_code||' · '||case dest when 'normal' then '可用' when 'frozen' then '已冻结' when 'lost' then '已挂失' when 'expired' then '已过期' else '离职冻结，保留余额' end||case when act='depart' then '' else ' · '||right(newserial,8) end;
 end loop;
 if act='reinstate' and result is not null then
    return staff_code||' · 已复职，按各卡原状态恢复，历史状态不明的卡保留冻结';
 end if;
 if result is null then raise exception 'PILOT_CARD_NOT_ISSUED';end if;
 return result;
end $$;
revoke all on function voucher.pilot_change(text,text,text,text,text,text,text) from public;
grant execute on function voucher.pilot_change(text,text,text,text,text,text,text) to zhudatuanidentityapi;
create or replace function voucher.pilot_bind(pid text,company_code text,staff_code text,member_code text) returns text language plpgsql security definer
set search_path=pg_catalog,pg_temp as $$
declare sid text; mid text; card record;
begin
 select e.id into strict sid from benefit.pilot_staff e join benefit.pilot_company c on c.id=e.company
 join benefit.pilot_card k on k.staff=e.id where k.program=pid and c.code=company_code and e.employee_no=staff_code
 and c.mall='mall-zhudatuan' and (access.scope_allowed(c.mall) or c.id=current_setting('app.scope_id',true)) and e.departed_at is null and e.membership_id is null for update of e;
 select id into strict mid from access.membership where (member_id=member_code or id=member_code) and organization_id='mall-zhudatuan' and client='storefront' and status='active';
 select member_id into strict member_code from access.membership where id=mid;
 if exists(select 1 from benefit.trial_employee where membership_id=mid) then raise exception 'MEMBER_ALREADY_IN_TRIAL';end if;
 update benefit.pilot_staff set membership_id=mid where id=sid;
 for card in select a.id from benefit.pilot_card k join voucher.voucher a on a.id=k.voucher_id where k.staff=sid and a.state='created' for update of a loop
  update voucher.voucher set member_id=member_code,state='bound',version=version+2 where id=card.id;
  insert into voucher.statusevent(voucher_id,sequence,previous_state,next_state,reason,actor_id,occurred_at)
  values(card.id,2,'created','active','pilot activation','system',now()),(card.id,3,'active','bound','employee delivery',member_code,now());
 end loop;
 return staff_code;
end $$;

create or replace function voucher.pilot_roster(pid text) returns jsonb language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select jsonb_build_object('kind',p.kind,'count',count(*),'budget',sum(p.unit_minor),'issued',count(v.id),
  'bound',count(v.member_id),'companies',count(distinct c.id),'departments',count(distinct d.id),
  'grant',sum(g.issued),'spent',sum(g.spent),'returned',sum(g.restored),'balance',sum(coalesce(v.remaining_minor,0)),
  'difference',sum(g.issued-g.spent+g.restored-coalesce(v.remaining_minor,0)),
  'rows',jsonb_agg(jsonb_build_array(c.code,o.name,d.name,e.employee_no,e.employee_name,e.membership_id is not null,
   p.unit_minor,g.issued,g.spent,g.restored,coalesce(v.remaining_minor,0),
   case when k.lifecycle='normal' and v.expires_at<=now() then 'expired' else k.lifecycle end,k.serial,g.movements,
   (select count(*) from benefit.pilot_event pe where pe.staff=e.id and pe.program=p.program)) order by c.code,e.employee_no))
 from benefit.pilot_plan p join benefit.pilot_card k on k.program=p.program join benefit.pilot_staff e on e.id=k.staff
 join benefit.pilot_company c on c.id=e.company join organization.organization o on o.id=c.id join organization.organization d on d.id=e.department
 left join voucher.voucher v on v.id=k.voucher_id
 cross join lateral(select coalesce(sum(amount_minor) filter(where operation='grant'),0) issued,
 coalesce(-sum(amount_minor) filter(where operation='spend'),0) spent,coalesce(sum(amount_minor) filter(where operation='return'),0) restored,
 coalesce(jsonb_agg(jsonb_build_array(to_char(occurred_at at time zone 'Asia/Shanghai','YYYY-MM'),operation,amount_minor)),'[]'::jsonb) movements
 from benefit.pilot_entry where voucher_id=k.voucher_id) g
 where p.program=pid and (access.scope_allowed(p.mall) or c.id=current_setting('app.scope_id',true)) group by p.program,p.kind
$$;

create function voucher.enterprise_programs(after_id text, max_rows integer)
returns table(id text,scope_id text,name text,pilot jsonb,value_minor bigint,currency text,default_valid_days integer,status text,approval_required boolean,version bigint,versions jsonb)
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select p.id,c.id,p.name,voucher.pilot_roster(p.id),p.value_minor,p.currency,p.default_valid_days,p.status,p.approval_required,p.version,'[]'::jsonb
 from benefit.pilot_company c join benefit.pilot_plan b on b.mall=c.mall join voucher.program p on p.id=b.program
 where c.id=current_setting('app.scope_id',true) and (after_id is null or p.id>after_id)
 and exists(select 1 from benefit.pilot_card k join benefit.pilot_staff s on s.id=k.staff where k.program=p.id and s.company=c.id)
 order by p.id limit max_rows
$$;
revoke all on function voucher.enterprise_programs(text,integer) from public;
grant execute on function voucher.enterprise_programs(text,integer) to zhudatuanidentityapi;
commit;
