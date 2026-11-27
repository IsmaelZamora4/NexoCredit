begin;
select plan(48);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000031','financial-admin@test.invalid');
insert into public.stores (id, name, slug) values ('10000000-0000-0000-0000-000000000031','Financial Test','financial-test');
insert into public.store_memberships (store_id,user_id,role,status)
values ('10000000-0000-0000-0000-000000000031','00000000-0000-0000-0000-000000000031','store_admin','active');
insert into public.customers (id,store_id,given_names,family_names,identity_document_type,identity_document_number,
  credit_currency,credit_limit,compensatory_rate_type,compensatory_rate,compensatory_rate_period,
  moratory_rate_type,moratory_rate,moratory_rate_period,max_installments,cutoff_day,payment_day)
values ('20000000-0000-0000-0000-000000000031','10000000-0000-0000-0000-000000000031','Cliente','Financiero','TEST','F-031',
  'PEN',1000,'effective',0,'annual','effective',0,'annual',12,20,26);
insert into public.catalog_items (id,store_id,name,item_type,unit_of_measure,cash_price,credit_list_price,allows_month_end)
values ('30000000-0000-0000-0000-000000000031','10000000-0000-0000-0000-000000000031','Artículo sintético','product','unidad',10,10,true);

select ok((select relrowsecurity from pg_class where oid='public.credit_sales'::regclass), 'RLS enabled: credit_sales');
select ok((select relrowsecurity from pg_class where oid='public.credit_sale_items'::regclass), 'RLS enabled: credit_sale_items');
select ok((select relrowsecurity from pg_class where oid='public.credit_obligations'::regclass), 'RLS enabled: credit_obligations');
select ok((select relrowsecurity from pg_class where oid='public.account_cuts'::regclass), 'RLS enabled: account_cuts');
select ok((select relrowsecurity from pg_class where oid='public.credit_payments'::regclass), 'RLS enabled: credit_payments');
select ok((select relrowsecurity from pg_class where oid='public.credit_payment_allocations'::regclass), 'RLS enabled: credit_payment_allocations');

select ok(not has_table_privilege('anon','public.credit_sales','SELECT'), 'anon cannot read sales');
select ok(not has_table_privilege('anon','public.credit_obligations','SELECT'), 'anon cannot read obligations');
select ok(not has_table_privilege('anon','public.credit_payments','SELECT'), 'anon cannot read payments');
select ok(has_table_privilege('authenticated','public.credit_sales','SELECT'), 'authenticated has policy-filtered sales read');
select ok(has_table_privilege('authenticated','public.credit_obligations','SELECT'), 'authenticated has policy-filtered obligations read');
select ok(has_table_privilege('authenticated','public.account_cuts','SELECT'), 'authenticated has policy-filtered cuts read');
select ok(not has_table_privilege('authenticated','public.credit_sales','INSERT'), 'no direct sale insert');
select ok(not has_table_privilege('authenticated','public.credit_sales','UPDATE'), 'no direct sale update');
select ok(not has_table_privilege('authenticated','public.credit_payments','INSERT'), 'no direct payment insert');
select ok(not has_table_privilege('authenticated','public.credit_obligations','UPDATE'), 'no direct obligation update');
select ok(not has_table_privilege('authenticated','public.customers','UPDATE'), 'customer credit terms use controlled server RPC');

select ok(not has_function_privilege('anon','public.create_credit_sale(uuid,uuid,uuid,uuid,jsonb)','EXECUTE'), 'anon cannot execute sale RPC');
select ok(not has_function_privilege('authenticated','public.create_credit_sale(uuid,uuid,uuid,uuid,jsonb)','EXECUTE'), 'authenticated cannot forge financial snapshots');
select ok(has_function_privilege('service_role','public.create_credit_sale(uuid,uuid,uuid,uuid,jsonb)','EXECUTE'), 'server role can execute sale RPC');
select ok(not has_function_privilege('anon','public.record_credit_payment(uuid,uuid,uuid,uuid,jsonb)','EXECUTE'), 'anon cannot execute payment RPC');
select ok(not has_function_privilege('authenticated','public.record_credit_payment(uuid,uuid,uuid,uuid,jsonb)','EXECUTE'), 'authenticated cannot forge payment allocations');
select ok(has_function_privilege('service_role','public.record_credit_payment(uuid,uuid,uuid,uuid,jsonb)','EXECUTE'), 'server role can execute payment RPC');
select ok(not has_function_privilege('authenticated','public.update_customer_credit_terms(uuid,uuid,uuid,jsonb)','EXECUTE'), 'authenticated cannot bypass credit-limit validation');
select ok(has_function_privilege('service_role','public.update_customer_credit_terms(uuid,uuid,uuid,jsonb)','EXECUTE'), 'server role can update credit terms');
select ok(not has_function_privilege('authenticated','public.set_customer_credit_status(uuid,uuid,uuid,text)','EXECUTE'), 'authenticated cannot bypass outstanding-debt check');
select ok(has_function_privilege('service_role','public.set_customer_credit_status(uuid,uuid,uuid,text)','EXECUTE'), 'server role can set customer status');

