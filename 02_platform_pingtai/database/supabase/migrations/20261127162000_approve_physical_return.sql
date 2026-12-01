begin;

create function ordering.approve_physical_return(p_aftersale text,p_version bigint,p_reason text,p_evidence jsonb,p_grant jsonb,p_trace text)
returns table(id text,order_id text,requested_by text,state text,version bigint)
language plpgsql security definer
set search_path=pg_catalog,pg_temp set row_security=off as $function$
declare
  selected ordering.aftersale%rowtype;
  current_actor text := nullif(current_setting('app.actor_id',true),'');
  current_membership text := nullif(current_setting('app.membership_id',true),'');
begin
  -- Serialize against other applications and approvals for the same order.
  perform 1 from ordering.orderrecord orders join ordering.aftersale sale on sale.order_id=orders.id
  where sale.id=p_aftersale and access.scope_allowed(orders.mall_id)
    and (session_user<>'zhudatuanwebapi' or access.web_scope_allowed(orders.mall_id))
    and exists(select 1 from access.membership member where member.id=current_membership
      and member.client='operator' and member.status='active')
  for update of orders;
  if not found or current_actor is null then raise exception 'AFTERSALE_REVIEW_CONFLICT_OR_SEPARATION'; end if;

  update ordering.aftersale sale set state='approved',version=sale.version+1,updated_at=clock_timestamp()
    where sale.id=p_aftersale and sale.kind='return' and sale.state='requested'
      and coalesce(sale.requested_by,'')<>current_actor and (p_version is null or sale.version=p_version)
    returning sale.* into selected;
  if not found then raise exception 'AFTERSALE_REVIEW_CONFLICT_OR_SEPARATION'; end if;

  insert into fulfillment.returnrecord(id,mall_id,aftersale_id,fulfillment_id,state)
  select 'return:'||gen_random_uuid(),shipment.mall_id,selected.id,shipment.id,'authorized'
  from fulfillment.fulfillmentorder shipment
  where shipment.order_id=selected.order_id and shipment.kind='shipment'
    and exists(select 1 from fulfillment.milestone step where step.fulfillment_id=shipment.id
      and step.kind='shipment' and step.state='shipped')
    and (selected.line_id is null or exists(select 1 from fulfillment.line line
      where line.fulfillment_id=shipment.id and line.order_line_id=selected.line_id));
  if not found then raise exception 'AFTERSALE_SHIPMENT_NOT_FOUND'; end if;

  insert into ordering.reviewaction(id,aftersale_id,previous_state,next_state,reason,evidence,actor_id,membership_id,grant_evidence,trace_id,occurred_at)
  values('review:'||gen_random_uuid(),selected.id,'requested','approved',p_reason,p_evidence,current_actor,current_membership,p_grant,p_trace,clock_timestamp());

  update ordering.orderrecord orders set aftersale_state='processing',version=orders.version+1,updated_at=clock_timestamp()
  where orders.id=selected.order_id;
  return query select selected.id,selected.order_id,selected.requested_by,selected.state,selected.version;
end
$function$;

revoke all on function ordering.approve_physical_return(text,bigint,text,jsonb,jsonb,text) from public,anon,authenticated,service_role;
grant execute on function ordering.approve_physical_return(text,bigint,text,jsonb,jsonb,text) to shopapp,zhudatuanwebapi;

commit;
