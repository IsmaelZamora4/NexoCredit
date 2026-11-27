-- Solo lectura. Ejecutar antes de apply_notification_center_2_remote.sql.
select
  to_regclass('public.user_notifications') is not null as notification_table_exists,
  coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.user_notifications')), false) as rls_enabled,
  exists (select 1 from pg_constraint where conrelid = to_regclass('public.user_notifications') and conname = 'user_notifications_event_type_check') as base_event_constraint_exists,
  exists (select 1 from pg_constraint where conrelid = to_regclass('public.user_notifications') and conname = 'user_notifications_recipient_role_check') as base_role_constraint_exists,
  not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'user_notifications' and column_name = 'entity_label') as entity_label_not_yet_added,
  not exists (select 1 from pg_constraint where conrelid = to_regclass('public.user_notifications') and conname = 'user_notifications_profile_scope_check') as profile_constraint_not_yet_added,
  (select count(*) = 0 from pg_trigger where not tgisinternal and (tgrelid, tgname) in (
    ('public.profiles'::regclass, 'profiles_user_notifications'),
    ('auth.users'::regclass, 'auth_users_profile_notifications'),
    ('public.stores'::regclass, 'stores_info_user_notifications'),
    ('public.store_memberships'::regclass, 'store_memberships_recipient_notification'),
    ('public.customer_auth_links'::regclass, 'customer_auth_links_recipient_notification'),
    ('public.customers'::regclass, 'customers_user_notifications'),
    ('public.catalog_items'::regclass, 'catalog_items_user_notifications')
  )) as new_triggers_not_yet_added,
  (select count(*) = 6 from pg_trigger where not tgisinternal and (tgrelid, tgname) in (
    ('public.stores'::regclass, 'stores_user_notifications'),
    ('public.store_memberships'::regclass, 'store_memberships_user_notifications'),
    ('public.customer_auth_links'::regclass, 'customer_auth_links_user_notifications'),
    ('public.credit_sales'::regclass, 'credit_sales_user_notifications'),
    ('public.credit_payments'::regclass, 'credit_payments_user_notifications'),
    ('public.account_cuts'::regclass, 'account_cuts_user_notifications')
  )) as original_triggers_preserved,
  exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'user_notifications' and policyname = 'user_notifications_select_recipient') as select_policy_exists,
  exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'user_notifications' and policyname = 'user_notifications_update_read_state') as update_policy_exists,
  coalesce((select attnotnull from pg_attribute where attrelid = to_regclass('public.user_notifications') and attname = 'store_id' and not attisdropped), false) as store_scope_still_required,
  (
    to_regclass('public.user_notifications') is not null
    and coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.user_notifications')), false)
    and exists (select 1 from pg_constraint where conrelid = to_regclass('public.user_notifications') and conname = 'user_notifications_event_type_check')
    and exists (select 1 from pg_constraint where conrelid = to_regclass('public.user_notifications') and conname = 'user_notifications_recipient_role_check')
    and not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'user_notifications' and column_name = 'entity_label')
    and not exists (select 1 from pg_constraint where conrelid = to_regclass('public.user_notifications') and conname = 'user_notifications_profile_scope_check')
    and (select count(*) = 0 from pg_trigger where not tgisinternal and (tgrelid, tgname) in (
      ('public.profiles'::regclass, 'profiles_user_notifications'), ('auth.users'::regclass, 'auth_users_profile_notifications'),
      ('public.stores'::regclass, 'stores_info_user_notifications'), ('public.store_memberships'::regclass, 'store_memberships_recipient_notification'),
      ('public.customer_auth_links'::regclass, 'customer_auth_links_recipient_notification'),
      ('public.customers'::regclass, 'customers_user_notifications'), ('public.catalog_items'::regclass, 'catalog_items_user_notifications')
    ))
    and (select count(*) = 6 from pg_trigger where not tgisinternal and (tgrelid, tgname) in (
      ('public.stores'::regclass, 'stores_user_notifications'), ('public.store_memberships'::regclass, 'store_memberships_user_notifications'),
      ('public.customer_auth_links'::regclass, 'customer_auth_links_user_notifications'), ('public.credit_sales'::regclass, 'credit_sales_user_notifications'),
      ('public.credit_payments'::regclass, 'credit_payments_user_notifications'), ('public.account_cuts'::regclass, 'account_cuts_user_notifications')
    ))
    and exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'user_notifications' and policyname = 'user_notifications_select_recipient')
    and exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'user_notifications' and policyname = 'user_notifications_update_read_state')
    and coalesce((select attnotnull from pg_attribute where attrelid = to_regclass('public.user_notifications') and attname = 'store_id' and not attisdropped), false)
  ) as preflight_passed;
