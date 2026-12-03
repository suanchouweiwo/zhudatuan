begin;

alter table ordering.orderrecord add column if not exists payment_deferred_at timestamptz;

create function access.defer_storefront_test_order_payment(
  p_membership text,p_session text,p_order text,p_mall text
) returns table(id text,mall_id text,member_id text,currency text,receivable_minor double precision,changed boolean)
language plpgsql volatile security definer
set search_path=pg_catalog,pg_temp
set row_security=off as $function$
declare selected ordering.orderrecord%rowtype; selected_intent payment.intent%rowtype;
begin
  if session_user<>'zhudatuanpurchaseapi' or p_mall is distinct from 'mall-zhudatuan' then
    raise exception 'ORDER_PAYMENT_DEFERRAL_UNAVAILABLE';
  end if;

  select orders.* into selected
  from access.purchase_session_context(p_membership,p_session,true) context
  join ordering.orderrecord orders on orders.id=p_order and orders.mall_id=context.mall_id
    and orders.member_id=context.member_id
  where context.mall_id=p_mall
  for update of orders;

  if selected.id is null then
    raise exception 'ORDER_PAYMENT_DEFERRAL_UNAVAILABLE';
  end if;
  if selected.payment_deferred_at is not null then
    return query select selected.id,selected.mall_id,selected.member_id,selected.currency::text,
      selected.total_minor::float8,false;
    return;
  end if;

  select intent.* into selected_intent
  from payment.intent intent
  where intent.order_id=selected.id and intent.mall_id=selected.mall_id
  for update;

  if selected.payment_state<>'unpaid' or selected.lifecycle_state<>'created'
    or selected.fulfillment_state<>'unallocated' or selected.aftersale_state<>'none'
    or selected_intent.id is null or selected_intent.state<>'created'
    or not exists(select 1 from ordering.line line where line.order_id=selected.id)
    or exists(select 1 from ordering.line line where line.order_id=selected.id
      and left(coalesce(line.title_snapshot,''),1)<>'t')
    or exists(select 1 from payment.attempt attempt where attempt.mall_id=selected.mall_id
      and attempt.intent_id=selected_intent.id)
    or exists(select 1 from payment.payment received where received.mall_id=selected.mall_id
      and received.intent_id=selected_intent.id)
    or (select coalesce(sum(tender.amount_minor),0) from payment.intenttender tender
      where tender.mall_id=selected.mall_id and tender.intent_id=selected_intent.id and tender.kind='wechat')<>selected.total_minor
  then
    raise exception 'ORDER_PAYMENT_DEFERRAL_UNAVAILABLE';
  end if;

  insert into fulfillment.fulfillmentorder(id,mall_id,member_id,provider_scope_id,order_id,suborder_id,
    provider,partner_id,kind,state,source_effect_id,amount_minor,idempotency_key,created_at,updated_at,version)
  select 'fulfillment:'||leg.id,selected.mall_id,selected.member_id,selected.scope_id,selected.id,leg.id,
    leg.provider,leg.partner_id,case when bool_or(product.product_type='virtual') then 'digital' else 'shipment' end,
    'pending','deferred-payment:'||selected.id,sum(line.payable_minor),'deferred-payment:'||leg.id,
    clock_timestamp(),clock_timestamp(),0
  from ordering.suborder leg
  join ordering.line line on line.order_id=leg.order_id and line.route_id is not distinct from leg.route_id
  join catalog.sku sku on sku.id=line.sku_id
  join catalog.product product on product.id=sku.product_id
  where leg.order_id=selected.id
  group by leg.id,leg.provider,leg.partner_id;
  if not found then raise exception 'ORDER_FULFILLMENT_UNAVAILABLE'; end if;

  insert into fulfillment.line(mall_id,fulfillment_id,order_line_id,quantity)
  select delivery.mall_id,delivery.id,line.id,line.quantity
  from fulfillment.fulfillmentorder delivery
  join ordering.suborder leg on leg.id=delivery.suborder_id
  join ordering.line line on line.order_id=leg.order_id and line.route_id is not distinct from leg.route_id
  where delivery.mall_id=selected.mall_id and delivery.order_id=selected.id;

  if not exists(select 1 from finance.journal journal where journal.scope_id=selected.scope_id
    and journal.reference_type='order.placed' and journal.reference_id=selected.id and journal.state='posted') then
    perform finance.post(selected.scope_id,'order.placed',selected.id,selected.currency::text,
      'External-tender order receivable accrual','order.receivable.'||selected.id,'asset',
      'commerce.revenue','income',selected.total_minor,date_trunc('milliseconds',selected.created_at));
  end if;

  update ordering.orderrecord orders
  set payment_deferred_at=clock_timestamp(),lifecycle_state='active',fulfillment_state='allocated',
    version=orders.version+1,updated_at=clock_timestamp()
  where orders.id=selected.id;

  return query select selected.id,selected.mall_id,selected.member_id,selected.currency::text,
    selected.total_minor::float8,true;
