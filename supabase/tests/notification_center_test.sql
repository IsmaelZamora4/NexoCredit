begin;
-- SOLO PostgreSQL local aislado. Requiere migraciones hasta 20261126010000.
create extension if not exists pgtap with schema extensions;
select plan(33);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000101', 'notification-super-a@test.invalid'),
  ('00000000-0000-0000-0000-000000000102', 'notification-super-b@test.invalid'),
  ('00000000-0000-0000-0000-000000000103', 'notification-admin-a@test.invalid'),
  ('00000000-0000-0000-0000-000000000104', 'notification-admin-a2@test.invalid'),
  ('00000000-0000-0000-0000-000000000105', 'notification-customer-a@test.invalid'),
  ('00000000-0000-0000-0000-000000000106', 'notification-admin-b@test.invalid'),
  ('00000000-0000-0000-0000-000000000107', 'notification-customer-b@test.invalid');

insert into public.platform_roles(user_id, role, status) values
  ('00000000-0000-0000-0000-000000000101', 'super_admin', 'active'),
  ('00000000-0000-0000-0000-000000000102', 'super_admin', 'active');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000101', true);
insert into public.stores(id, name, slug) values
  ('10000000-0000-0000-0000-000000000101', 'Comercio A', 'notification-a'),
  ('10000000-0000-0000-0000-000000000102', 'Comercio B', 'notification-b');
insert into public.store_memberships(store_id, user_id, role, status) values
  ('10000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-000000000103', 'store_admin', 'active'),
  ('10000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-000000000104', 'store_admin', 'active'),
  ('10000000-0000-0000-0000-000000000102', '00000000-0000-0000-0000-000000000106', 'store_admin', 'active');

insert into public.customers (
  id, store_id, given_names, family_names, identity_document_type, identity_document_number,
  credit_currency, credit_limit, compensatory_rate_type, compensatory_rate, compensatory_rate_period,
  moratory_rate_type, moratory_rate, moratory_rate_period, max_installments, cutoff_day, payment_day
) values
  ('20000000-0000-0000-0000-000000000101', '10000000-0000-0000-0000-000000000101', 'Cliente', 'A', 'TEST', 'N-101', 'PEN', 1000, 'effective', 0, 'annual', 'effective', 0, 'annual', 12, 20, 26),
  ('20000000-0000-0000-0000-000000000102', '10000000-0000-0000-0000-000000000102', 'Cliente', 'B', 'TEST', 'N-102', 'PEN', 1000, 'effective', 0, 'annual', 'effective', 0, 'annual', 12, 20, 26);
insert into public.customer_auth_links(store_id, customer_id, auth_user_id) values
  ('10000000-0000-0000-0000-000000000101', '20000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-000000000105'),
  ('10000000-0000-0000-0000-000000000102', '20000000-0000-0000-0000-000000000102', '00000000-0000-0000-0000-000000000107');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000103', true);
insert into public.credit_sales (
  id, store_id, customer_id, created_by, idempotency_key, request_hash, mode, currency, purchase_at,
  cash_total, credit_principal, credit_basis, terms_snapshot, calculation_snapshot
) values (
  '40000000-0000-0000-0000-000000000101', '10000000-0000-0000-0000-000000000101',
  '20000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-000000000103',
  '50000000-0000-0000-0000-000000000101', repeat('a', 64), 'month_end', 'PEN', now(),
  50, 50, 50, '{}'::jsonb, '{}'::jsonb
);
insert into public.credit_obligations (
  id, store_id, sale_id, customer_id, sequence, due_date, principal_balance, compensatory_balance,
  initial_principal, initial_compensatory, calculation_snapshot
) values (
  '60000000-0000-0000-0000-000000000101', '10000000-0000-0000-0000-000000000101',
  '40000000-0000-0000-0000-000000000101', '20000000-0000-0000-0000-000000000101', 1,
  (now() at time zone 'America/Lima')::date + 2, 50, 0, 50, 0, '{}'::jsonb
);
insert into public.credit_payments (
  id, store_id, customer_id, received_by, idempotency_key, request_hash, paid_at, currency, amount, receipt_snapshot
) values (
  '70000000-0000-0000-0000-000000000101', '10000000-0000-0000-0000-000000000101',
  '20000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-000000000103',
  '80000000-0000-0000-0000-000000000101', repeat('b', 64), now(), 'PEN', 50, '{}'::jsonb
);
insert into public.account_cuts (
  id, store_id, customer_id, cutoff_date, due_date, currency, total_principal, total_compensatory,
  total_moratory, statement_snapshot, generated_by
) values (
  '90000000-0000-0000-0000-000000000101', '10000000-0000-0000-0000-000000000101',
  '20000000-0000-0000-0000-000000000101', current_date, current_date + 1, 'PEN', 50, 0, 0, '{}'::jsonb,
  '00000000-0000-0000-0000-000000000103'
);

