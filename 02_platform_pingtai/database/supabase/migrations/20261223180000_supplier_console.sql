begin;
create function access.test_supplier_console(p_action text,p_key text,p_version bigint,p_qty bigint,p_batch text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare supplier constant text:='partner:zhudatuan:test-supplier';
  result jsonb; qty bigint; receipt finance.supplier_simulation_statement;
begin
  if session_user <> 'zhudatuanwebapi' or not access.web_order_allowed(null,'mall-zhudatuan')
    or not exists(select 1 from access.membership m join access.membershiprole mr on mr.membership_id=m.id
      join access.role role_entry on role_entry.id=mr.role_id
      where m.id=current_setting('app.membership_id',true) and m.status='active' and m.client='operator'
        and m.organization_id='tenant-zhudatuan' and role_entry.id='role-mall-admin:tenant-zhudatuan'
        and role_entry.status='active' and mr.effective_at<=now() and (mr.expires_at is null or mr.expires_at>now()))
  then raise insufficient_privilege; end if;
  if p_action='stock' then
    if p_qty is null or p_qty<0 or p_qty>2147483647 or nullif(p_batch,'') is null then raise invalid_parameter_value; end if;
    qty:=inventory.sync_test_supplier_stock(p_key,p_version,p_qty,p_batch);
    return jsonb_build_object('onhand',qty);
  elsif p_action='settle' then
    receipt:=finance.settle_test_supplier(p_key);
    return jsonb_build_object('id',receipt.id,'state',receipt.state,'delta',receipt.settlement_delta_minor);
  elsif p_action='inventory' then
    select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'sku',s.sku_id,'title',p.title,'onhand',s.onhand,
      'version',s.version,'synced',last_sync.observed_at) order by p.title,s.id),'[]') into result
    from inventory.stockitem s join catalog.sku sku on sku.id=s.sku_id join catalog.product p on p.id=sku.product_id
    left join lateral(select observed_at from inventory.observation where stockitem_id=s.id and source=supplier
      and kind='stock' order by observed_at desc limit 1) last_sync on true
    where s.scope_id='mall-zhudatuan' and p.attributes->>'simulated'='true' and exists(
      select 1 from catalog.supplyoffer so where so.stockitem_id=s.id and so.sku_id=s.sku_id
      and so.mall_id=s.scope_id and so.supplier_id=supplier and so.status='active');
  elsif p_action='orders' then
    select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'number',o.order_number,'status',r.state,
      'fulfillment',o.fulfillment_state,'after',o.aftersale_state,'gross',s.cost_minor,
      'accepted',accepted.external_id,'tracking',ship.external_id,'returned',ret.amount,
      'eligible',r.state in('completed','returned') and f.state='completed' and ship.external_id is not null
        and accepted.external_id=pay.receipt_number and o.fulfillment_state in('delivered','returned')
        and o.aftersale_state not in('requested','processing') and o.payment_state='unpaid' and o.payment_deferred_at is not null,
      'statements',bills.history) order by o.created_at desc),'[]') into result
    from ordering.suborder s join ordering.orderrecord o on o.id=s.order_id
    join ordering.paymentsimulationreceipt pay on pay.order_id=o.id
    join fulfillment.supplierresponsibility r on r.supplier_leg_id=s.id
    left join fulfillment.fulfillmentorder f on f.suborder_id=s.id and f.order_id=o.id
    left join fulfillment.milestone accepted on accepted.fulfillment_id=f.id and accepted.kind='supplier' and accepted.state='accepted'
    left join fulfillment.milestone ship on ship.fulfillment_id=f.id and ship.kind='shipment' and ship.state='shipped'
    cross join lateral(select coalesce(sum(round(l.cost_minor::numeric*t.quantity/l.quantity)),0) amount
      from fulfillment.supplierreturnfact t join ordering.line l on l.id=t.order_line_id
      where t.supplier_leg_id=s.id and t.state='accepted') ret
    cross join lateral(select coalesce(jsonb_agg(jsonb_build_object('id',b.id,'date',b.created_at,'supplier',b.supplier_minor,
      'internal',b.internal_minor,'difference',b.difference_minor,'returned',b.returned_minor,'delta',b.settlement_delta_minor,
      'state',b.state) order by b.created_at desc),'[]') history from finance.supplier_simulation_statement b
      where b.supplier_leg_id=s.id) bills
    where s.supplier_id=supplier and s.route_id='route:zhudatuan:test' and o.mall_id='mall-zhudatuan';
  else raise invalid_parameter_value;
  end if;
  return jsonb_build_object('items',result);
end $$;
revoke all on function access.test_supplier_console(text,text,bigint,bigint,text) from public;
grant execute on function access.test_supplier_console(text,text,bigint,bigint,text) to zhudatuanwebapi;
commit;
