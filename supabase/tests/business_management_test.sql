begin;
-- SOLO PostgreSQL local aislado. Requiere ambas migraciones aplicadas.
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000021', 'business-admin-a@test.invalid'),
  ('00000000-0000-0000-0000-000000000022', 'business-admin-b@test.invalid'),
  ('00000000-0000-0000-0000-000000000023', 'business-customer-a@test.invalid'),
  ('00000000-0000-0000-0000-000000000024', 'business-customer-b@test.invalid');

insert into public.stores (id, name, slug) values
  ('10000000-0000-0000-0000-000000000021', 'Comercio A', 'comercio-a'),
  ('10000000-0000-0000-0000-000000000022', 'Comercio B', 'comercio-b');

insert into public.store_memberships (store_id, user_id, role, status) values
  ('10000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000021', 'store_admin', 'active'),
  ('10000000-0000-0000-0000-000000000022', '00000000-0000-0000-0000-000000000022', 'store_admin', 'active');

insert into public.customers (
  id, store_id, given_names, family_names, identity_document_type, identity_document_number,
  credit_currency, credit_limit, compensatory_rate_type, compensatory_rate, compensatory_rate_period, capitalization_frequency,
  moratory_rate_type, moratory_rate, moratory_rate_period, moratory_capitalization_frequency, max_installments, cutoff_day, payment_day
) values
  ('20000000-0000-0000-0000-000000000021', '10000000-0000-0000-0000-000000000021', 'Cliente', 'A', 'DNI', '11111111', 'PEN', 1000.00, 'nominal', 0, 'annual', '12', 'nominal', 0, 'annual', '12', 12, 20, 26),
  ('20000000-0000-0000-0000-000000000022', '10000000-0000-0000-0000-000000000022', 'Cliente', 'B', 'DNI', '22222222', 'PEN', 1000.00, 'nominal', 0, 'annual', '12', 'nominal', 0, 'annual', '12', 12, 20, 26);

insert into public.catalog_items (id, store_id, name, item_type, unit_of_measure, cash_price, credit_list_price, allows_month_end)
values
  ('30000000-0000-0000-0000-000000000021', '10000000-0000-0000-0000-000000000021', 'Artículo A', 'product', 'unidad', 10, 10, true),
  ('30000000-0000-0000-0000-000000000022', '10000000-0000-0000-0000-000000000022', 'Artículo B', 'service', 'servicio', 20, 20, true);

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000021';
select is((select count(*) from public.customers), 1::bigint, 'store administrator sees customers only in own store');
select is((select count(*) from public.catalog_items), 1::bigint, 'store administrator sees catalog only in own store');
select is((select count(*) from public.customers where store_id = '10000000-0000-0000-0000-000000000022'), 0::bigint, 'changing tenant ID does not reveal other customers');
select is((with changed as (update public.catalog_items set name = 'alterado' where id = '30000000-0000-0000-0000-000000000022' returning 1) select count(*) from changed), 0::bigint, 'cross-tenant catalog mutation affects no rows');
select lives_ok($$select set_config('test.customer_link_token', token, true) from public.create_customer_link_token('20000000-0000-0000-0000-000000000021')$$, 'store administrator can issue a one-use customer code');

set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000023';
select lives_ok($$select public.claim_customer_link(current_setting('test.customer_link_token'))$$, 'authenticated customer can claim its one-use code');
select is((select count(*) from public.customers), 1::bigint, 'linked customer can read own commercial profile');
select is((select count(*) from public.customer_auth_links where auth_user_id = auth.uid()), 1::bigint, 'claim creates one identity link');
select is((select count(*) from public.store_memberships where user_id = auth.uid() and role = 'customer' and status = 'active'), 1::bigint, 'claim creates only the customer membership');
select throws_ok($$select public.claim_customer_link(current_setting('test.customer_link_token'))$$, '42501', 'El código de vinculación no es válido o venció.', 'claimed code cannot be reused');

set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000024';
select is((select count(*) from public.customers), 0::bigint, 'another customer cannot read linked customer profile');
reset role;
set local role anon;
select throws_ok('select count(*) from public.catalog_items', '42501', null, 'anonymous role cannot read the catalog');

select * from finish();
rollback;
