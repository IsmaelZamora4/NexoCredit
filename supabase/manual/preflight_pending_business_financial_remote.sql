-- Solo lectura. Detenerse si algún objeto objetivo ya existe o hay Super Admin activo.
with expected(object_name, object_kind, object_exists) as (
  select name, 'table', pg_catalog.to_regclass('public.' || name) is not null
  from (values
    ('customers'), ('catalog_items'), ('customer_auth_links'), ('customer_link_claims'),
    ('credit_sales'), ('credit_sale_items'), ('credit_obligations'), ('account_cuts'),
    ('credit_payments'), ('credit_payment_allocations')
  ) as tables(name)
  union all
  select 'get_platform_analytics()', 'function',
    pg_catalog.to_regprocedure('public.get_platform_analytics()') is not null
)
select object_name, object_kind, object_exists
from expected
order by object_kind, object_name;

select count(*) filter (where status = 'active') as active_super_admin_count,
       count(*) as total_super_admin_role_rows
from public.platform_roles
where role = 'super_admin';

select exists (select 1 from pg_catalog.pg_extension where extname = 'pgcrypto') as pgcrypto_available,
       exists (select 1 from pg_catalog.pg_class where oid = 'storage.buckets'::regclass) as storage_metadata_available;
