-- Solo lectura. No devuelve destinatarios, UUID, correos ni contenido personal.
select
  to_regclass('public.user_notifications') is not null as notification_table_exists,
  coalesce((select relrowsecurity from pg_catalog.pg_class where oid = to_regclass('public.user_notifications')), false) as rls_enabled,
  (select count(*) = 2 from pg_catalog.pg_policies where schemaname = 'public' and tablename = 'user_notifications') as two_notification_policies,
  (select count(*) = 6 from pg_catalog.pg_trigger as trg
    join pg_catalog.pg_class relation on relation.oid = trg.tgrelid
    join pg_catalog.pg_namespace namespace on namespace.oid = relation.relnamespace
    where namespace.nspname = 'public' and not trg.tgisinternal
      and trg.tgname in (
        'stores_user_notifications', 'store_memberships_user_notifications',
        'customer_auth_links_user_notifications', 'credit_sales_user_notifications',
        'credit_payments_user_notifications', 'account_cuts_user_notifications'
      )) as six_event_triggers,
  (select count(*) = 3 from pg_catalog.pg_index as idx
    join pg_catalog.pg_class relation on relation.oid = idx.indrelid
    join pg_catalog.pg_namespace namespace on namespace.oid = relation.relnamespace
    join pg_catalog.pg_class index_relation on index_relation.oid = idx.indexrelid
    where namespace.nspname = 'public' and relation.relname = 'user_notifications'
      and index_relation.relname in (
        'user_notifications_recipient_recent_idx', 'user_notifications_unread_idx',
        'user_notifications_store_customer_idx'
      )) as three_lookup_indexes,
  has_table_privilege('authenticated', 'public.user_notifications', 'SELECT') as authenticated_can_read,
  not has_table_privilege('authenticated', 'public.user_notifications', 'INSERT') as authenticated_cannot_insert,
  has_column_privilege('authenticated', 'public.user_notifications', 'read_at', 'UPDATE') as authenticated_can_mark_read,
  not has_column_privilege('authenticated', 'public.user_notifications', 'recipient_id', 'UPDATE') as recipient_cannot_be_changed,
  not has_table_privilege('anon', 'public.user_notifications', 'SELECT') as anon_cannot_read,
  has_function_privilege('authenticated', 'public.refresh_my_due_notifications()', 'EXECUTE') as authenticated_can_refresh_own_reminders,
  not has_function_privilege('anon', 'public.refresh_my_due_notifications()', 'EXECUTE') as anon_cannot_refresh_reminders,
  (select count(*) = 3 from pg_catalog.pg_proc as proc
    join pg_catalog.pg_namespace namespace on namespace.oid = proc.pronamespace
    where proc.prosecdef and proc.proconfig @> array['search_path=""']
      and ((namespace.nspname = 'private' and proc.proname in ('enqueue_user_notification', 'capture_user_notification'))
        or (namespace.nspname = 'public' and proc.proname = 'refresh_my_due_notifications'))) as three_definer_functions_have_empty_search_path;
