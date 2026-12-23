begin;

do $migration$
declare definition text;
begin
  select pg_get_functiondef('access.resource_scope(text,text,text)'::regprocedure) into definition;
  definition := replace(definition,
    '    if resolved is null then select scope_id into resolved from catalog.listing where id=p_resource; end if;',
    '    if resolved is null then select scope_id into resolved from catalog.listing where id=p_resource; end if;
    if resolved is null and p_operation=''catalog.products.update'' then
      select listing.scope_id into resolved from catalog.product product
        join catalog.sku sku on sku.product_id=product.id
        join catalog.listing listing on listing.sku_id=sku.id
        join access.membership membership on membership.id=p_membership_id
        join organization.unitclosure closure on closure.ancestor_id=membership.organization_id
          and closure.descendant_id=listing.scope_id
        where product.id=p_resource
        order by (listing.scope_id=membership.organization_id) desc,listing.scope_id limit 1;
    end if;');
  execute definition;
end
$migration$;

commit;
