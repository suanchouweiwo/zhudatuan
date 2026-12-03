-- Keep the conflict check within the scope of the purchase role's existing insert policy.
create policy zhudatuanpurchaseapiconflict on inventory.movement for select to zhudatuanpurchaseapi
  using (access.purchase_mall_allowed(mall_id)
    and reference_type = 'order'
    and reference_id ~ '^order:'
    and (kind = 'reserve' or (kind = 'commit' and access.purchase_order_allowed(reference_id))));
