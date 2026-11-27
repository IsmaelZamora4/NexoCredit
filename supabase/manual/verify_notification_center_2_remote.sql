-- Solo lectura. Ejecutar después de aplicar apply_notification_center_2_remote.sql.
with checks as (
  select
    (select relrowsecurity from pg_class where oid = to_regclass('public.user_notifications')) as rls_enabled,
    exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'user_notifications' and column_name = 'entity_label') as entity_label_exists,
    exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'user_notifications' and column_name = 'store_id' and is_nullable = 'YES') as personal_scope_allowed,
    exists (select 1 from pg_constraint where conrelid = to_regclass('public.user_notifications') and conname = 'user_notifications_profile_scope_check') as profile_scope_constraint_exists,
    exists (select 1 from pg_constraint where conrelid = to_regclass('public.user_notifications') and conname = 'user_notifications_event_type_check' and pg_get_constraintdef(oid) like '%profile_avatar_removed%' and pg_get_constraintdef(oid) like '%catalog_item_created%' and pg_get_constraintdef(oid) like '%customer_created%') as expanded_event_types_present,
    (select count(*) = 2 from pg_policies where schemaname = 'public' and tablename = 'user_notifications' and policyname in ('user_notifications_select_recipient', 'user_notifications_update_read_state')) as recipient_policies_present,
    (select count(*) = 7 from pg_trigger where not tgisinternal and (tgrelid, tgname) in (
      ('public.profiles'::regclass, 'profiles_user_notifications'),
      ('auth.users'::regclass, 'auth_users_profile_notifications'),
      ('public.stores'::regclass, 'stores_info_user_notifications'),
      ('public.store_memberships'::regclass, 'store_memberships_recipient_notification'),
      ('public.customer_auth_links'::regclass, 'customer_auth_links_recipient_notification'),
      ('public.customers'::regclass, 'customers_user_notifications'),
      ('public.catalog_items'::regclass, 'catalog_items_user_notifications')
    )) as event_triggers_present,
    (select count(*) = 6 from pg_trigger where not tgisinternal and (tgrelid, tgname) in (
      ('public.stores'::regclass, 'stores_user_notifications'),
      ('public.store_memberships'::regclass, 'store_memberships_user_notifications'),
      ('public.customer_auth_links'::regclass, 'customer_auth_links_user_notifications'),
      ('public.credit_sales'::regclass, 'credit_sales_user_notifications'),
      ('public.credit_payments'::regclass, 'credit_payments_user_notifications'),
      ('public.account_cuts'::regclass, 'account_cuts_user_notifications')
    )) as original_event_triggers_preserved,
    exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'user_notifications' and policyname = 'user_notifications_select_recipient' and coalesce(qual, '') like '%recipient_role = ''profile''%') as profile_select_is_owner_scoped,
    exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'user_notifications' and policyname = 'user_notifications_update_read_state' and coalesce(qual, '') like '%recipient_role = ''profile''%') as profile_read_updates_are_owner_scoped,
    (select count(*) = 6 from pg_proc as proc join pg_namespace as ns on ns.oid = proc.pronamespace where ns.nspname = 'private' and proc.proname in (
      'capture_profile_notification', 'capture_auth_profile_notification', 'capture_store_info_notification',
      'capture_membership_recipient_notification', 'capture_customer_link_recipient_notification',
      'capture_customer_catalog_notification'
    ) and proc.prosecdef and proc.proconfig @> array['search_path=""']) as definer_functions_have_empty_search_path,
    not has_table_privilege('authenticated', 'public.user_notifications', 'INSERT') as authenticated_cannot_insert_notifications,
    has_column_privilege('authenticated', 'public.user_notifications', 'read_at', 'UPDATE') as authenticated_can_update_read_state,
    not has_column_privilege('authenticated', 'public.user_notifications', 'entity_label', 'UPDATE') as authenticated_cannot_change_notification_content
)
select *,
  coalesce(rls_enabled, false) and entity_label_exists and personal_scope_allowed
  and profile_scope_constraint_exists and expanded_event_types_present and recipient_policies_present and event_triggers_present
  and original_event_triggers_preserved and profile_select_is_owner_scoped
  and profile_read_updates_are_owner_scoped and definer_functions_have_empty_search_path
  and authenticated_cannot_insert_notifications and authenticated_can_update_read_state
  and authenticated_cannot_change_notification_content as verification_passed
from checks;
