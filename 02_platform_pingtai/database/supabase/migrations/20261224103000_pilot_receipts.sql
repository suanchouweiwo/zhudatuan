begin;
alter table ordering.paymentsimulationreceipt add pilot_welfare_minor bigint not null default 0, add pilot_meal_minor bigint not null default 0;
alter table ordering.refundsimulationreceipt add pilot_welfare_minor bigint not null default 0, add pilot_meal_minor bigint not null default 0;
create function benefit.pilot_wallet(p_membership text,p_session text)
 returns table(account_id text,kind text,employee_no text,enterprise text,department text,available bigint,history jsonb)
 language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select 'pilot:'||b.kind,b.kind,t.employee_no,org.name,d.name,
 sum(case when v.state='bound' and v.expires_at>now() and pr.status='active' then v.remaining_minor else 0 end)::bigint,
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
create function benefit.apply_pilot_receipt() returns trigger language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare o record; v record; pay record; w bigint; m bigint; x bigint; y bigint; rem bigint; back bigint; wb bigint; mb bigint; nw text; charging boolean:=tg_table_name='paymentsimulationreceipt';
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
 else
  select * into pay from ordering.paymentsimulationreceipt where order_id=o.id;
  if not found or pay.pilot_welfare_minor+pay.pilot_meal_minor=0 then return new;end if;
  select coalesce(sum(amount_minor),0)+new.amount_minor,coalesce(sum(pilot_welfare_minor),0),coalesce(sum(pilot_meal_minor),0)
   into back,wb,mb from ordering.refundsimulationreceipt where order_id=o.id and aftersale_id<>new.aftersale_id;
  if back>pay.amount_minor then raise exception 'EXCESS_PILOT_REFUND';end if;
  rem:=floor((pay.pilot_welfare_minor+pay.pilot_meal_minor)::numeric*back/pay.amount_minor);
  w:=floor(pay.pilot_welfare_minor::numeric*rem/(pay.pilot_welfare_minor+pay.pilot_meal_minor))-wb;
  m:=rem-w-wb-mb;
  if w<0 or m<0 then raise exception 'INVALID_PILOT_ALLOCATION';end if;
 end if;
 x:=w;y:=m;
 for v in select a.*,b.kind,r.id rid,r.amount_minor+coalesce((select sum(e.amount_minor) from benefit.pilot_entry e where e.voucher_id=a.id and e.order_id=o.id and e.operation='return'),0)*(-1) refundable
  from benefit.pilot_card k join benefit.pilot_plan b on b.program=k.program and b.mall=o.mall_id
  join voucher.program p on p.id=k.program join voucher.voucher a on a.id=k.voucher_id and a.member_id=o.member_id
  join benefit.pilot_staff t on t.id=k.staff and t.membership_id=o.participant_membership_id
  join access.membership am on am.id=t.membership_id and am.member_id=o.member_id
  left join voucher.redemption r on r.order_id=o.id and r.voucher_id=a.id and r.id='pilot:'||o.id||':'||a.id
  where (charging and am.status='active' and p.status='active' and a.state='bound' and a.expires_at>now())
    or (not charging and r.id is not null and r.reversed_at is null)
  order by a.expires_at,a.id for update of a loop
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
revoke all on function benefit.apply_pilot_receipt() from public;
create trigger zz_pilot_spend after insert on ordering.paymentsimulationreceipt for each row execute function benefit.apply_pilot_receipt();
create trigger zz_pilot_return after insert on ordering.refundsimulationreceipt for each row execute function benefit.apply_pilot_receipt();
commit;
