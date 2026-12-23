begin;

-- The test supplier publishes versioned absolute balances. Do not overwrite intervening sales.
create function inventory.sync_test_supplier_stock(p_stock text,p_version bigint,p_onhand bigint,p_batch text)
returns bigint language plpgsql set search_path=pg_catalog,pg_temp as $$
declare item inventory.stockitem%rowtype; stamp timestamptz:=clock_timestamp();
  source_id constant text:='partner:zhudatuan:test-supplier';
begin
  select s.* into strict item from inventory.stockitem s where s.id=p_stock and s.scope_id='mall-zhudatuan'
    and exists(select 1 from catalog.supplyoffer o join catalog.sku sku on sku.id=o.sku_id
      join catalog.product p on p.id=sku.product_id where o.stockitem_id=s.id and o.sku_id=s.sku_id
      and o.mall_id=s.scope_id and o.supplier_id=source_id and o.status='active'
      and p.attributes->>'simulated'='true') for update;
  if exists(select 1 from inventory.observation where stockitem_id=item.id and kind='stock'
    and source=source_id and source_reference=p_batch and observed_onhand=p_onhand) then return item.onhand; end if;
  if item.version is distinct from p_version or p_onhand<item.safety+coalesce((select sum(quantity)
    from inventory.reservation where stockitem_id=item.id and state='active' and expires_at>stamp),0)
  then raise exception 'SUPPLIER_STOCK_CONFLICT'; end if;
  insert into inventory.observation(id,stockitem_id,kind,source,source_reference,observed_onhand,disposition,evidence,observed_at,recorded_at)
    values('observation:'||gen_random_uuid(),item.id,'stock',source_id,p_batch,p_onhand,'accepted',
      jsonb_build_object('previous',item.onhand,'version',p_version),stamp,stamp);
  insert into inventory.snapshot(stockitem_id,observed_at,source,onhand,source_version)
    values(item.id,stamp,source_id,p_onhand,p_batch);
  if item.onhand<>p_onhand then
    update inventory.stockitem set onhand=p_onhand,version=version+1,updated_at=stamp where id=item.id;
    insert into inventory.movement(id,mall_id,stockitem_id,kind,quantity_delta,reference_type,reference_id,occurred_at)
      values('movement:'||gen_random_uuid(),item.scope_id,item.id,'adjust',p_onhand-item.onhand,'supplier_sync',p_batch,stamp);
  end if;
  insert into inventory.syncstate(scope_id,source,source_reference,location_id,state,observed_count,applied_count,
    failed_count,started_at,completed_at,updated_at,version)
    values(item.scope_id,source_id,p_batch,item.location_id,'completed',1,1,0,stamp,stamp,stamp,1)
    on conflict(scope_id,source,source_reference,location_id) do update set
      observed_count=inventory.syncstate.observed_count+1,applied_count=inventory.syncstate.applied_count+1,
      completed_at=stamp,updated_at=stamp,version=inventory.syncstate.version+1;
  return p_onhand;
end $$;
revoke all on function inventory.sync_test_supplier_stock(text,bigint,bigint,text) from public;

create function fulfillment.test_supplier_accept() returns trigger language plpgsql security definer
set search_path=pg_catalog,pg_temp as $$
declare leg record;
begin
  for leg in select f.id,f.mall_id,f.suborder_id,s.cost_minor,s.supplier_id
    from fulfillment.fulfillmentorder f join ordering.suborder s on s.id=f.suborder_id and s.order_id=f.order_id
    join ordering.orderrecord o on o.id=f.order_id
    where f.order_id=new.order_id and f.mall_id='mall-zhudatuan' and f.kind='shipment'
      and f.state='pending' and o.payment_deferred_at is not null and o.payment_state='unpaid'
      and s.supplier_id='partner:zhudatuan:test-supplier' and s.route_id='route:zhudatuan:test'
      and f.partner_id=s.supplier_id and new.amount_minor=o.total_minor
    for update of f
  loop
    update fulfillment.supplierresponsibility set state='accepted'
      where supplier_leg_id=leg.suborder_id and supplier_id=leg.supplier_id and state='pending';
    if not found then raise exception 'TEST_SUPPLIER_RESPONSIBILITY_MISSING'; end if;
    update fulfillment.fulfillmentorder set state='accepted',updated_at=clock_timestamp(),version=version+1 where id=leg.id;
    insert into fulfillment.milestone(id,mall_id,fulfillment_id,kind,state,external_id,evidence,occurred_at)
      values('accept:'||leg.id,leg.mall_id,leg.id,'supplier','accepted',new.receipt_number,
        jsonb_build_object('supplier',leg.supplier_id,'costMinor',leg.cost_minor,'simulated',true),clock_timestamp());
  end loop;
  return new;
