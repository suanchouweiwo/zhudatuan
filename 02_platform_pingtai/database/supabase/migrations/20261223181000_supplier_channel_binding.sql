begin;
do $migration$
begin
  execute replace(pg_get_functiondef('access.test_supplier_console(text,text,bigint,bigint,text)'::regprocedure),
    'zhudatuanwebapi','zhudatuanidentityapi');
end $migration$;
revoke execute on function access.test_supplier_console(text,text,bigint,bigint,text) from zhudatuanwebapi;
grant execute on function access.test_supplier_console(text,text,bigint,bigint,text) to zhudatuanidentityapi;
commit;
