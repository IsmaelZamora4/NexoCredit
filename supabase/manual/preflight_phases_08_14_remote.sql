-- Solo lectura. Ejecutar antes del archivo consolidado.
-- Confirmar primero en Dashboard el proyecto your Supabase project / PROJECT_REF.

with expected(name, kind) as (
  values
    ('customers','table'), ('catalog_items','table'), ('customer_auth_links','table'), ('customer_link_claims','table'),
    ('credit_sales','table'), ('credit_sale_items','table'), ('credit_obligations','table'),
    ('account_cuts','table'), ('credit_payments','table'), ('credit_payment_allocations','table'),
    ('get_platform_analytics()','function')
)
select name, kind,
  case when kind = 'table' then pg_catalog.to_regclass('public.' || name) is not null
       else pg_catalog.to_regprocedure('public.' || name) is not null end as already_exists
from expected
order by kind, name;

select target.name, pg_catalog.to_regclass('public.' || target.name) is not null as foundation_object_exists
from (values ('profiles'), ('stores'), ('platform_roles'), ('store_memberships')) as target(name)
order by target.name;

select namespace.nspname as extension_schema, extension.extversion as pgcrypto_version
from pg_catalog.pg_extension as extension
join pg_catalog.pg_namespace as namespace on namespace.oid = extension.extnamespace
where extension.extname = 'pgcrypto';

select exists (select 1 from pg_catalog.pg_class where oid = 'storage.buckets'::regclass) as storage_metadata_available,
       exists (select 1 from storage.buckets where id = 'nexocredit-catalog') as catalog_bucket_already_exists,
       (select count(*)::integer from pg_catalog.pg_policies where schemaname = 'storage'
          and tablename = 'objects' and policyname like 'nexocredit_catalog_%') as catalog_policy_name_conflicts;

select count(*)::bigint as active_super_admin_count
from public.platform_roles
where role = 'super_admin' and status = 'active';

select target.schema_name, target.function_name,
       exists (
         select 1 from pg_catalog.pg_proc as procedure
         join pg_catalog.pg_namespace as namespace on namespace.oid = procedure.pronamespace
         where namespace.nspname = target.schema_name and procedure.proname = target.function_name
       ) as function_name_conflict
from (values
  ('private','is_linked_customer'), ('public','create_customer_link_token'), ('public','claim_customer_link'),
  ('public','update_customer_credit_terms'), ('public','set_customer_credit_status'),
  ('public','create_credit_sale'), ('public','record_credit_payment')
) as target(schema_name, function_name)
order by target.schema_name, target.function_name;
