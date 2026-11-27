-- Solo lectura. No devuelve UUID, correo, metadata ni filas personales.
with expected(table_name) as (
  values ('credit_sales'), ('credit_sale_items'), ('credit_obligations'),
         ('account_cuts'), ('credit_payments'), ('credit_payment_allocations')
)
select expected.table_name,
       coalesce(class.relrowsecurity, false) as rls_enabled,
       coalesce(has_table_privilege('anon', class.oid, 'SELECT'), false) as anon_select,
       coalesce(has_table_privilege('authenticated', class.oid, 'SELECT'), false) as authenticated_select,
       coalesce(has_table_privilege('authenticated', class.oid, 'INSERT'), false) as authenticated_insert,
       coalesce(has_table_privilege('authenticated', class.oid, 'UPDATE'), false) as authenticated_update,
       coalesce(has_table_privilege('authenticated', class.oid, 'DELETE'), false) as authenticated_delete
from expected
left join pg_catalog.pg_class as class on class.oid = pg_catalog.to_regclass('public.' || expected.table_name)
order by expected.table_name;

select count(*) = 1 as moratory_capitalization_column_exists
from information_schema.columns
where table_schema = 'public' and table_name = 'customers'
  and column_name = 'moratory_capitalization_frequency';

select coalesce(has_table_privilege('authenticated', 'public.customers', 'UPDATE'), false) as authenticated_customer_update,
       count(*) filter (where column_name in ('credit_used', 'moratory_capitalization_frequency')) = 2 as customer_financial_columns_exist
from information_schema.columns
where table_schema = 'public' and table_name = 'customers';

select count(*) as financial_policy_count
from pg_catalog.pg_policies
where schemaname = 'public'
  and tablename in ('credit_sales', 'credit_sale_items', 'credit_obligations', 'account_cuts', 'credit_payments', 'credit_payment_allocations');

select procedure.proname as function_name,
       procedure.prosecdef as security_definer,
       coalesce(procedure.proconfig @> array['search_path=""'], false) as empty_search_path,
       has_function_privilege('anon', procedure.oid, 'EXECUTE') as anon_execute,
       has_function_privilege('authenticated', procedure.oid, 'EXECUTE') as authenticated_execute,
       has_function_privilege('service_role', procedure.oid, 'EXECUTE') as service_role_execute
from pg_catalog.pg_proc as procedure
join pg_catalog.pg_namespace as namespace on namespace.oid = procedure.pronamespace
where namespace.nspname = 'public'
  and procedure.proname in ('create_credit_sale', 'record_credit_payment', 'update_customer_credit_terms', 'set_customer_credit_status')
order by procedure.proname;

select 'credit_sales' as table_name, count(*) as row_count from public.credit_sales
union all select 'credit_sale_items', count(*) from public.credit_sale_items
union all select 'credit_obligations', count(*) from public.credit_obligations
union all select 'account_cuts', count(*) from public.account_cuts
union all select 'credit_payments', count(*) from public.credit_payments
union all select 'credit_payment_allocations', count(*) from public.credit_payment_allocations
order by table_name;
