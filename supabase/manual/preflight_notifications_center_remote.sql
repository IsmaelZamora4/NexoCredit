-- Solo lectura. No devuelve UUID, correos, PII ni cambia historial.
select
  to_regclass('public.profiles') is not null as profiles_exist,
  to_regclass('public.stores') is not null as stores_exist,
  to_regclass('public.platform_roles') is not null as platform_roles_exist,
  to_regclass('public.store_memberships') is not null as memberships_exist,
  to_regclass('public.customers') is not null as customers_exist,
  to_regclass('public.customer_auth_links') is not null as customer_links_exist,
  to_regclass('public.credit_sales') is not null as sales_exist,
  to_regclass('public.credit_obligations') is not null as obligations_exist,
  to_regclass('public.credit_payments') is not null as payments_exist,
  to_regclass('public.account_cuts') is not null as account_cuts_exist,
  to_regprocedure('private.is_super_admin()') is not null as super_admin_helper_exists,
  to_regprocedure('private.has_store_role(uuid,text)') is not null as store_role_helper_exists,
  to_regprocedure('private.is_linked_customer(uuid)') is not null as customer_link_helper_exists,
  to_regclass('public.user_notifications') is null as notifications_table_not_yet_created,
  to_regprocedure('public.refresh_my_due_notifications()') is null as notification_rpc_not_yet_created,
  to_regclass('supabase_migrations.schema_migrations') is not null as migration_history_available;