select ok((select relrowsecurity from pg_class where oid = 'public.user_notifications'::regclass), 'RLS is enabled');
select ok(has_table_privilege('authenticated', 'public.user_notifications', 'SELECT'), 'authenticated can read policy-filtered notifications');
select ok(not has_table_privilege('authenticated', 'public.user_notifications', 'INSERT'), 'authenticated cannot forge notifications');
select ok(not has_table_privilege('anon', 'public.user_notifications', 'SELECT'), 'anonymous cannot read notifications');
select ok(has_column_privilege('authenticated', 'public.user_notifications', 'read_at', 'UPDATE'), 'authenticated can update only read state');
select ok(not has_column_privilege('authenticated', 'public.user_notifications', 'recipient_id', 'UPDATE'), 'recipient cannot be reassigned');
select ok(has_function_privilege('authenticated', 'public.refresh_my_due_notifications()', 'EXECUTE'), 'authenticated can refresh own due reminders');
select ok(not has_function_privilege('anon', 'public.refresh_my_due_notifications()', 'EXECUTE'), 'anonymous cannot refresh reminders');
select ok((select prosecdef and proconfig @> array['search_path=""'] from pg_proc where oid = 'public.refresh_my_due_notifications()'::regprocedure), 'refresh RPC is SECURITY DEFINER with empty search_path');
select ok((select count(*) = 1 from pg_constraint where conrelid = 'public.user_notifications'::regclass and conname = 'user_notifications_recipient_key'), 'event deduplication key is unique per recipient');

select is((select count(*)::integer from public.user_notifications where recipient_id = '00000000-0000-0000-0000-000000000102' and event_type = 'store_created'), 2, 'other super administrator receives new-store events');
select is((select count(*)::integer from public.user_notifications where recipient_id = '00000000-0000-0000-0000-000000000101' and event_type = 'store_created'), 0, 'store creator receives no self-notification');
select is((select count(*)::integer from public.user_notifications where recipient_id = '00000000-0000-0000-0000-000000000102' and event_type = 'membership_changed'), 3, 'other super administrator receives store administrator membership events');
update public.stores set status = 'inactive' where id = '10000000-0000-0000-0000-000000000102';
select is((select count(*)::integer from public.user_notifications where recipient_id = '00000000-0000-0000-0000-000000000102' and event_type = 'store_status_changed'), 1, 'other super administrator receives store status changes');
select is((select count(*)::integer from public.user_notifications where recipient_id = '00000000-0000-0000-0000-000000000104' and event_type = 'credit_sale'), 1, 'other store administrator receives sale event');
select is((select count(*)::integer from public.user_notifications where recipient_id = '00000000-0000-0000-0000-000000000104' and event_type = 'customer_linked'), 1, 'store administrator receives customer-link event');
select is((select count(*)::integer from public.user_notifications where recipient_id = '00000000-0000-0000-0000-000000000104' and event_type = 'payment'), 1, 'other store administrator receives payment event');
select is((select count(*)::integer from public.user_notifications where recipient_id = '00000000-0000-0000-0000-000000000104' and event_type = 'account_cut'), 1, 'other store administrator receives statement event');
select is((select count(*)::integer from public.user_notifications where recipient_id = '00000000-0000-0000-0000-000000000103' and event_type = 'credit_sale'), 0, 'sale actor does not receive a duplicate self-notification');
select is((select count(*)::integer from public.user_notifications where recipient_id = '00000000-0000-0000-0000-000000000105' and event_type = 'credit_sale'), 1, 'linked customer receives own sale event');
select is((select count(*)::integer from public.user_notifications where recipient_id = '00000000-0000-0000-0000-000000000105' and event_type = 'payment'), 1, 'linked customer receives own payment event');
select is((select count(*)::integer from public.user_notifications where recipient_id = '00000000-0000-0000-0000-000000000105' and event_type = 'account_cut'), 1, 'linked customer receives own statement event');
select is((select count(*)::integer from public.user_notifications where recipient_id = '00000000-0000-0000-0000-000000000106' and event_type = 'credit_sale'), 0, 'different establishment receives no sale event');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000105', true);
select is((select count(*)::integer from public.user_notifications where event_type = 'credit_sale'), 1, 'customer sees only its own sale notification');
select lives_ok('select public.refresh_my_due_notifications()', 'customer can refresh due reminders without a scheduler');
select lives_ok('select public.refresh_my_due_notifications()', 'repeated refresh is safe');
select is((select count(*)::integer from public.user_notifications where event_type = 'due_soon'), 1, 'repeated refresh creates one upcoming reminder');
select throws_ok(
  $$update public.user_notifications set read_at = null where recipient_id = auth.uid() and event_type = 'due_soon'$$,
  '42501', null, 'recipient cannot reset a notification to unread'
);
select is((select count(*)::integer from public.user_notifications where event_type = 'credit_sale' and recipient_id <> auth.uid()), 0, 'customer cannot read another recipient notification');
select throws_ok(
  $$insert into public.user_notifications(recipient_id, recipient_role, store_id, event_type, entity_id, notification_key)
    values (auth.uid(), 'customer', '10000000-0000-0000-0000-000000000101', 'overdue', '60000000-0000-0000-0000-000000000101', 'forged')$$,
  '42501', null, 'authenticated user cannot forge notification content'
);
select is((with updated as (
  update public.user_notifications set read_at = now()
  where recipient_id = auth.uid() and event_type = 'credit_sale' returning id
) select count(*)::integer from updated), 1, 'recipient can mark own notification read');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000104', true);
select lives_ok('select public.refresh_my_due_notifications()', 'store administrator can refresh own tenant reminders');
select is((select count(*)::integer from public.user_notifications where recipient_id = auth.uid() and event_type = 'due_soon'), 1, 'store administrator receives due reminder for its establishment');

reset role;
select * from finish();
rollback;
