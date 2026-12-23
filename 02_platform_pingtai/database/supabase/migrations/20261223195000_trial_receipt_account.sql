begin;
alter function benefit.trial_statement(text) set schema voucher;
alter table ordering.paymentsimulationreceipt add column trial_account text;
create or replace function benefit.apply_trial_receipt() returns trigger language plpgsql security definer
set search_path=pg_catalog,pg_temp as $$
declare o record; v record; x bigint; prior bigint; restored bigint; used bigint; refunded bigint; target text; next_state text;
begin
 select * into strict o from ordering.orderrecord where id=new.order_id for update;
 if tg_table_name='paymentsimulationreceipt' then
   x:=coalesce((o.delivery_snapshot->>'trialWelfareMinor')::bigint,0);
   if x=0 then return new;end if;
   if x<0 or x>new.amount_minor or new.currency<>'CNY' or o.member_id is distinct from current_setting('app.scope_id',true)
     or exists(select 1 from ordering.line l left join catalog.sku s on s.id=l.sku_id left join catalog.product p on p.id=s.product_id
       where l.order_id=o.id and p.attributes->>'simulated' is distinct from 'true') then raise exception 'TRIAL_PAYMENT_INVALID';end if;
   select a.* into strict v from benefit.trial_employee t join access.membership m on m.id=t.membership_id and m.status='active'
    join voucher.program p on p.id=t.program_id and p.status='active'
    join voucher.voucher a on a.program_id=t.program_id and a.member_id=m.member_id
    join benefit.trial_movement g on g.voucher_id=a.id and g.kind='grant'
    where m.member_id=o.member_id and m.id=o.participant_membership_id and t.mall_id=o.mall_id and a.state='bound'
      and a.remaining_minor>=x and a.expires_at>now() for update of a;
   next_state:=case when v.remaining_minor=x then 'redeemed' else 'bound' end;
   insert into voucher.redemption(id,voucher_id,verification_id,order_id,amount_minor,redeemed_at,version)
    values('trial:'||o.id,v.id,new.receipt_number,o.id,x,clock_timestamp(),1);
   insert into benefit.trial_movement(id,program_id,voucher_id,kind,amount_minor,order_id)
    values(new.receipt_number,v.program_id,v.id,'spend',-x,o.id);
   update ordering.paymentsimulationreceipt set trial_minor=x,trial_account='trial:'||v.program_id where order_id=o.id;
   x:=-x;
 else
   select trial_minor,amount_minor into used,prior from ordering.paymentsimulationreceipt where order_id=o.id;
   if coalesce(used,0)=0 then return new;end if;
   select coalesce(sum(amount_minor),0),coalesce(sum(trial_minor),0) into refunded,restored from ordering.refundsimulationreceipt
    where order_id=o.id and aftersale_id<>new.aftersale_id;
   if refunded+new.amount_minor>prior then raise exception 'TRIAL_RETURN_EXCEEDS_ORDER';end if;
   x:=floor(used::numeric*(refunded+new.amount_minor)/prior)::bigint-restored;
   if x=0 then return new;end if;
   if x<0 or restored+x>used then raise exception 'TRIAL_RETURN_EXCEEDS_SPEND';end if;
   select a.* into strict v from voucher.redemption r join voucher.voucher a on a.id=r.voucher_id
    where r.order_id=o.id and r.id='trial:'||o.id and a.member_id=o.member_id and r.reversed_at is null for update of a;
   next_state:=case when v.state='redeemed' then 'bound' else v.state end;
   insert into voucher.reversal(id,redemption_id,amount_minor,state,reason,evidence,occurred_at,reference_id)
    values('trial:'||new.aftersale_id,'trial:'||o.id,x,'reversed','测试退货原券退回',jsonb_build_object('receipt',new.receipt_number),clock_timestamp(),new.aftersale_id);
   if restored+x=used then update voucher.redemption set reversed_at=clock_timestamp(),version=version+1 where id='trial:'||o.id;end if;
   insert into benefit.trial_movement(id,program_id,voucher_id,kind,amount_minor,order_id)
    values(new.receipt_number,v.program_id,v.id,'return',x,o.id);
   update ordering.refundsimulationreceipt set trial_minor=x where aftersale_id=new.aftersale_id;
 end if;
 update voucher.voucher set remaining_minor=remaining_minor+x,state=next_state,version=version+1 where id=v.id;
 insert into voucher.statusevent(voucher_id,sequence,previous_state,next_state,reason,actor_id,occurred_at)
 select v.id,coalesce(max(sequence),0)+1,v.state,next_state,new.receipt_number,o.member_id,clock_timestamp() from voucher.statusevent where voucher_id=v.id;
 return new;
end $$;

commit;
