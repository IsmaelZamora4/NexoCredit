-- Solo lectura. Ejecutar en SQL Editor del proyecto correcto antes de aplicar.
select to_regclass('public.stores') is not null as stores_exists,
       to_regclass('public.customers') is not null as customers_exists,
       to_regclass('public.credit_sales') is not null as credit_sales_exists,
       to_regclass('public.credit_payments') is not null as credit_payments_exists,
       to_regclass('public.account_cuts') is not null as account_cuts_exists,
       to_regclass('public.operation_audit_log') is null as audit_table_absent,
       to_regprocedure('public.update_customer_credit_terms(uuid,uuid,uuid,jsonb)') is not null as customer_terms_rpc_exists;

-- Conteo sin exponer identificadores ni datos personales.
select count(*) as historical_customers_with_incomplete_terms
from public.customers
where max_installments is null or cutoff_day is null or payment_day is null
   or compensatory_rate_period is null or moratory_rate_period is null
   or (compensatory_rate_type = 'nominal' and capitalization_frequency is null)
   or (moratory_rate_type = 'nominal' and moratory_capitalization_frequency is null);

-- RLS y estado del catálogo: solo lectura.
select count(*) filter (where c.relrowsecurity) as rls_enabled_target_tables,
       count(*) as target_tables
from pg_catalog.pg_class c
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname in (
  'stores','store_memberships','customers','catalog_items','credit_sales','credit_payments','account_cuts'
) and c.relkind = 'r';
