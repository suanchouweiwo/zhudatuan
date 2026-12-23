begin;

create function ordering.record_test_payment_simulation(p_order text)
returns table(intent text,receipt_number text,amount_minor bigint,currency char(3))
language plpgsql security definer set search_path=pg_catalog,pg_temp set row_security=off
as $function$
begin
  insert into ordering.paymentsimulationreceipt(order_id,receipt_number,amount_minor,currency,verified_at)
  select orders.id,'SIM-'||gen_random_uuid(),orders.total_minor,orders.currency,clock_timestamp()
  from ordering.orderrecord orders
  where orders.id=p_order and orders.mall_id='mall-zhudatuan'
    and orders.member_id=nullif(current_setting('app.scope_id',true),'')
    and access.purchase_member_mall_allowed(orders.member_id,orders.mall_id)
    and orders.payment_state='unpaid' and orders.payment_deferred_at is not null
    and exists(select 1 from ordering.line where order_id=orders.id)
    and not exists(select 1 from ordering.line line join catalog.sku sku on sku.id=line.sku_id
      join catalog.product product on product.id=sku.product_id
      where line.order_id=orders.id and product.attributes->>'simulated' is distinct from 'true')
  on conflict(order_id) do nothing;
  return query select payment_intent.id,receipt.receipt_number,receipt.amount_minor,receipt.currency
  from ordering.paymentsimulationreceipt receipt
  join ordering.orderrecord orders on orders.id=receipt.order_id
  join payment.intent payment_intent on payment_intent.order_id=orders.id and payment_intent.mall_id=orders.mall_id
  where orders.id=p_order and orders.member_id=nullif(current_setting('app.scope_id',true),'')
    and access.purchase_member_mall_allowed(orders.member_id,orders.mall_id);
end
$function$;
revoke all on function ordering.record_test_payment_simulation(text) from public;
grant execute on function ordering.record_test_payment_simulation(text) to zhudatuanpurchaseapi;

grant select on fulfillment.line to zhudatuanwebapi;
create policy zhudatuanwebapi_order_line_read on fulfillment.line for select to zhudatuanwebapi
 using(exists(select 1 from fulfillment.fulfillmentorder f where f.id=line.fulfillment_id and f.mall_id=line.mall_id and access.web_order_allowed(f.member_id,f.mall_id)));

commit;
