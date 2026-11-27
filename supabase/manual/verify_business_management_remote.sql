-- Solo lectura. No devuelve UUID, correo ni datos personales.
with target_tables as (
  select c.oid, c.relname, c.relrowsecurity
  from pg_catalog.pg_class c
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relname = any (array['customers', 'catalog_items', 'customer_auth_links', 'customer_link_claims'])
    and c.relkind = 'r'
)
select
  (select count(*) from target_tables) as table_count,
  (select count(*) = 4 from target_tables) as four_tables_present,
  (select count(*) filter (where relrowsecurity) from target_tables) as tables_with_rls,
  (select count(*) = 4 and bool_and(relrowsecurity) from target_tables) as rls_enabled_on_all,
  (select count(*) from pg_catalog.pg_constraint c join target_tables t on t.oid = c.conrelid) as constraint_count,
  (select count(*) from pg_catalog.pg_indexes i where i.schemaname = 'public' and i.tablename = any (array['customers','catalog_items','customer_auth_links','customer_link_claims'])) as index_count,
  (select count(*) from pg_catalog.pg_policies p where p.schemaname = 'public' and p.tablename = any (array['customers','catalog_items','customer_auth_links','customer_link_claims'])) as table_policy_count,
  (select count(*) from pg_catalog.pg_trigger tr join target_tables t on t.oid = tr.tgrelid where not tr.tgisinternal) as trigger_count,
  (select count(*) from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace where (n.nspname = 'public' and p.proname = any(array['create_customer_link_token','claim_customer_link'])) or (n.nspname = 'private' and p.proname = 'is_linked_customer')) as business_function_count,
  (select count(*) from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = any(array['create_customer_link_token','claim_customer_link']) and p.prosecdef) as security_definer_rpc_count,
  (select count(*) = 1 from pg_catalog.pg_extension e join pg_catalog.pg_namespace n on n.oid = e.extnamespace where e.extname = 'pgcrypto' and n.nspname = 'extensions') as pgcrypto_in_extensions,
  (select count(*) from pg_catalog.pg_policies p where p.schemaname = 'storage' and p.tablename = 'objects' and p.policyname like 'nexocredit_catalog_%') as storage_policy_count,
  (select count(*) = 1 from storage.buckets b where b.id = 'nexocredit-catalog' and not b.public and b.file_size_limit = 5242880 and b.allowed_mime_types = array['image/jpeg','image/png','image/webp']) as private_bucket_configured,
  has_table_privilege('authenticated', 'public.customers', 'select') as authenticated_can_read_customers,
  has_table_privilege('authenticated', 'public.customers', 'insert') as authenticated_can_insert_customers,
  has_table_privilege('authenticated', 'public.customers', 'update') as authenticated_can_update_customers,
  has_table_privilege('authenticated', 'public.catalog_items', 'insert') as authenticated_can_insert_catalog,
  has_table_privilege('authenticated', 'public.catalog_items', 'update') as authenticated_can_update_catalog,
  has_table_privilege('authenticated', 'public.customer_auth_links', 'select') as authenticated_can_read_links,
  not has_table_privilege('authenticated', 'public.customer_link_claims', 'select,insert,update,delete') as claims_table_not_directly_accessible,
  has_function_privilege('authenticated', 'public.create_customer_link_token(uuid)', 'execute') as authenticated_can_issue_link_code,
  has_function_privilege('authenticated', 'public.claim_customer_link(text)', 'execute') as authenticated_can_redeem_link_code,
  not has_function_privilege('anon', 'public.create_customer_link_token(uuid)', 'execute') as anon_cannot_issue_link_code,
  not has_function_privilege('anon', 'public.claim_customer_link(text)', 'execute') as anon_cannot_redeem_link_code
;

-- Todas deben conservar SECURITY DEFINER, search_path explícito y ejecución no pública.
select n.nspname as function_schema,
       p.proname as function_name,
       p.prosecdef as security_definer,
       coalesce(array_to_string(p.proconfig, ','), '') like '%search_path=%' as search_path_configured,
       has_function_privilege('authenticated', p.oid, 'execute') as authenticated_execute,
       has_function_privilege('anon', p.oid, 'execute') as anon_execute
from pg_catalog.pg_proc p
join pg_catalog.pg_namespace n on n.oid = p.pronamespace
where (n.nspname = 'public' and p.proname = any(array['create_customer_link_token','claim_customer_link']))
   or (n.nspname = 'private' and p.proname = 'is_linked_customer')
order by n.nspname, p.proname;

-- Conteos agregados; sin identificadores ni datos personales.
select (select count(*) from public.customers) as customers,
       (select count(*) from public.catalog_items) as catalog_items,
       (select count(*) from public.customer_auth_links) as customer_links,
       (select count(*) from public.customer_link_claims) as link_claims;
