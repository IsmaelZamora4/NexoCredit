-- Solo lectura. Resultados limitados a metadatos y conteos agregados; sin PII ni UUID.
with expected(table_name) as (
  values ('customers'), ('catalog_items'), ('customer_auth_links'), ('customer_link_claims'),
         ('credit_sales'), ('credit_sale_items'), ('credit_obligations'), ('account_cuts'),
         ('credit_payments'), ('credit_payment_allocations')
)
select expected.table_name,
       class.oid is not null as table_exists,
       coalesce(class.relrowsecurity, false) as rls_enabled,
       coalesce(has_table_privilege('anon', class.oid, 'SELECT'), false) as anon_select,
       coalesce(has_table_privilege('authenticated', class.oid, 'SELECT'), false) as authenticated_select,
       coalesce(has_table_privilege('authenticated', class.oid, 'INSERT'), false) as authenticated_insert,
       coalesce(has_table_privilege('authenticated', class.oid, 'UPDATE'), false) as authenticated_update,
       coalesce(has_table_privilege('authenticated', class.oid, 'DELETE'), false) as authenticated_delete
from expected
left join pg_catalog.pg_class as class on class.oid = pg_catalog.to_regclass('public.' || expected.table_name)
order by expected.table_name;

select tablename, count(*)::integer as policy_count
from pg_catalog.pg_policies
where schemaname = 'public'
  and tablename in ('customers','catalog_items','customer_auth_links','customer_link_claims',
    'credit_sales','credit_sale_items','credit_obligations','account_cuts','credit_payments','credit_payment_allocations')
group by tablename
order by tablename;

select procedure.proname as function_name,
       procedure.prosecdef as security_definer,
       coalesce(procedure.proconfig @> array['search_path=""'], false) as empty_search_path,
       has_function_privilege('anon', procedure.oid, 'EXECUTE') as anon_execute,
       has_function_privilege('authenticated', procedure.oid, 'EXECUTE') as authenticated_execute,
       has_function_privilege('service_role', procedure.oid, 'EXECUTE') as service_role_execute
from pg_catalog.pg_proc as procedure
join pg_catalog.pg_namespace as namespace on namespace.oid = procedure.pronamespace
where namespace.nspname = 'public'
  and procedure.proname in ('create_credit_sale','record_credit_payment','update_customer_credit_terms',
    'set_customer_credit_status','get_platform_analytics')
order by procedure.proname;

select 'customers' as table_name, count(*) as row_count from public.customers
union all select 'catalog_items', count(*) from public.catalog_items
union all select 'credit_sales', count(*) from public.credit_sales
union all select 'credit_sale_items', count(*) from public.credit_sale_items
union all select 'credit_obligations', count(*) from public.credit_obligations
union all select 'account_cuts', count(*) from public.account_cuts
union all select 'credit_payments', count(*) from public.credit_payments
union all select 'credit_payment_allocations', count(*) from public.credit_payment_allocations
order by table_name;

select exists (select 1 from storage.buckets where id = 'nexocredit-catalog' and public = false) as private_catalog_bucket_exists,
       (select count(*)::integer from pg_catalog.pg_policies where schemaname = 'storage' and tablename = 'objects'
         and policyname like 'nexocredit_catalog_%') as catalog_storage_policy_count;