end
$function$;

alter function access.defer_storefront_test_order_payment(text,text,text,text) owner to zhudatuanroot;
revoke all on function access.defer_storefront_test_order_payment(text,text,text,text) from public;
grant execute on function access.defer_storefront_test_order_payment(text,text,text,text) to zhudatuanpurchaseapi;

grant update(fulfillment_state,lifecycle_state,updated_at,version) on ordering.orderrecord to zhudatuanwebapi;
create policy zhudatuanwebapi_member_receipt on ordering.orderrecord for update to zhudatuanwebapi
  using(member_id=nullif(current_setting('app.scope_id',true),'') and access.web_order_allowed(member_id,mall_id)
    and ((fulfillment_state='shipped' and lifecycle_state='active')
      or (fulfillment_state='delivered' and lifecycle_state='completed')))
  with check(member_id=nullif(current_setting('app.scope_id',true),'') and access.web_order_allowed(member_id,mall_id)
    and fulfillment_state='delivered' and lifecycle_state='completed');

create policy zhudatuanwebapi_order_fulfillment_read on fulfillment.fulfillmentorder for select to zhudatuanwebapi
  using(access.web_order_allowed(member_id,mall_id));
create policy zhudatuanwebapi_order_milestone_read on fulfillment.milestone for select to zhudatuanwebapi
  using(exists(select 1 from fulfillment.fulfillmentorder delivery where delivery.id=fulfillment_id
    and delivery.mall_id=milestone.mall_id and access.web_order_allowed(delivery.member_id,delivery.mall_id)));

grant update(state,version,updated_at) on fulfillment.fulfillmentorder to zhudatuanwebapi;
grant insert on fulfillment.milestone to zhudatuanwebapi;
create policy zhudatuanwebapi_deferred_shipment on ordering.orderrecord for update to zhudatuanwebapi
  using(payment_deferred_at is not null and lifecycle_state='active' and access.web_order_allowed(null,mall_id))
  with check(payment_deferred_at is not null and lifecycle_state='active' and fulfillment_state='shipped'
    and access.web_order_allowed(null,mall_id));
create policy zhudatuanwebapi_deferred_shipping on fulfillment.fulfillmentorder for update to zhudatuanwebapi
  using(kind='shipment' and access.web_order_allowed(null,mall_id) and exists(select 1 from ordering.orderrecord orders
    where orders.id=order_id and orders.mall_id=fulfillmentorder.mall_id and orders.payment_deferred_at is not null))
  with check(kind='shipment' and state='processing' and access.web_order_allowed(null,mall_id) and exists(
    select 1 from ordering.orderrecord orders where orders.id=order_id and orders.mall_id=fulfillmentorder.mall_id
    and orders.payment_deferred_at is not null));
create policy zhudatuanwebapi_deferred_tracking on fulfillment.milestone for insert to zhudatuanwebapi
  with check(kind='shipment' and state='shipped' and access.web_order_allowed(null,mall_id)
    and exists(select 1 from fulfillment.fulfillmentorder delivery
      join ordering.orderrecord orders on orders.id=delivery.order_id and orders.mall_id=delivery.mall_id
      where delivery.id=fulfillment_id and delivery.mall_id=milestone.mall_id and orders.payment_deferred_at is not null));

insert into runtime.schemaversion(version,checksum)
values('20261203160000',encode(public.digest('allow-test-order-deferred-payment:v1','sha256'),'hex'));

commit;
