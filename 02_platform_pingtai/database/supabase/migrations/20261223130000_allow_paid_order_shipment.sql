begin;

alter policy zhudatuanwebapi_deferred_shipment on ordering.orderrecord
  using((payment_state='paid' or payment_deferred_at is not null)
    and lifecycle_state='active' and access.web_order_allowed(null,mall_id))
  with check((payment_state='paid' or payment_deferred_at is not null)
    and lifecycle_state='active' and fulfillment_state='shipped'
    and access.web_order_allowed(null,mall_id));

alter policy zhudatuanwebapi_deferred_shipping on fulfillment.fulfillmentorder
  using(kind='shipment' and access.web_order_allowed(null,mall_id) and exists(
    select 1 from ordering.orderrecord orders
    where orders.id=fulfillmentorder.order_id and orders.mall_id=fulfillmentorder.mall_id
      and orders.lifecycle_state='active'
      and (orders.payment_state='paid' or orders.payment_deferred_at is not null)))
  with check(kind='shipment' and state='processing' and access.web_order_allowed(null,mall_id) and exists(
    select 1 from ordering.orderrecord orders
    where orders.id=fulfillmentorder.order_id and orders.mall_id=fulfillmentorder.mall_id
      and orders.lifecycle_state='active'
      and (orders.payment_state='paid' or orders.payment_deferred_at is not null)));

alter policy zhudatuanwebapi_deferred_tracking on fulfillment.milestone
  with check(kind='shipment' and state='shipped' and access.web_order_allowed(null,mall_id)
    and exists(select 1 from fulfillment.fulfillmentorder delivery
      join ordering.orderrecord orders on orders.id=delivery.order_id and orders.mall_id=delivery.mall_id
      where delivery.id=milestone.fulfillment_id and delivery.mall_id=milestone.mall_id
        and orders.lifecycle_state='active'
        and (orders.payment_state='paid' or orders.payment_deferred_at is not null)));

commit;
