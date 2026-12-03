begin;

create table ordering.shipmentsimulationreceipt(
  order_id text primary key references ordering.orderrecord(id),
  simulated_at timestamptz not null
);

alter table ordering.shipmentsimulationreceipt enable row level security;
grant select on ordering.shipmentsimulationreceipt to zhudatuanwebapi;

create policy consoleread on ordering.shipmentsimulationreceipt for select to zhudatuanwebapi using(
  exists(select 1 from ordering.orderrecord orders
    where orders.id=shipmentsimulationreceipt.order_id and access.web_order_allowed(orders.member_id,orders.mall_id))
);

insert into ordering.shipmentsimulationreceipt(order_id,simulated_at)
select orders.id,clock_timestamp()
from ordering.orderrecord orders
join ordering.paymentsimulationreceipt payment_simulation on payment_simulation.order_id=orders.id
where orders.mall_id='mall-zhudatuan' and orders.payment_state='unpaid'
  and payment_simulation.receipt_number='SIM-1796263022363-4677605a'
  and payment_simulation.amount_minor=34000 and payment_simulation.currency='CNY';

insert into runtime.schemaversion(version,checksum)
values('20261203130000',encode(public.digest('storefront-shipment-simulation-receipt:v1','sha256'),'hex'));

commit;