end $$;
create trigger test_supplier_auto_accept after insert on ordering.paymentsimulationreceipt
for each row execute function fulfillment.test_supplier_accept();

create function fulfillment.test_supplier_progress() returns trigger language plpgsql security definer
set search_path=pg_catalog,pg_temp as $$
begin
  if tg_table_name='fulfillmentorder' then
    update fulfillment.supplierresponsibility set state='processing'
      where supplier_leg_id=new.suborder_id and supplier_id='partner:zhudatuan:test-supplier' and state='accepted'
        and exists(select 1 from fulfillment.milestone where fulfillment_id=new.id and kind='supplier' and state='accepted');
  else
    update fulfillment.fulfillmentorder f set state='completed',updated_at=clock_timestamp(),version=version+1
      where f.order_id=new.id and f.state='processing' and f.partner_id='partner:zhudatuan:test-supplier'
        and exists(select 1 from fulfillment.milestone where fulfillment_id=f.id and kind='supplier' and state='accepted');
    update fulfillment.supplierresponsibility r set state='completed'
      where r.order_id=new.id and r.supplier_id='partner:zhudatuan:test-supplier' and r.state='processing'
      and exists(select 1 from fulfillment.fulfillmentorder f where f.suborder_id=r.supplier_leg_id and f.state='completed');
  end if;
  return new;
end $$;
create trigger test_supplier_shipping after update of state on fulfillment.fulfillmentorder
for each row when (new.state='processing' and old.state='accepted' and new.partner_id='partner:zhudatuan:test-supplier')
execute function fulfillment.test_supplier_progress();
create trigger test_supplier_delivery after update of fulfillment_state on ordering.orderrecord
for each row when (new.mall_id='mall-zhudatuan' and new.fulfillment_state='delivered' and old.fulfillment_state<>'delivered'
  and new.payment_deferred_at is not null) execute function fulfillment.test_supplier_progress();

create function fulfillment.test_supplier_return() returns trigger language plpgsql security definer
set search_path=pg_catalog,pg_temp as $$
declare leg_id text;
begin
  insert into fulfillment.supplierreturnfact(id,aftersale_id,order_line_id,supplier_leg_id,transaction_id,correlation_id,
    route_id,route_version,fulfillment_party_id,quantity,state,created_at)
  select 'test-return:'||a.id,a.id,l.id,l.supplier_leg_id,s.transaction_id,s.correlation_id,s.route_id,s.route_version,
    s.fulfillment_party_id,a.quantity,'accepted',clock_timestamp()
  from ordering.aftersale a join ordering.line l on l.id=a.line_id and l.order_id=new.order_id
  join ordering.suborder s on s.id=l.supplier_leg_id join inventory.supplierrestockfact stock
    on stock.aftersale_id=a.id and stock.order_line_id=l.id
  where a.id=new.aftersale_id and a.kind='return' and s.supplier_id='partner:zhudatuan:test-supplier'
    and s.route_id='route:zhudatuan:test' and exists(select 1 from fulfillment.returnrecord
      where aftersale_id=a.id and state='accepted')
  on conflict(aftersale_id,order_line_id) do nothing returning supplier_leg_id into leg_id;
  if leg_id is not null and not exists(select 1 from ordering.line l where l.supplier_leg_id=leg_id
    and l.quantity>coalesce((select sum(quantity) from fulfillment.supplierreturnfact where order_line_id=l.id and state='accepted'),0))
  then update fulfillment.supplierresponsibility set state='returned' where supplier_leg_id=leg_id; end if;
  return new;
end $$;
create trigger test_supplier_return_received after insert on ordering.refundsimulationreceipt
for each row execute function fulfillment.test_supplier_return();

