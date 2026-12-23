begin;

-- Reuse explicit password reauthentication without elevating the session's
-- existing phone-based assurance or changing Owner verification.
create function access.operator_recent_password(p_session text,p_actor text,p_membership text)
returns boolean
language sql stable security definer
set search_path=pg_catalog,pg_temp
as $function$
  select exists(
    select 1 from identity.session session
    join identity.assurance evidence on evidence.session_id=session.id
      and evidence.principal_id=session.principal_id
      and evidence.account_id=session.account_id and evidence.realm_id=session.realm_id
    where session.id=p_session and session.principal_id=p_actor
      and session.membership_id=p_membership and session.revoked_at is null
      and session.expires_at>clock_timestamp()
      and evidence.method='password' and evidence.level=2
      and evidence.verified_at<=clock_timestamp()
      and evidence.verified_at>clock_timestamp()-interval '10 minutes'
      and evidence.expires_at>clock_timestamp()
  )
$function$;
revoke all on function access.operator_recent_password(text,text,text) from public;
grant execute on function access.operator_recent_password(text,text,text) to zhudatuanwebapi;

grant update(state,version,updated_at) on ordering.aftersale to zhudatuanwebapi;
grant update(aftersale_state) on ordering.orderrecord to zhudatuanwebapi;
grant insert on ordering.reviewaction,runtime.job to zhudatuanwebapi;

create policy zhudatuanwebapi_aftersale_review on ordering.aftersale
  for update to zhudatuanwebapi
  using(state='requested' and exists(
    select 1 from ordering.orderrecord orders where orders.id=aftersale.order_id
      and access.web_order_allowed(null,orders.mall_id)))
  with check(state in('approved','rejected') and exists(
    select 1 from ordering.orderrecord orders where orders.id=aftersale.order_id
      and access.web_order_allowed(null,orders.mall_id)));

create policy zhudatuanwebapi_order_aftersale_state on ordering.orderrecord
  for update to zhudatuanwebapi
  using(access.web_order_allowed(null,mall_id))
  with check(access.web_order_allowed(null,mall_id) and aftersale_state in('processing','rejected'));

create policy zhudatuanwebapi_reviewaction_insert on ordering.reviewaction
  for insert to zhudatuanwebapi
  with check(actor_id=nullif(current_setting('app.actor_id',true),'')
    and membership_id=nullif(current_setting('app.membership_id',true),'')
    and previous_state='requested' and next_state in('approved','rejected')
    and exists(select 1 from ordering.aftersale aftersale join ordering.orderrecord orders
      on orders.id=aftersale.order_id where aftersale.id=reviewaction.aftersale_id
        and aftersale.state=reviewaction.next_state and access.web_order_allowed(null,orders.mall_id)));

create policy zhudatuanwebapi_aftersale_refund_job on runtime.job
  for insert to zhudatuanwebapi
  with check(kind='paymentrefund' and owner='payment' and state='queued'
    and id='job:refund:'||(payload->>'aftersale')
    and exists(select 1 from ordering.aftersale aftersale join ordering.orderrecord orders
      on orders.id=aftersale.order_id where aftersale.id=job.payload->>'aftersale'
        and aftersale.state='approved' and orders.scope_id=job.scope_id
        and access.web_order_allowed(null,orders.mall_id)));

commit;
