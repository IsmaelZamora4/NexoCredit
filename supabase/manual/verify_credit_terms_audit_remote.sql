-- Solo lectura. No muestra UUID, correos ni snapshots.
select to_regclass('public.operation_audit_log') is not null as audit_table_exists,
       to_regprocedure('private.assert_complete_customer_credit_terms()') is not null as customer_terms_guard_exists,
       to_regprocedure('private.assert_credit_sale_terms_snapshot()') is not null as sale_terms_guard_exists,
       to_regprocedure('private.capture_operation_audit()') is not null as audit_trigger_function_exists;

select count(*) as customer_terms_insert_update_triggers
from pg_catalog.pg_trigger t
join pg_catalog.pg_class c on c.oid = t.tgrelid
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname = 'customers' and not t.tgisinternal
  and t.tgname in ('customers_require_complete_terms_insert','customers_require_complete_terms_update');

select count(*) as audit_triggers
from pg_catalog.pg_trigger t
join pg_catalog.pg_class c on c.oid = t.tgrelid
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and not t.tgisinternal and t.tgname in (
  'stores_audit','store_memberships_audit','customers_audit','catalog_items_audit',
  'credit_sales_audit','credit_payments_audit','account_cuts_audit'
);

select c.relrowsecurity as rls_enabled,
       has_table_privilege('anon', 'public.operation_audit_log', 'SELECT') as anon_can_read,
       has_table_privilege('authenticated', 'public.operation_audit_log', 'SELECT') as authenticated_can_read,
       has_table_privilege('authenticated', 'public.operation_audit_log', 'INSERT') as authenticated_can_insert,
       has_table_privilege('authenticated', 'public.operation_audit_log', 'UPDATE') as authenticated_can_update,
       has_table_privilege('authenticated', 'public.operation_audit_log', 'DELETE') as authenticated_can_delete
from pg_catalog.pg_class c where c.oid = 'public.operation_audit_log'::regclass;

select has_function_privilege('anon', 'public.update_customer_credit_terms(uuid,uuid,uuid,jsonb)', 'EXECUTE') as anon_update_terms,
       has_function_privilege('authenticated', 'public.update_customer_credit_terms(uuid,uuid,uuid,jsonb)', 'EXECUTE') as authenticated_update_terms,
       has_function_privilege('service_role', 'public.update_customer_credit_terms(uuid,uuid,uuid,jsonb)', 'EXECUTE') as service_role_update_terms,
       has_function_privilege('anon', 'public.set_customer_credit_status(uuid,uuid,uuid,text)', 'EXECUTE') as anon_set_status,
       has_function_privilege('authenticated', 'public.set_customer_credit_status(uuid,uuid,uuid,text)', 'EXECUTE') as authenticated_set_status,
       has_function_privilege('service_role', 'public.set_customer_credit_status(uuid,uuid,uuid,text)', 'EXECUTE') as service_role_set_status;

select count(*) as audit_events_recorded,
       count(*) filter (where occurred_at >= now() - interval '1 day') as audit_events_last_day
from public.operation_audit_log;

select count(*) as historical_customers_still_missing_terms
from public.customers
where max_installments is null or cutoff_day is null or payment_day is null
   or compensatory_rate_period is null or moratory_rate_period is null
   or (compensatory_rate_type = 'nominal' and capitalization_frequency is null)
   or (moratory_rate_type = 'nominal' and moratory_capitalization_frequency is null);
