begin;
-- Trial budgets and journals never enter the live settlement ledger.
create table benefit.trial_employee(
  enterprise_id text references organization.organization(id), employee_no text,
  membership_id text unique not null references access.membership(id),
  mall_id text not null references organization.organization(id),
  program_id text unique not null references voucher.program(id),
  request_id text unique not null references voucher.reserverequest(id),
  budget_minor bigint not null check(budget_minor>0),
  primary key(enterprise_id,employee_no)
);
create table benefit.trial_movement(
  id text primary key, program_id text not null references benefit.trial_employee(program_id),
  voucher_id text not null references voucher.voucher(id), kind text not null check(kind in ('grant','spend','return')),
  amount_minor bigint not null, order_id text references ordering.orderrecord(id),
  occurred_at timestamptz not null default clock_timestamp(),
  check((kind='spend' and amount_minor<0) or (kind<>'spend' and amount_minor>0))
);
create unique index trial_one_grant on benefit.trial_movement(program_id) where kind='grant';
create unique index trial_single_use_per_order on benefit.trial_movement(order_id) where kind='spend';
revoke all on benefit.trial_employee,benefit.trial_movement from public;
insert into organization.organization(id,kind,parent_id,name,timezone,status,version,created_at,updated_at)
values('enterprise-zdt-trial-05','enterprise','tenant-zhudatuan','第五批测试企业','Asia/Shanghai','active',1,now(),now());
insert into organization.unitclosure(ancestor_id,descendant_id,depth)
select ancestor_id,'enterprise-zdt-trial-05',depth+1 from organization.unitclosure where descendant_id='tenant-zhudatuan'
union all select 'enterprise-zdt-trial-05','enterprise-zdt-trial-05',0;
insert into benefit.trial_employee values('enterprise-zdt-trial-05','T005','membership:070ce8ef-781b-4e15-a004-d4a07dcc0516',
 'mall-zhudatuan','f9e227c2-a088-462b-8084-49fc88a5dea9','reserve:bcb4476c-462b-4d2f-9778-465e93218d96',10000);

-- Called by the existing issue worker in the transaction completing a batch.
create function benefit.deliver_trial(p_batch text) returns boolean language plpgsql security definer
set search_path=pg_catalog,pg_temp as $$
declare e record; v record;
begin
 select t.*,r.requested_by,r.resolved_by,r.state,r.requested_minor,b.reserve_request_id,b.requested_count,
   b.issued_count,b.program_version,r.program_version requested_version,m.member_id,m.status employee_status
 into e from voucher.issuebatch b join benefit.trial_employee t on t.program_id=b.program_id
 join voucher.reserverequest r on r.id=t.request_id join access.membership m on m.id=t.membership_id
 where b.id=p_batch for update of t;
 if not found then return false;end if;
 if e.reserve_request_id is distinct from e.request_id or e.state<>'fulfilled' or e.resolved_by is null
   or e.resolved_by=e.requested_by or e.program_version<>e.requested_version or e.requested_count<>1 or e.issued_count<>1
   or e.requested_minor<>e.budget_minor or e.employee_status<>'active'
   or not exists(select 1 from voucher.approval a where a.request_id=e.request_id and a.actor_id=e.resolved_by and a.decision='approved')
 then raise exception 'TRIAL_GRANT_APPROVAL_MISMATCH';end if;
 select * into strict v from voucher.voucher where batch_id=p_batch and program_id=e.program_id and member_id is null and state='created' and initial_minor=e.budget_minor for update;
 update voucher.voucher set member_id=e.member_id,state='bound',version=version+2 where id=v.id;
 insert into voucher.statusevent(voucher_id,sequence,previous_state,next_state,reason,actor_id,occurred_at)
 values(v.id,2,'created','active','trial activation','system',clock_timestamp()),(v.id,3,'active','bound','employee automatic delivery','system',clock_timestamp());
 insert into benefit.trial_movement(id,program_id,voucher_id,kind,amount_minor) values('grant:'||p_batch,e.program_id,v.id,'grant',e.budget_minor);
 return true;