-- Isolated settlement ledger for simulated contracts. Never creates a live payout.
create table finance.supplier_simulation_statement(
  id text primary key, supplier_leg_id text not null references ordering.suborder(id),
  payment_receipt text not null, supplier_minor bigint not null, internal_minor bigint not null,
  returned_minor bigint not null, difference_minor bigint generated always as (supplier_minor-internal_minor) stored,
  previous_minor bigint not null, settlement_delta_minor bigint not null,
  currency char(3) not null, state text not null check(state in ('difference','settled')),
  evidence jsonb not null, created_at timestamptz not null default clock_timestamp(),
  unique(supplier_leg_id,payment_receipt,returned_minor,internal_minor,supplier_minor),
  check((state='settled' and supplier_minor=internal_minor and settlement_delta_minor=internal_minor-previous_minor)
    or (state='difference' and supplier_minor<>internal_minor and settlement_delta_minor=0))
);
revoke all on finance.supplier_simulation_statement from public,anon,authenticated,service_role;
create function finance.settle_test_supplier(p_leg text)
returns finance.supplier_simulation_statement language plpgsql set search_path=pg_catalog,pg_temp as $$
declare leg record; supplier_net bigint; internal_net bigint; returned bigint; prior bigint;
  result finance.supplier_simulation_statement; total_cost bigint;
begin
  select s.*,p.receipt_number,m.evidence,m.external_id,ship.external_id tracking into strict leg
    from ordering.suborder s join ordering.orderrecord o on o.id=s.order_id
    join ordering.paymentsimulationreceipt p on p.order_id=o.id
    join fulfillment.fulfillmentorder f on f.suborder_id=s.id and f.order_id=o.id
    join fulfillment.milestone m on m.fulfillment_id=f.id and m.kind='supplier' and m.state='accepted'
    join fulfillment.milestone ship on ship.fulfillment_id=f.id and ship.kind='shipment' and ship.state='shipped'
    join fulfillment.supplierresponsibility r on r.supplier_leg_id=s.id and r.state in('completed','returned')
    where s.id=p_leg and s.supplier_id='partner:zhudatuan:test-supplier' and s.route_id='route:zhudatuan:test'
      and o.mall_id='mall-zhudatuan' and o.payment_state='unpaid' and o.payment_deferred_at is not null
      and o.fulfillment_state in('delivered','returned') and o.aftersale_state not in('requested','processing')
      and f.state='completed' and m.external_id=p.receipt_number for update of s,o;
  select coalesce(sum(round(l.cost_minor::numeric*r.quantity/l.quantity)),0) into returned
    from fulfillment.supplierreturnfact r join ordering.line l on l.id=r.order_line_id
    where r.supplier_leg_id=p_leg and r.state='accepted';
  supplier_net:=(leg.evidence->>'costMinor')::bigint-returned;
  select sum(l.cost_minor),sum(case when exists(select 1 from ordering.aftersale a
      join ordering.refundsimulationreceipt receipt on receipt.aftersale_id=a.id
      join finance.journal j on j.reference_id=a.id and j.reference_type='order.simulated_return' and j.state='posted'
      where a.line_id=l.id and a.state='completed' and a.kind='return' and receipt.amount_minor=l.payable_minor)
    then 0 else l.cost_minor end)
    into total_cost,internal_net from ordering.line l where l.supplier_leg_id=p_leg;
  if total_cost is distinct from leg.cost_minor or supplier_net<0 then raise exception 'TEST_SUPPLIER_COST_CONFLICT'; end if;
  select coalesce(sum(settlement_delta_minor),0) into prior from finance.supplier_simulation_statement where supplier_leg_id=p_leg;
  insert into finance.supplier_simulation_statement(id,supplier_leg_id,payment_receipt,supplier_minor,internal_minor,
    returned_minor,previous_minor,settlement_delta_minor,currency,state,evidence)
  values('SIM-SETTLE-'||gen_random_uuid(),p_leg,leg.receipt_number,supplier_net,internal_net,returned,prior,
    case when supplier_net=internal_net then internal_net-prior else 0 end,leg.currency,
    case when supplier_net=internal_net then 'settled' else 'difference' end,
    jsonb_build_object('order',leg.order_id,'supplier',leg.supplier_id,'grossMinor',total_cost,
      'tracking',leg.tracking,'contract',leg.contract_id,'simulated',true))
  on conflict do nothing returning * into result;
  if not found then select * into strict result from finance.supplier_simulation_statement where supplier_leg_id=p_leg
    and payment_receipt=leg.receipt_number and returned_minor=returned and internal_minor=internal_net and supplier_minor=supplier_net; end if;
  return result;
end $$;
revoke all on function finance.settle_test_supplier(text) from public;
commit;