select is((select count(*)::integer from pg_policies where schemaname='public' and tablename in
  ('credit_sales','credit_sale_items','credit_obligations','account_cuts','credit_payments','credit_payment_allocations')), 6,
  'one tenant/customer read policy per financial table');
select is((select count(*)::integer from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='public' and p.proname in ('create_credit_sale','record_credit_payment','update_customer_credit_terms','set_customer_credit_status') and p.prosecdef), 4,
  'financial write RPCs use SECURITY DEFINER');
select ok((select bool_and(proconfig @> array['search_path=""']) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='public' and p.proname in ('create_credit_sale','record_credit_payment','update_customer_credit_terms','set_customer_credit_status')), 'RPC search_path is empty');
select ok((select count(*)=1 from pg_constraint where conrelid='public.account_cuts'::regclass
  and conname='account_cuts_store_customer_date_key'), 'cut is unique by store, customer and date');
select ok((select count(*)=1 from information_schema.columns where table_schema='public' and table_name='customers'
  and column_name='moratory_capitalization_frequency'), 'moratory frequency is persisted separately');
select ok((select count(*)=1 from information_schema.columns where table_schema='public' and table_name='customers'
  and column_name='credit_used'), 'credit usage is serialized on the customer row');

set local role service_role;
select set_config('test.financial_sale_id', public.create_credit_sale(
  '00000000-0000-0000-0000-000000000031','10000000-0000-0000-0000-000000000031',
  '20000000-0000-0000-0000-000000000031','40000000-0000-0000-0000-000000000031',
  '{"mode":"month_end","currency":"PEN","purchase_at":"2026-09-15T12:00:00-05:00","cash_total":"10.00","credit_principal":"10.00","credit_basis":"10.00","terms_snapshot":{"max_installments":12,"cutoff_day":20,"payment_day":26},"calculation_snapshot":{"obligations":[{"sequence":1,"due_date":"2026-09-26","principal":"10.00","compensatory":"0.00","total":"10.00"}]},"items":[{"catalog_item_id":"30000000-0000-0000-0000-000000000031","quantity":"1","cash_unit_price":"10.00","credit_unit_price":"10.00"}],"obligations":[{"sequence":1,"due_date":"2026-09-26","principal":"10.00","compensatory":"0.00","total":"10.00"}]}'::jsonb
)::text,true);
reset role;
select is((select credit_used from public.customers where id='20000000-0000-0000-0000-000000000031'),10.00::numeric,'sale atomically reserves customer credit');
set local role service_role;
select is(public.create_credit_sale(
  '00000000-0000-0000-0000-000000000031','10000000-0000-0000-0000-000000000031',
  '20000000-0000-0000-0000-000000000031','40000000-0000-0000-0000-000000000031',
  '{"mode":"month_end","currency":"PEN","purchase_at":"2026-09-15T12:00:00-05:00","cash_total":"10.00","credit_principal":"10.00","credit_basis":"10.00","terms_snapshot":{"max_installments":12,"cutoff_day":20,"payment_day":26},"calculation_snapshot":{"obligations":[{"sequence":1,"due_date":"2026-09-26","principal":"10.00","compensatory":"0.00","total":"10.00"}]},"items":[{"catalog_item_id":"30000000-0000-0000-0000-000000000031","quantity":"1","cash_unit_price":"10.00","credit_unit_price":"10.00"}],"obligations":[{"sequence":1,"due_date":"2026-09-26","principal":"10.00","compensatory":"0.00","total":"10.00"}]}'::jsonb
)::text,current_setting('test.financial_sale_id'),'sale retry with the same payload is idempotent');
select is((select count(*)::integer from public.credit_sales where store_id='10000000-0000-0000-0000-000000000031'),1,'sale retry creates no duplicate');
select set_config('test.financial_obligation_id',(select id::text from public.credit_obligations where sale_id=current_setting('test.financial_sale_id')::uuid),true);
select throws_ok($$select public.update_customer_credit_terms('00000000-0000-0000-0000-000000000031','10000000-0000-0000-0000-000000000031','20000000-0000-0000-0000-000000000031','{"credit_limit":"9.99"}'::jsonb)$$,
  '23514','El límite no puede quedar debajo del crédito utilizado.','cannot lower limit below used credit');