end $$;
revoke all on function benefit.deliver_trial(text) from public;
grant execute on function benefit.deliver_trial(text) to shopjob;
alter table ordering.paymentsimulationreceipt add column trial_minor bigint not null default 0 check(trial_minor between 0 and amount_minor);
alter table ordering.refundsimulationreceipt add column trial_minor bigint not null default 0 check(trial_minor between 0 and amount_minor);
create function benefit.apply_trial_receipt() returns trigger language plpgsql security definer
set search_path=pg_catalog,pg_temp as $$
declare o record; v record; x bigint; prior bigint; restored bigint; used bigint; refunded bigint; next_state text;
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
   update ordering.paymentsimulationreceipt set trial_minor=x where order_id=o.id;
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
revoke all on function benefit.apply_trial_receipt() from public;
create trigger z_trial_spend after insert on ordering.paymentsimulationreceipt for each row execute function benefit.apply_trial_receipt();
create trigger z_trial_return after insert on ordering.refundsimulationreceipt for each row execute function benefit.apply_trial_receipt();
create function benefit.trial_wallet(p_membership text,p_session text)
 returns table(account_id text,employee_no text,enterprise text,budget bigint,available bigint,granted bigint,spent bigint,restored bigint,variance bigint,stage text,history jsonb)
 language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select 'trial:'||t.program_id,t.employee_no,org.name,t.budget_minor,
 case when v.state='bound' and v.expires_at>now() and pr.status='active' then v.remaining_minor else 0 end,
 agg.issued,agg.spent,agg.restored,agg.issued-agg.spent+agg.restored-coalesce(v.remaining_minor,0),coalesce(v.state,r.state),agg.history
 from benefit.trial_employee t join organization.organization org on org.id=t.enterprise_id and org.status='active'
 join voucher.program pr on pr.id=t.program_id join voucher.reserverequest r on r.id=t.request_id
 join access.membership m on m.id=t.membership_id and m.status='active' and m.organization_id=t.mall_id and m.client='storefront'
 join member.profile p on p.id=m.member_id and p.status='active'
 join identity.principal u on u.id=p.principal_id and u.status='active'
 join identity.session s on s.membership_id=m.id and s.principal_id=u.id and s.client=m.client and s.credential_version=u.credential_version
 and s.access_version=m.access_version and s.revoked_at is null and s.expires_at>now()
 left join voucher.voucher v on v.program_id=t.program_id and v.member_id=m.member_id
 cross join lateral (select coalesce(sum(amount_minor) filter(where kind='grant'),0)::bigint issued,
 coalesce(-sum(amount_minor) filter(where kind='spend'),0)::bigint spent,coalesce(sum(amount_minor) filter(where kind='return'),0)::bigint restored,
 coalesce(jsonb_agg(jsonb_build_object('id',x.id,'kind','welfare','amountMinor',x.amount_minor,'referenceType','trial.'||x.kind,
 'referenceId',coalesce(x.order_id,t.program_id),'occurredAt',x.occurred_at) order by x.occurred_at desc),'[]'::jsonb) history
 from benefit.trial_movement x where x.program_id=t.program_id) agg
 where t.membership_id=p_membership and s.id=p_session and session_user='zhudatuanwebapi'
$$;
revoke all on function benefit.trial_wallet(text,text) from public;
grant execute on function benefit.trial_wallet(text,text) to zhudatuanwebapi;

create function benefit.trial_statement(p_program text) returns jsonb language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select jsonb_build_object('enterprise',org.name,'employee',t.employee_no,'budget',t.budget_minor,'grant',a.issued,
 'spent',a.spent,'returned',a.restored,'balance',coalesce(v.remaining_minor,0),
 'difference',a.issued-a.spent+a.restored-coalesce(v.remaining_minor,0),'state',r.state)
 from benefit.trial_employee t join organization.organization org on org.id=t.enterprise_id
 join voucher.reserverequest r on r.id=t.request_id
 left join voucher.voucher v on v.program_id=t.program_id
 cross join lateral (select coalesce(sum(amount_minor) filter(where kind='grant'),0) issued,
 coalesce(-sum(amount_minor) filter(where kind='spend'),0) spent,coalesce(sum(amount_minor) filter(where kind='return'),0) restored
 from benefit.trial_movement x where x.program_id=t.program_id) a
 where t.program_id=p_program and access.scope_allowed(t.mall_id)
$$;
revoke all on function benefit.trial_statement(text) from public;
grant execute on function benefit.trial_statement(text) to zhudatuanidentityapi;
commit;
