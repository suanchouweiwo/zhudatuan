begin;

alter table ordering.aftersale add column if not exists return_method text;

-- A simulation receipt is deliberately separate from actual payment capture.
create table ordering.refundsimulationreceipt(
  aftersale_id text primary key references ordering.aftersale(id),
  order_id text not null references ordering.orderrecord(id),
  receipt_number text not null unique,
  amount_minor bigint not null check(amount_minor>0),
  currency char(3) not null,
  verified_at timestamptz not null
);
alter table ordering.refundsimulationreceipt enable row level security;
grant select on ordering.refundsimulationreceipt to zhudatuanwebapi;
create policy storefrontread on ordering.refundsimulationreceipt for select to zhudatuanwebapi
 using(exists(select 1 from ordering.orderrecord orders where orders.id=refundsimulationreceipt.order_id
  and access.web_order_allowed(orders.member_id,orders.mall_id)));

-- Use the existing line-level application contract with the existing test
-- payment receipt as an alternative only for a genuinely simulated order.
create or replace function ordering.apply_aftersale(
  p_order text,p_version bigint,p_kind text,p_reason text,p_lines text[],p_line text,
  p_quantity bigint,p_amount_minor bigint,p_return_method text
) returns setof ordering.aftersale language plpgsql security definer
set search_path=pg_catalog,pg_temp set row_security=off as $function$
declare selected_order ordering.orderrecord%rowtype; simulated boolean; selected_lines text[];
begin
  select orders.* into selected_order from ordering.orderrecord orders where orders.id=p_order
    and orders.member_id=nullif(current_setting('app.scope_id',true),'')
    and orders.version=p_version
    and (session_user<>'zhudatuanpurchaseapi' or access.purchase_member_mall_allowed(orders.member_id,orders.mall_id))
    for update;
  if not found then raise exception 'AFTERSALE_STATE_CONFLICT'; end if;
  simulated := selected_order.mall_id='mall-zhudatuan'
    and selected_order.payment_state='unpaid' and selected_order.payment_deferred_at is not null
    and exists(select 1 from ordering.paymentsimulationreceipt r where r.order_id=p_order)
    and exists(select 1 from ordering.line line where line.order_id=p_order)
    and not exists(select 1 from ordering.line line join catalog.sku sku on sku.id=line.sku_id
      join catalog.product product on product.id=sku.product_id where line.order_id=p_order
      and product.attributes->>'simulated' is distinct from 'true');
  if selected_order.lifecycle_state not in('active','completed')
    or selected_order.payment_state='refunded'
    or (selected_order.payment_state='unpaid' and not simulated)
    or selected_order.aftersale_state in('requested','processing') then
    raise exception 'AFTERSALE_STATE_CONFLICT';
  end if;
  if p_kind='return' and selected_order.fulfillment_state not in('shipped','delivered') then
    raise exception 'ORDER_AFTERSALE_NOT_ALLOWED';
  end if;
  selected_lines := p_lines;
  if selected_lines is null and p_line is not null then selected_lines:=array[p_line]; end if;
  if selected_lines is null and (p_kind='return' or simulated) then
    select array_agg(id order by id) into selected_lines from ordering.line where order_id=p_order;
  end if;
  if selected_lines is not null then
    if cardinality(selected_lines)=0 or (select count(*) from ordering.line line
      where line.order_id=p_order and line.id=any(selected_lines))<>cardinality(selected_lines) then
      raise exception 'VALIDATION_FAILED:lines';
    end if;
    if exists(select 1 from ordering.aftersale existing where existing.order_id=p_order
      and (existing.line_id is null or existing.line_id=any(selected_lines))
      and existing.state in('requested','approved','processing','completed')) then
      raise exception 'AFTERSALE_STATE_CONFLICT';
    end if;
  end if;
  return query
  insert into ordering.aftersale(id,order_id,line_id,kind,state,quantity,amount_minor,reason,requested_by,
    requested_membership_id,supplier_leg_id,route_snapshot,return_method,created_at,updated_at,version)
  select 'aftersale:'||gen_random_uuid(),p_order,selected.id,p_kind,'requested',
    case when p_lines is not null or p_kind='return' or simulated then line.quantity else p_quantity end,
    case when p_lines is not null or p_kind='return' or simulated then line.payable_minor else p_amount_minor end,p_reason,
    nullif(current_setting('app.actor_id',true),''),nullif(current_setting('app.membership_id',true),''),
    line.supplier_leg_id,
    case when selected.id is null then jsonb_build_object('scope','order','routes',
      coalesce((select jsonb_agg(order_line.route_snapshot order by order_line.id)
        from ordering.line order_line where order_line.order_id=p_order),'[]'::jsonb))
    else line.route_snapshot||jsonb_build_object('orderLineId',line.id,'linePayableMinor',line.payable_minor) end,
    p_return_method,clock_timestamp(),clock_timestamp(),0
  from unnest(coalesce(selected_lines,array[p_line])) selected(id)
  left join ordering.line line on line.order_id=p_order and line.id=selected.id returning *;
  update ordering.orderrecord set aftersale_state='requested',version=version+1,updated_at=clock_timestamp()
  where id=p_order;
