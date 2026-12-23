begin;

create function catalog.require_zhudatuan_listing_supplier()
returns trigger language plpgsql security definer
set search_path=pg_catalog,pg_temp
as $body$
begin
  if new.scope_id='mall-zhudatuan' and new.status='published' and not exists(
    select 1 from catalog.sku sku
      join catalog.product product on product.id=sku.product_id
      join partner.partner supplier on supplier.id=product.owner_partner_id
      join catalog.supplyoffer offer on offer.sku_id=sku.id and offer.mall_id=new.scope_id
        and offer.supplier_id=supplier.id and offer.status='active'
      join partner.supplierrelationship relationship on relationship.id=offer.supplier_relationship_id
        and relationship.supplier_id=supplier.id and relationship.mall_id=new.scope_id and relationship.status='active'
      join partner.suppliercontract contract on contract.id=offer.contract_id
        and contract.supplier_relationship_id=relationship.id and contract.status='active'
      join partner.supplyroute route on route.route_id=offer.route_id and route.route_version=offer.route_version
        and route.supplier_relationship_id=relationship.id and route.contract_id=contract.id
        and route.mall_id=new.scope_id and route.status='active'
      where sku.id=new.sku_id and supplier.kind='supplier' and supplier.status='active'
        and offer.effective_at<=clock_timestamp() and (offer.superseded_at is null or offer.superseded_at>clock_timestamp())
        and relationship.effective_at<=clock_timestamp() and (relationship.superseded_at is null or relationship.superseded_at>clock_timestamp())
        and contract.effective_at<=clock_timestamp() and (contract.superseded_at is null or contract.superseded_at>clock_timestamp())
        and route.effective_at<=clock_timestamp() and (route.superseded_at is null or route.superseded_at>clock_timestamp())
  ) then
    raise exception 'CATALOG_SUPPLIER_RELATION_REQUIRED';
  end if;
  return new;
end
$body$;

create trigger zhudatuan_listing_supplier_relation before insert or update of status,sku_id,scope_id
on catalog.listing for each row execute function catalog.require_zhudatuan_listing_supplier();

commit;