select throws_ok($$select public.set_customer_credit_status('00000000-0000-0000-0000-000000000031','10000000-0000-0000-0000-000000000031','20000000-0000-0000-0000-000000000031','inactive')$$,
  '23514','No se puede desactivar un cliente con crédito pendiente.','cannot deactivate customer with outstanding credit');
select throws_ok($$select public.update_customer_credit_terms('00000000-0000-0000-0000-000000000031','10000000-0000-0000-0000-000000000031','20000000-0000-0000-0000-000000000031','{"credit_currency":"USD"}'::jsonb)$$,
  '23514','No se puede cambiar la moneda mientras exista crédito utilizado.','cannot change currency with outstanding credit');
select throws_ok($$select public.record_credit_payment(
  '00000000-0000-0000-0000-000000000031','10000000-0000-0000-0000-000000000031','20000000-0000-0000-0000-000000000031','50000000-0000-0000-0000-000000000031',
  jsonb_build_object('currency','PEN','paid_at','2026-09-26T12:00:00-05:00','amount','9.99',
    'allocations',jsonb_build_array(jsonb_build_object('obligation_id',current_setting('test.financial_obligation_id'),
      'principal','9.99','compensatory','0.00','moratory','0.00','total','9.99','days_late',0)))
)$$, '23514','El pago no liquida la obligación completa.','rejects partial payment');
select is((select count(*)::integer from public.credit_payments where customer_id='20000000-0000-0000-0000-000000000031'),0,'failed partial payment persists no receipt');
select set_config('test.financial_payment_id', public.record_credit_payment(
  '00000000-0000-0000-0000-000000000031','10000000-0000-0000-0000-000000000031',
  '20000000-0000-0000-0000-000000000031','50000000-0000-0000-0000-000000000031',
  jsonb_build_object('currency','PEN','paid_at','2026-09-26T12:00:00-05:00','amount','10.00',
    'allocations',jsonb_build_array(jsonb_build_object('obligation_id',current_setting('test.financial_obligation_id'),
      'principal','10.00','compensatory','0.00','moratory','0.00','total','10.00','days_late',0)))
)::text,true);
reset role;
select is((select credit_used from public.customers where id='20000000-0000-0000-0000-000000000031'),0.00::numeric,'full payment releases used principal');
select is((select status from public.credit_obligations where id=current_setting('test.financial_obligation_id')::uuid),'paid','full payment closes obligation');
set local role service_role;
select is(public.record_credit_payment(
  '00000000-0000-0000-0000-000000000031','10000000-0000-0000-0000-000000000031',
  '20000000-0000-0000-0000-000000000031','50000000-0000-0000-0000-000000000031',
  jsonb_build_object('currency','PEN','paid_at','2026-09-26T12:00:00-05:00','amount','10.00',
    'allocations',jsonb_build_array(jsonb_build_object('obligation_id',current_setting('test.financial_obligation_id'),
      'principal','10.00','compensatory','0.00','moratory','0.00','total','10.00','days_late',0)))
)::text,current_setting('test.financial_payment_id'),'payment retry with the same payload is idempotent');
reset role;
select is((select count(*)::integer from public.credit_payments where customer_id='20000000-0000-0000-0000-000000000031'),1,'payment retry creates no duplicate');
update public.stores set status='inactive' where id='10000000-0000-0000-0000-000000000031';
select throws_ok($$select public.record_credit_payment(
  '00000000-0000-0000-0000-000000000031','10000000-0000-0000-0000-000000000031',
  '20000000-0000-0000-0000-000000000031','50000000-0000-0000-0000-000000000032',
  jsonb_build_object('currency','PEN','paid_at','2026-09-26T12:00:00-05:00','amount','10.00',
    'allocations',jsonb_build_array(jsonb_build_object('obligation_id',current_setting('test.financial_obligation_id'),
      'principal','10.00','compensatory','0.00','moratory','0.00','total','10.00','days_late',0)))
)$$, '42501','Operación no autorizada.','inactive store cannot accept payments');
update public.stores set status='active' where id='10000000-0000-0000-0000-000000000031';
set local role service_role;
select lives_ok($$select public.update_customer_credit_terms('00000000-0000-0000-0000-000000000031','10000000-0000-0000-0000-000000000031','20000000-0000-0000-0000-000000000031','{"credit_limit":"9.99"}'::jsonb)$$,'limit may decrease after full principal payment');
select lives_ok($$select public.set_customer_credit_status('00000000-0000-0000-0000-000000000031','10000000-0000-0000-0000-000000000031','20000000-0000-0000-0000-000000000031','inactive')$$,'customer may deactivate after full payment');
reset role;

select * from finish();
rollback;