end
$function$;
revoke all on function ordering.apply_aftersale(text,bigint,text,text,text[],text,bigint,bigint,text) from public,anon,authenticated,service_role;
grant execute on function ordering.apply_aftersale(text,bigint,text,text,text[],text,bigint,bigint,text) to shopapp,zhudatuanpurchaseapi;

-- The return receipt and inspection use the same fulfillment records as shipment.
grant insert on fulfillment.returnrecord to zhudatuanwebapi;
grant update(state,tracking_number,inspection,version) on fulfillment.returnrecord to zhudatuanwebapi;
create policy zhudatuanwebapi_return_read on fulfillment.returnrecord for select to zhudatuanwebapi
 using(exists(select 1 from fulfillment.fulfillmentorder f where f.id=returnrecord.fulfillment_id and f.mall_id=returnrecord.mall_id
   and access.web_order_allowed(f.member_id,f.mall_id)));
create policy zhudatuanwebapi_return_insert on fulfillment.returnrecord for insert to zhudatuanwebapi
 with check(state='authorized' and exists(select 1 from fulfillment.fulfillmentorder f join ordering.aftersale a on a.order_id=f.order_id
   where f.id=returnrecord.fulfillment_id and f.mall_id=returnrecord.mall_id and a.id=returnrecord.aftersale_id
   and a.kind='return' and a.state='approved' and access.web_order_allowed(null,f.mall_id)));
create policy zhudatuanwebapi_return_update on fulfillment.returnrecord for update to zhudatuanwebapi
 using(access.web_order_allowed(null,mall_id))
 with check(access.web_order_allowed(null,mall_id) and state in('received','accepted','rejected'));

