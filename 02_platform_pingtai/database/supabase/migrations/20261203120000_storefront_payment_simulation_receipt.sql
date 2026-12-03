begin;

create table ordering.paymentsimulationreceipt(
  order_id text primary key references ordering.orderrecord(id),
  receipt_number text not null unique,
  amount_minor bigint not null check(amount_minor>0),
  currency char(3) not null,
  verified_at timestamptz not null
);

alter table ordering.paymentsimulationreceipt enable row level security;
grant select on ordering.paymentsimulationreceipt to zhudatuanwebapi;

create policy storefrontread on ordering.paymentsimulationreceipt for select to zhudatuanwebapi using(
  exists(select 1 from ordering.orderrecord orders
    where orders.id=order_id and access.web_order_allowed(orders.member_id,orders.mall_id))
);

insert into ordering.paymentsimulationreceipt(order_id,receipt_number,amount_minor,currency,verified_at)
select orders.id,'SIM-1796263022363-4677605a',orders.total_minor,orders.currency,to_timestamp(1796263022.363)
from ordering.orderrecord orders
where orders.mall_id='mall-zhudatuan' and orders.payment_state='unpaid'
  and public.digest(orders.id,'sha256')=decode('f3cbb6a7324a5a607fea88bff1be41ac9ddf811ccc0b0cc14cac8a8bb7954151','hex');

insert into runtime.schemaversion(version,checksum)
values('20261203120000',encode(public.digest('storefront-payment-simulation-receipt:v1','sha256'),'hex'));

commit;
