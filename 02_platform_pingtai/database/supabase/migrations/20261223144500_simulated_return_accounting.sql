begin;
insert into finance.accountingeventrule(event_type,version,recognition,debit_roles,credit_roles,subledger_kind,reversal_event,effective_at)
values ('order.simulated_return',1,'Reverse deferred test order receivable',array['commerce_revenue'],array['order_receivable'],'order_receivable','finance.journal.reversal','1970-01-01T00:00:00Z');
commit;
