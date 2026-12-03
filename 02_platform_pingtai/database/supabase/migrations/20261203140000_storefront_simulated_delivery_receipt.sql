begin;

alter table ordering.shipmentsimulationreceipt
  add column in_transit_at timestamptz,
  add column signed_at timestamptz,
  add constraint simulation_delivery_sequence check(
    (in_transit_at is null or in_transit_at >= simulated_at)
    and (signed_at is null or (in_transit_at is not null and signed_at >= in_transit_at))
  );

update ordering.shipmentsimulationreceipt shipment
set in_transit_at=greatest(clock_timestamp(),shipment.simulated_at)
from ordering.paymentsimulationreceipt payment_simulation,ordering.orderrecord orders
where shipment.order_id=payment_simulation.order_id and orders.id=shipment.order_id
  and payment_simulation.receipt_number='SIM-1796263022363-4677605a'
  and orders.mall_id='mall-zhudatuan' and orders.payment_state='unpaid'
  and orders.fulfillment_state='unallocated' and shipment.in_transit_at is null;

update ordering.shipmentsimulationreceipt shipment
set signed_at=greatest(clock_timestamp(),shipment.in_transit_at)
from ordering.paymentsimulationreceipt payment_simulation,ordering.orderrecord orders
where shipment.order_id=payment_simulation.order_id and orders.id=shipment.order_id
  and payment_simulation.receipt_number='SIM-1796263022363-4677605a'
  and orders.mall_id='mall-zhudatuan' and orders.payment_state='unpaid'
  and orders.fulfillment_state='unallocated' and shipment.in_transit_at is not null and shipment.signed_at is null;

insert into runtime.schemaversion(version,checksum)
values('20261203140000',encode(public.digest('storefront-simulated-delivery-receipt:v1','sha256'),'hex'));

commit;
