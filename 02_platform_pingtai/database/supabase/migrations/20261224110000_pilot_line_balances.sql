begin;
create table benefit.pilot_split(
 line_id text primary key references ordering.line,order_id text not null references ordering.orderrecord,
 welfare bigint not null check(welfare>=0),meal bigint not null check(meal>=0),refunded bigint not null default 0);
create index pilot_split_order on benefit.pilot_split(order_id);
alter table benefit.pilot_staff add departed_at timestamptz;
alter table benefit.pilot_card add lifecycle text not null default 'normal' check(lifecycle in ('normal','frozen','lost','expired','departed')),
 add serial text not null unique default gen_random_uuid()::text;
create table benefit.pilot_event(
 id bigint generated always as identity primary key,staff text not null, program text not null,operation text not null,actor text not null,
 reason text not null,previous_serial text not null,serial text not null,occurred_at timestamptz default clock_timestamp(),
 foreign key(staff,program) references benefit.pilot_card);
revoke all on benefit.pilot_event,benefit.pilot_split from public;

create or replace function benefit.apply_pilot_receipt() returns trigger language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare item record; share record; amt bigint; prior bigint; o record; v record; pay record; w bigint; m bigint; x bigint; y bigint; rem bigint; back bigint; wb bigint; mb bigint; nw text; charging boolean:=tg_table_name='paymentsimulationreceipt';
begin
 select * into strict o from ordering.orderrecord where id=new.order_id for update;
 if charging then
  w:=coalesce((o.delivery_snapshot->>'pilotWelfareMinor')::bigint,0);
  m:=coalesce((o.delivery_snapshot->>'pilotMealMinor')::bigint,0);
  if w=0 and m=0 then return new;end if;
  if w<0 or m<0 or w+m>new.amount_minor or new.currency<>'CNY' or o.member_id is distinct from current_setting('app.scope_id',true)
   or coalesce((o.delivery_snapshot->>'trialWelfareMinor')::bigint,0)<>0
   or exists(select 1 from ordering.line l left join catalog.sku s on s.id=l.sku_id left join catalog.product p on p.id=s.product_id
    where l.order_id=o.id and p.attributes->>'simulated' is distinct from 'true') then raise exception 'INVALID_PILOT_PURCHASE';end if;
  x:=w;y:=m;
  for item in select l.*,coalesce(catalog.storefront_category(l.listing_id)='food',false) eligible
    from ordering.line l where l.order_id=o.id order by eligible,l.id loop
   amt:=least(item.payable_minor,x);
   rem:=case when item.eligible then least(item.payable_minor-amt,y) else 0 end;
   insert into benefit.pilot_split(line_id,order_id,welfare,meal) values(item.id,o.id,amt,rem);
   x:=x-amt;y:=y-rem;
  end loop;
  if x<>0 or y<>0 then raise exception 'PILOT_INELIGIBLE_ITEMS';end if;
 else
  select * into pay from ordering.paymentsimulationreceipt where order_id=o.id;
  if not found or pay.pilot_welfare_minor+pay.pilot_meal_minor=0 then return new;end if;
  select coalesce(sum(amount_minor),0)+new.amount_minor,coalesce(sum(pilot_welfare_minor),0),coalesce(sum(pilot_meal_minor),0)
   into back,wb,mb from ordering.refundsimulationreceipt where order_id=o.id and aftersale_id<>new.aftersale_id;
  if back>pay.amount_minor then raise exception 'EXCESS_PILOT_REFUND';end if;
  if exists(select 1 from benefit.pilot_split where order_id=o.id) then
   select s.*,l.payable_minor total_minor into strict share from ordering.aftersale a join benefit.pilot_split s on s.line_id=a.line_id
     join ordering.line l on l.id=s.line_id where a.id=new.aftersale_id and s.order_id=o.id for update of s;
   prior:=share.refunded;amt:=prior+new.amount_minor;
   if amt>share.total_minor then raise exception 'PILOT_LINE_OVER_REFUND';end if;
   rem:=share.welfare+share.meal;
   if rem=0 then w:=0;m:=0;
   else
    x:=floor(rem::numeric*prior/share.total_minor);y:=floor(rem::numeric*amt/share.total_minor);
    w:=floor(y::numeric*share.welfare/rem)-floor(x::numeric*share.welfare/rem);
    m:=y-x-w;
   end if;
   update benefit.pilot_split set refunded=amt where line_id=share.line_id;
  else
  rem:=floor((pay.pilot_welfare_minor+pay.pilot_meal_minor)::numeric*back/pay.amount_minor);
  w:=floor(pay.pilot_welfare_minor::numeric*rem/(pay.pilot_welfare_minor+pay.pilot_meal_minor))-wb;
  m:=rem-w-wb-mb;
  end if;
  if w<0 or m<0 then raise exception 'INVALID_PILOT_ALLOCATION';end if;
 end if;
 x:=w;y:=m;
 for v in select a.*,b.kind,r.id rid,r.amount_minor+coalesce((select sum(e.amount_minor) from benefit.pilot_entry e where e.voucher_id=a.id and e.order_id=o.id and e.operation='return'),0)*(-1) refundable
  from benefit.pilot_card k join benefit.pilot_plan b on b.program=k.program and b.mall=o.mall_id
  join voucher.program p on p.id=k.program join voucher.voucher a on a.id=k.voucher_id and a.member_id=o.member_id
  join benefit.pilot_staff t on t.id=k.staff and t.membership_id=o.participant_membership_id
  join access.membership am on am.id=t.membership_id and am.member_id=o.member_id
  left join voucher.redemption r on r.order_id=o.id and r.voucher_id=a.id and r.id='pilot:'||o.id||':'||a.id
  where (charging and k.lifecycle='normal' and t.departed_at is null and am.status='active' and p.status='active' and a.state='bound' and a.expires_at>now())
    or (not charging and r.id is not null and r.reversed_at is null)
  order by a.expires_at,a.id for update of a,k loop
  rem:=least(case when charging then v.remaining_minor else v.refundable end,case when v.kind='meal' then y else x end);
  if rem<=0 then continue;end if;
  if v.kind='meal' then y:=y-rem;else x:=x-rem;end if;
  if charging then
   insert into voucher.redemption(id,voucher_id,verification_id,order_id,amount_minor,redeemed_at,version)
    values('pilot:'||o.id||':'||v.id,v.id,new.receipt_number||':'||v.id,o.id,rem,clock_timestamp(),1);
   nw:=case when rem=v.remaining_minor then 'redeemed' else 'bound' end;
   rem:=-rem;
  else
   insert into voucher.reversal(id,redemption_id,amount_minor,state,reason,evidence,occurred_at,reference_id)
    values('pilot:'||new.aftersale_id||':'||v.id,v.rid,rem,'reversed','测试退货原券退回',jsonb_build_object('receipt',new.receipt_number),clock_timestamp(),new.aftersale_id||':'||v.id);
   if rem=v.refundable then update voucher.redemption set reversed_at=clock_timestamp(),version=version+1 where id=v.rid;end if;
   nw:=case when v.state='redeemed' then 'bound' else v.state end;
  end if;
  insert into benefit.pilot_entry(voucher_id,ref,operation,amount_minor,order_id)
   values(v.id,new.receipt_number,case when charging then 'spend' else 'return' end,rem,o.id);
  update voucher.voucher set remaining_minor=remaining_minor+rem,state=nw,version=version+1 where id=v.id;
  insert into voucher.statusevent(voucher_id,sequence,previous_state,next_state,reason,actor_id,occurred_at)
   select v.id,coalesce(max(sequence),0)+1,v.state,nw,new.receipt_number,o.member_id,clock_timestamp() from voucher.statusevent where voucher_id=v.id;
 end loop;
 if x<>0 or y<>0 then raise exception 'PILOT_BALANCE_CHANGED';end if;
 if charging then update ordering.paymentsimulationreceipt set pilot_welfare_minor=w,pilot_meal_minor=m where order_id=o.id;
 else update ordering.refundsimulationreceipt set pilot_welfare_minor=w,pilot_meal_minor=m where aftersale_id=new.aftersale_id;end if;
 return new;
