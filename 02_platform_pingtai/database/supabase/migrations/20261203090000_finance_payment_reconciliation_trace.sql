begin;

create function finance.payment_reconciliation_trace(p_reconciliation text,p_item text)
returns jsonb language sql stable security definer
set search_path=pg_catalog,pg_temp as $function$
  select jsonb_build_object(
    'channelReference',line.external_reference,'currency',coalesce(line.currency,payment.currency),
    'orderNumber',orders.order_number,'paymentId',case when orders.id is not null then payment.id end,
    'paymentState',case when orders.id is not null then payment.state end,
    'entries',coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',entry.id,'journalId',journal.id,'side',entry.side,'account',account.code,
        'currency',account.currency,'amountMinor',entry.amount_minor::text,'postedAt',journal.posted_at
      ) order by journal.posted_at,journal.id,entry.id)
      from finance.journal journal join finance.entry entry on entry.journal_id=journal.id
      join finance.account account on account.id=entry.account_id and account.scope_id=reconciliation.scope_id
      where journal.state='posted' and journal.scope_id=reconciliation.scope_id
        and orders.id is not null and journal.reference_id=payment.id
        and journal.reference_type in('payment.succeeded','payment.late.detected')
    ),'[]'::jsonb)
  )
  from finance.reconciliation reconciliation
  join finance.reconciliationitem item on item.reconciliation_id=reconciliation.id
    and item.id=p_item and item.scope_id=reconciliation.scope_id and item.kind='payment'
  left join finance.statementline line on line.id=item.statement_line_id
    and line.reconciliation_id=reconciliation.id and line.scope_id=reconciliation.scope_id
  left join payment.payment payment on item.internal_type='payment' and payment.id=item.internal_id
    and payment.mall_id=reconciliation.scope_id
  left join payment.intent intent on intent.id=payment.intent_id and intent.mall_id=payment.mall_id
  left join ordering.orderrecord orders on orders.id=intent.order_id and orders.mall_id=intent.mall_id
    and orders.scope_id=reconciliation.scope_id and orders.member_id=intent.member_id
    and (line.id is null or exists(
      select 1 from payment.attempt attempt where attempt.intent_id=intent.id and attempt.mall_id=intent.mall_id
        and attempt.provider=reconciliation.provider and attempt.external_transaction=line.external_reference
        and attempt.state='succeeded'
    ))
  where reconciliation.id=p_reconciliation and access.scope_allowed(reconciliation.scope_id);
$function$;

revoke all on function finance.payment_reconciliation_trace(text,text) from public;
grant execute on function finance.payment_reconciliation_trace(text,text) to zhudatuanidentityapi,shopapp;

insert into runtime.schemaversion(version,checksum)
values('20261203090000',encode(public.digest('finance-payment-reconciliation-trace:v1','sha256'),'hex'));

commit;