-- Complete only the explicit test receipt. Actual payment refunds continue
-- through the existing payment processor.
create function ordering.complete_simulated_refund(p_aftersale text)
returns boolean language plpgsql security definer
set search_path=pg_catalog,pg_temp set row_security=off as $function$
declare target record; already bigint; restock_id text;
begin
  select a.*,o.mall_id,o.scope_id,o.currency,o.transaction_id,o.correlation_id,o.payment_deferred_at,o.payment_state,o.total_minor,
    line.stockitem_id,line.route_id,line.route_version,line.quantity ordered_quantity
    into target from ordering.aftersale a join ordering.orderrecord o on o.id=a.order_id
    join ordering.line line on line.id=a.line_id and line.order_id=o.id
    join ordering.paymentsimulationreceipt receipt on receipt.order_id=o.id
    where a.id=p_aftersale and o.mall_id='mall-zhudatuan' and o.payment_deferred_at is not null
      and o.payment_state='unpaid' and a.state in('approved','processing','completed')
      and access.web_order_allowed(null,o.mall_id)
      and not exists(select 1 from ordering.line item join catalog.sku sku on sku.id=item.sku_id
        join catalog.product product on product.id=sku.product_id where item.order_id=o.id
        and product.attributes->>'simulated' is distinct from 'true')
    for update of a,o;
  if not found then return false; end if;
  if exists(select 1 from ordering.refundsimulationreceipt where aftersale_id=p_aftersale) then return true; end if;
  if target.kind='return' and (not exists(select 1 from fulfillment.returnrecord where aftersale_id=p_aftersale)
    or exists(select 1 from fulfillment.returnrecord where aftersale_id=p_aftersale and state<>'accepted')) then
    raise exception 'RETURN_INSPECTION_REQUIRED';
  end if;
  select coalesce(sum(amount_minor),0) into already from ordering.refundsimulationreceipt where order_id=target.order_id;
  if target.amount_minor is null or target.amount_minor<=0 or already+target.amount_minor>target.total_minor then
    raise exception 'SIMULATED_REFUND_AMOUNT_INVALID';
  end if;
  if target.kind='return' then
    insert into inventory.supplierrestockfact(id,aftersale_id,order_line_id,supplier_leg_id,stockitem_id,transaction_id,
      correlation_id,route_id,route_version,quantity,created_at)
    values('supplier-restock:'||p_aftersale,p_aftersale,target.line_id,target.supplier_leg_id,target.stockitem_id,
      target.transaction_id,target.correlation_id,target.route_id,target.route_version,target.quantity,clock_timestamp())
    on conflict(aftersale_id,order_line_id) do nothing returning id into restock_id;
    if restock_id is not null then
      update inventory.stockitem set onhand=onhand+target.quantity,version=version+1,updated_at=clock_timestamp()
      where id=target.stockitem_id and scope_id=target.mall_id;
      insert into inventory.movement(id,mall_id,stockitem_id,kind,quantity_delta,reference_type,reference_id,occurred_at)
      values('movement:supplier-return:'||p_aftersale,target.mall_id,target.stockitem_id,'return',target.quantity,
        'supplier_aftersale',p_aftersale,clock_timestamp())
      on conflict(mall_id,stockitem_id,kind,reference_type,reference_id) do nothing;
    end if;
  end if;
  perform finance.post(target.scope_id,'order.simulated_return',p_aftersale,target.currency::text,
    'Simulated return - reverse deferred test receivable','commerce.revenue','income',
    'order.receivable.'||target.order_id,'asset',target.amount_minor,clock_timestamp());
  insert into ordering.refundsimulationreceipt values(p_aftersale,target.order_id,
    'SIM-REFUND-'||gen_random_uuid(),target.amount_minor,target.currency,clock_timestamp());
  update ordering.aftersale set state='completed',version=version+1,updated_at=clock_timestamp() where id=p_aftersale;
  update ordering.orderrecord orders set
    aftersale_state=case when exists(select 1 from ordering.aftersale pending where pending.order_id=orders.id
      and pending.state in('requested','approved','processing')) then 'processing' else 'resolved' end,
    fulfillment_state=case when target.kind='return' and not exists(select 1 from ordering.line line
      where line.order_id=orders.id and not exists(select 1 from ordering.aftersale a
      where a.line_id=line.id and a.kind='return' and a.state='completed')) then 'returned' else orders.fulfillment_state end,
    version=version+1,updated_at=clock_timestamp() where orders.id=target.order_id;
  return true;
end
$function$;
revoke all on function ordering.complete_simulated_refund(text) from public;
grant execute on function ordering.complete_simulated_refund(text) to zhudatuanwebapi;

do $scope$
declare definition text;
begin
 select pg_get_functiondef('access.resource_scope(text,text,text)'::regprocedure) into definition;
 definition:=replace(definition,
 '    if resolved is null then select scope_id into resolved from ordering.orderrecord where id=p_resource; end if;',
 '    if resolved is null then select scope_id into resolved from ordering.orderrecord where id=p_resource; end if;
    if resolved is null and p_operation in(''order.aftersales.approve'',''order.aftersales.reject'') then
      select orders.scope_id into resolved from ordering.aftersale a join ordering.orderrecord orders on orders.id=a.order_id
      where a.id=p_resource;
    end if;');
 execute definition;
end
$scope$;

commit;
