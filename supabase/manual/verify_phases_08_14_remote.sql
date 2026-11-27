-- Solo lectura. No devuelve identificadores personales ni datos de Auth.

with expected(table_name) as (
  values ('customers'), ('catalog_items'), ('customer_auth_links'), ('customer_link_claims'),
         ('credit_sales'), ('credit_sale_items'), ('credit_obligations'), ('account_cuts'),
         ('credit_payments'), ('credit_payment_allocations')
)
select expected.table_name, relation.oid is not null as table_exists,
       coalesce(relation.relrowsecurity, false) as rls_enabled,
       coalesce(relation.relforcerowsecurity, false) as force_rls,
       coalesce(pg_catalog.has_table_privilege('anon', relation.oid, 'SELECT'), false) as anon_select,
       coalesce(pg_catalog.has_table_privilege('authenticated', relation.oid, 'SELECT'), false) as authenticated_select,
       coalesce(pg_catalog.has_table_privilege('authenticated', relation.oid, 'INSERT'), false) as authenticated_insert,
       coalesce(pg_catalog.has_table_privilege('authenticated', relation.oid, 'UPDATE'), false) as authenticated_update,
       coalesce(pg_catalog.has_table_privilege('authenticated', relation.oid, 'DELETE'), false) as authenticated_delete
from expected
left join pg_catalog.pg_class as relation on relation.oid = pg_catalog.to_regclass('public.' || expected.table_name)
order by expected.table_name;

select policy.tablename, count(*)::integer as policy_count
from pg_catalog.pg_policies as policy
where policy.schemaname = 'public'
  and policy.tablename = any (array[
    'customers','catalog_items','customer_auth_links','customer_link_claims',
    'credit_sales','credit_sale_items','credit_obligations','account_cuts',
    'credit_payments','credit_payment_allocations'
  ])
group by policy.tablename
order by policy.tablename;

select count(*)::integer as target_table_policy_count
from pg_catalog.pg_policies
where schemaname = 'public'
  and tablename = any (array[
    'customers','catalog_items','customer_auth_links','customer_link_claims',
    'credit_sales','credit_sale_items','credit_obligations','account_cuts',
    'credit_payments','credit_payment_allocations'
  ]);

select count(*)::integer as catalog_storage_policy_count
from pg_catalog.pg_policies
where schemaname = 'storage' and tablename = 'objects'
  and policyname like 'nexocredit_catalog_%';

select namespace.nspname as function_schema, procedure.proname as function_name,
       procedure.prosecdef as security_definer,
       coalesce(procedure.proconfig @> array['search_path=""'], false) as empty_search_path,
       pg_catalog.has_function_privilege('anon', procedure.oid, 'EXECUTE') as anon_execute,
       pg_catalog.has_function_privilege('authenticated', procedure.oid, 'EXECUTE') as authenticated_execute,
       pg_catalog.has_function_privilege('service_role', procedure.oid, 'EXECUTE') as service_role_execute
from pg_catalog.pg_proc as procedure
join pg_catalog.pg_namespace as namespace on namespace.oid = procedure.pronamespace
where (namespace.nspname = 'private' and procedure.proname = 'is_linked_customer')
   or (namespace.nspname = 'public' and procedure.proname = any (array[
     'create_customer_link_token','claim_customer_link','update_customer_credit_terms',
     'set_customer_credit_status','create_credit_sale','record_credit_payment','get_platform_analytics'
   ]))
order by namespace.nspname, procedure.proname;

select namespace.nspname as trigger_schema, relation.relname as table_name,
       trigger.tgname as trigger_name
from pg_catalog.pg_trigger as trigger
join pg_catalog.pg_class as relation on relation.oid = trigger.tgrelid
join pg_catalog.pg_namespace as namespace on namespace.oid = relation.relnamespace
where not trigger.tgisinternal
  and namespace.nspname = 'public'
  and relation.relname = any (array['customers','catalog_items'])
order by relation.relname, trigger.tgname;

select count(*)::integer as target_table_index_count
from pg_catalog.pg_index as index
join pg_catalog.pg_class as relation on relation.oid = index.indrelid
join pg_catalog.pg_namespace as namespace on namespace.oid = relation.relnamespace
where namespace.nspname = 'public'
  and relation.relname = any (array[
    'customers','catalog_items','customer_auth_links','customer_link_claims',
    'credit_sales','credit_sale_items','credit_obligations','account_cuts',
    'credit_payments','credit_payment_allocations'
  ]);

select target.table_name, count(constraint_row.oid)::integer as constraint_count
from (values
  ('customers'), ('catalog_items'), ('customer_auth_links'), ('customer_link_claims'),
  ('credit_sales'), ('credit_sale_items'), ('credit_obligations'), ('account_cuts'),
  ('credit_payments'), ('credit_payment_allocations')
) as target(table_name)
left join pg_catalog.pg_constraint as constraint_row
  on constraint_row.conrelid = pg_catalog.to_regclass('public.' || target.table_name)
group by target.table_name
order by target.table_name;

select target.table_name, rows.count as row_count
from (values
  ('customers'), ('catalog_items'), ('customer_auth_links'), ('customer_link_claims'),
  ('credit_sales'), ('credit_sale_items'), ('credit_obligations'), ('account_cuts'),
  ('credit_payments'), ('credit_payment_allocations')
) as target(table_name)
cross join lateral (
  select case target.table_name
    when 'customers' then (select count(*) from public.customers)
    when 'catalog_items' then (select count(*) from public.catalog_items)
    when 'customer_auth_links' then (select count(*) from public.customer_auth_links)
    when 'customer_link_claims' then (select count(*) from public.customer_link_claims)
    when 'credit_sales' then (select count(*) from public.credit_sales)
    when 'credit_sale_items' then (select count(*) from public.credit_sale_items)
    when 'credit_obligations' then (select count(*) from public.credit_obligations)
    when 'account_cuts' then (select count(*) from public.account_cuts)
    when 'credit_payments' then (select count(*) from public.credit_payments)
    when 'credit_payment_allocations' then (select count(*) from public.credit_payment_allocations)
  end::bigint as count
) as rows;

select exists (
  select 1 from storage.buckets where id = 'nexocredit-catalog' and public = false
    and file_size_limit = 5242880
    and allowed_mime_types = array['image/jpeg','image/png','image/webp']
) as catalog_bucket_configuration_valid;

select pg_catalog.to_regprocedure('public.get_platform_analytics()') is not null as platform_analytics_rpc_exists,
       pg_catalog.has_function_privilege('anon', 'public.get_platform_analytics()', 'EXECUTE') as anon_can_execute_platform_analytics,
       pg_catalog.has_function_privilege('authenticated', 'public.get_platform_analytics()', 'EXECUTE') as authenticated_can_invoke_guarded_platform_analytics;