end $$;

create function voucher.pilot_change(pid text,company_code text,staff_code text,act text,note text,operator_id text,expected text) returns text language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare sid text; item record; dest text; newserial text; result text;
begin
 select e.id into strict sid from benefit.pilot_staff e join benefit.pilot_company c on c.id=e.company
 join benefit.pilot_card k on k.staff=e.id where k.program=pid and c.code=company_code and e.employee_no=staff_code
 and c.mall='mall-zhudatuan' and access.scope_allowed(c.mall) and e.departed_at is null and k.serial=expected for update of e;
 if nullif(trim(note),'') is null then raise exception 'REASON_REQUIRED';end if;
 if act='depart' then update benefit.pilot_staff set departed_at=clock_timestamp() where id=sid;end if;
 for item in select k.*,v.expires_at,v.remaining_minor from benefit.pilot_card k join voucher.voucher v on v.id=k.voucher_id
  where k.staff=sid and (act='depart' or k.program=pid) order by k.program for update of k,v loop
  dest:=case
    when act='depart' then 'departed'
    when act='freeze' and item.lifecycle='normal' then 'frozen'
    when act='thaw' and item.lifecycle='frozen' and item.expires_at>now() then 'normal'
    when act='lost' and item.lifecycle='normal' then 'lost'
    when act='replace' and item.lifecycle='lost' and item.expires_at>now() then 'normal'
    when act='expire' and item.lifecycle='normal' then 'expired' end;
  if dest is null then raise exception 'PILOT_STATE_CONFLICT';end if;
  newserial:=case when act='replace' then gen_random_uuid()::text else item.serial end;
  update benefit.pilot_card set lifecycle=dest,serial=newserial where staff=sid and program=item.program;
  if act='expire' then update voucher.voucher set expires_at=least(expires_at,clock_timestamp()),version=version+1 where id=item.voucher_id;end if;
  insert into benefit.pilot_event(staff,program,operation,actor,reason,previous_serial,serial) values(sid,item.program,act,operator_id,note,item.serial,newserial);
  result:=staff_code||' · '||case dest when 'normal' then '可用' when 'frozen' then '已冻结' when 'lost' then '已挂失' when 'expired' then '已过期' else '离职冻结，保留余额' end||case when act='depart' then '' else ' · '||right(newserial,8) end;
 end loop;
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
 and c.mall='mall-zhudatuan' and access.scope_allowed(c.mall) and e.departed_at is null and e.membership_id is null for update of e;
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
 where p.program=pid and access.scope_allowed(p.mall) group by p.program,p.kind
