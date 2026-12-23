begin;

-- Explicit test supplier for the existing simulated import package only.
insert into partner.partner(id,scope_id,kind,name,status,version,created_at,updated_at)
values('partner:zhudatuan:test-supplier','mall-zhudatuan','supplier','主打团测试供应商','active',0,now(),now())
on conflict(id) do nothing;

insert into partner.supplierrelationship(id,relationship_id,relationship_version,supplier_id,purchasing_node_id,
 realm_id,line_id,mall_id,product_scope,status,effective_at,created_at)
select 'relationship-version:zhudatuan:test:1','relationship:zhudatuan:test',1,
 'partner:zhudatuan:test-supplier','node:zhudatuan:l0','realm:l0','line:zhudatuan:commerce:v1','mall-zhudatuan',
 jsonb_build_object('skus',jsonb_agg(distinct s.id),'simulated',true),'active',now(),now()
from catalog.listing l join catalog.sku s on s.id=l.sku_id join catalog.product p on p.id=s.product_id
where l.scope_id='mall-zhudatuan' and p.attributes->>'simulated'='true' and p.owner_partner_id is null
having count(*)>0
on conflict(id) do nothing;

insert into partner.suppliercontract(id,contract_id,contract_version,supplier_relationship_id,supply_terms,
 fulfillment_party_id,settlement_party_id,invoice_party_id,status,effective_at,created_at)
values('contract-version:zhudatuan:test:1','contract:zhudatuan:test',1,'relationship-version:zhudatuan:test:1',
 '{"supply":"direct","simulated":true,"costBasis":"test retail price"}',
 'partner:zhudatuan:test-supplier','partner:zhudatuan:test-supplier','partner:zhudatuan:test-supplier','active',now(),now())
on conflict(id) do nothing;
insert into partner.supplyroute(route_id,route_version,supplier_relationship_id,contract_id,line_id,mall_id,status,effective_at)
values('route:zhudatuan:test',1,'relationship-version:zhudatuan:test:1','contract-version:zhudatuan:test:1',
 'line:zhudatuan:commerce:v1','mall-zhudatuan','active',now()) on conflict do nothing;
insert into partner.supplyroutestep(route_id,route_version,sequence_no,line_id,signed_level,node_id,party_id,party_kind,edge_kind,effective_at)
values('route:zhudatuan:test',1,1,'line:zhudatuan:commerce:v1','L0','node:zhudatuan:l0','mall-zhudatuan','operating_owner','operates',now()),
 ('route:zhudatuan:test',1,2,'line:zhudatuan:commerce:v1','L-2',null,'partner:zhudatuan:test-supplier','supplier','supplier_contract',now())
on conflict do nothing;

insert into catalog.supplyoffer(id,mall_id,sku_id,supplier_id,supplier_relationship_id,contract_id,route_id,route_version,
 stockitem_id,unit_cost_minor,status,effective_at)
select distinct on (s.id) 'offer:zhudatuan:test:'||s.id,l.scope_id,s.id,'partner:zhudatuan:test-supplier',
 'relationship-version:zhudatuan:test:1','contract-version:zhudatuan:test:1','route:zhudatuan:test',1,
 stock.id,price.amount_minor,'active',now()
from catalog.listing l join catalog.sku s on s.id=l.sku_id join catalog.product p on p.id=s.product_id
join inventory.stockitem stock on stock.sku_id=s.id and stock.scope_id=l.scope_id and stock.status='active'
join pricing.price price on price.sku_id=s.id join pricing.pricebook book on book.id=price.book_id
 and book.scope_id=l.scope_id and book.status='active' and book.currency='CNY'
where l.scope_id='mall-zhudatuan' and p.attributes->>'simulated'='true' and p.owner_partner_id is null
 and price.effective_at<=now() and (price.expires_at is null or price.expires_at>now())
order by s.id,price.effective_at desc,stock.id
on conflict(id) do nothing;

update catalog.product p set owner_partner_id='partner:zhudatuan:test-supplier',version=p.version+1,updated_at=now()
where p.owner_partner_id is null and p.attributes->>'simulated'='true'
 and exists(select 1 from catalog.sku s join catalog.supplyoffer o on o.sku_id=s.id
 where s.product_id=p.id and o.supplier_id='partner:zhudatuan:test-supplier' and o.mall_id='mall-zhudatuan');

grant usage on schema partner to zhudatuanwebapi;
grant select on partner.partner to zhudatuanwebapi;
create policy zhudatuanwebapi_catalog_supplier_read on partner.partner for select to zhudatuanwebapi
 using(access.web_scope_allowed(scope_id));

grant update(title,attributes,version,updated_at) on catalog.product to zhudatuanidentityapi;
create policy zhudatuanidentityapi_catalog_product_update on catalog.product for update to zhudatuanidentityapi
 using(exists(select 1 from catalog.sku s join catalog.listing l on l.sku_id=s.id
  where s.product_id=product.id and access.scope_allowed(l.scope_id)))
 with check(exists(select 1 from catalog.sku s join catalog.listing l on l.sku_id=s.id
  where s.product_id=product.id and access.scope_allowed(l.scope_id)));

commit;