$$;

create or replace function benefit.pilot_wallet(p_membership text,p_session text)
 returns table(account_id text,kind text,employee_no text,enterprise text,department text,available bigint,history jsonb)
 language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select 'pilot:'||b.kind,b.kind,t.employee_no,org.name,d.name,
 sum(case when k.lifecycle='normal' and t.departed_at is null and v.state='bound' and v.expires_at>now() and pr.status='active' then v.remaining_minor else 0 end)::bigint,
 (select coalesce(jsonb_agg(jsonb_build_object('id',x.ref||x.voucher_id,'amountMinor',x.amount_minor,'referenceType','trial.'||x.operation,
 'referenceId',coalesce(x.order_id,k2.program),'occurredAt',x.occurred_at) order by x.occurred_at desc),'[]'::jsonb)
 from benefit.pilot_entry x join benefit.pilot_card k2 on k2.voucher_id=x.voucher_id join benefit.pilot_plan b2 on b2.program=k2.program where k2.staff=t.id and b2.kind=b.kind)
 from benefit.pilot_staff t join benefit.pilot_company c on c.id=t.company
 join organization.organization org on org.id=c.id and org.status='active' join organization.organization d on d.id=t.department
 join benefit.pilot_card k on k.staff=t.id join benefit.pilot_plan b on b.program=k.program
 join voucher.program pr on pr.id=k.program
 join access.membership m on m.id=t.membership_id and m.status='active' and m.organization_id=c.mall and m.client='storefront'
 join member.profile p on p.id=m.member_id and p.status='active'
 join identity.principal u on u.id=p.principal_id and u.status='active'
 join identity.session s on s.membership_id=m.id and s.principal_id=u.id and s.client=m.client and s.credential_version=u.credential_version
 and s.access_version=m.access_version and s.revoked_at is null and s.expires_at>now()

 join voucher.voucher v on v.id=k.voucher_id and v.member_id=m.member_id
 where t.membership_id=p_membership and s.id=p_session and session_user='zhudatuanwebapi'
 group by t.id,b.kind,org.name,d.name
$$;
revoke all on function benefit.pilot_wallet(text,text) from public;
grant execute on function benefit.pilot_wallet(text,text) to zhudatuanwebapi;

commit;
