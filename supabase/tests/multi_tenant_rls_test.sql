begin;
-- SOLO PostgreSQL local aislado. Nunca ejecutar en your Supabase project: usa auth.users sintéticos.
create extension if not exists pgtap with schema extensions;
select plan(43);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000001', 'no-role@test.invalid'),
  ('00000000-0000-0000-0000-000000000002', 'super@test.invalid'),
  ('00000000-0000-0000-0000-000000000003', 'admin-a@test.invalid'),
  ('00000000-0000-0000-0000-000000000004', 'admin-b@test.invalid'),
  ('00000000-0000-0000-0000-000000000005', 'customer-a@test.invalid'),
  ('00000000-0000-0000-0000-000000000006', 'customer-b@test.invalid'),
  ('00000000-0000-0000-0000-000000000007', 'inactive-profile@test.invalid'),
  ('00000000-0000-0000-0000-000000000008', 'inactive-membership@test.invalid'),
  ('00000000-0000-0000-0000-000000000009', 'inactive-platform-role@test.invalid');

update public.profiles
set status = 'inactive'
where id = '00000000-0000-0000-0000-000000000007';

insert into public.stores (id, name, slug, status) values
  ('10000000-0000-0000-0000-000000000001', 'Tienda A', 'tienda-a', 'active'),
  ('10000000-0000-0000-0000-000000000002', 'Tienda B', 'tienda-b', 'active'),
  ('10000000-0000-0000-0000-000000000003', 'Tienda inactiva', 'tienda-inactiva', 'inactive');

insert into public.platform_roles (user_id, role, status)
values
  ('00000000-0000-0000-0000-000000000002', 'super_admin', 'active'),
  ('00000000-0000-0000-0000-000000000009', 'super_admin', 'inactive');

insert into public.store_memberships (store_id, user_id, role, status) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003', 'store_admin', 'active'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000005', 'customer', 'active'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000008', 'customer', 'inactive'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000004', 'store_admin', 'active'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000006', 'customer', 'active'),
  ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000004', 'store_admin', 'active');

set local role anon;
select throws_ok('select count(*) from public.stores', '42501', null, 'anon cannot query stores');
select throws_ok('select id from public.profiles', '42501', null, 'anon cannot query profiles');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
select is((select count(*) from public.profiles), 1::bigint, 'authenticated user can read only own profile');
select is((select count(*) from public.stores), 0::bigint, 'authenticated user without role sees no stores');
select throws_ok($$insert into public.stores (name, slug) values ('No permitido', 'no-permitido')$$, '42501', null, 'authenticated user cannot insert stores');
select throws_ok($$insert into public.platform_roles (user_id, role) values ('00000000-0000-0000-0000-000000000001', 'super_admin')$$, '42501', null, 'authenticated user cannot assign a global role directly');
select throws_ok($$select public.set_store_membership('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'store_admin', 'active')$$, '42501', 'not authorized', 'user without role cannot self-assign an administrator membership');
select throws_ok($$insert into public.store_memberships (store_id, user_id, role) values ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'customer')$$, '42501', null, 'authenticated user cannot create a membership directly');
select ok(not has_column_privilege('authenticated', 'public.profiles', 'status', 'UPDATE'), 'profile security status cannot be updated by authenticated role');

set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
select is((select count(*) from public.stores), 3::bigint, 'super_admin sees active and inactive stores');
select is((select count(*) from public.store_memberships), 6::bigint, 'super_admin can review memberships');
select is((select count(*) from public.profiles), 9::bigint, 'super_admin can review account profiles');
select lives_ok($$select public.create_store('Tienda C', 'tienda-c')$$, 'super_admin can create a store through the guarded RPC');
select lives_ok($$select public.update_store('10000000-0000-0000-0000-000000000001', 'Tienda A', 'tienda-a', null, null, 'inactive')$$, 'super_admin can update and deactivate a store');
select lives_ok($$select public.set_store_membership('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'store_admin', 'active')$$, 'super_admin can assign a tenant administrator');
select lives_ok($$select public.update_store('10000000-0000-0000-0000-000000000001', 'Tienda A', 'tienda-a', null, null, 'active')$$, 'super_admin can reactivate a store');

set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';
select is((select count(*) from public.stores), 1::bigint, 'store_admin A sees only its active store');
select is((select count(*) from public.stores where id = '10000000-0000-0000-0000-000000000002'), 0::bigint, 'store_admin A cannot read store B');
select is((select count(*) from public.store_memberships), 3::bigint, 'store_admin A sees customer memberships in its store');
select is((select count(*) from public.profiles), 3::bigint, 'store_admin A sees own and only customer profiles in its store');
select throws_ok($$select public.set_store_membership('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'customer', 'active')$$, '42501', 'not authorized', 'store_admin A cannot assign a customer in store B');
select throws_ok($$select public.set_store_membership('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'customer', 'active')$$, '42501', 'cannot modify administrative membership', 'store_admin A cannot demote another administrator');
select throws_ok($$select public.set_store_membership('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000008', 'store_admin', 'active')$$, '42501', 'not authorized', 'store_admin A cannot assign administrator role');
select throws_ok($$select public.set_store_membership('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000008', 'super_admin', 'active')$$, '23514', 'invalid store role', 'store_admin A cannot assign global role');
select throws_ok($$select public.set_store_membership('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003', 'customer', 'active')$$, '42501', 'not authorized', 'store_admin cannot modify own membership');
select throws_ok($$update public.profiles set status = 'inactive' where id = '00000000-0000-0000-0000-000000000003'$$, '42501', null, 'store_admin cannot update security status');
select throws_ok($$update public.store_memberships set role = 'store_admin' where user_id = '00000000-0000-0000-0000-000000000005'$$, '42501', null, 'store_admin cannot change membership roles directly');

set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000005';
select is((select count(*) from public.profiles), 1::bigint, 'customer A can read only own profile');
select is((select count(*) from public.stores), 1::bigint, 'customer A sees only its active store');
select is((select count(*) from public.store_memberships), 1::bigint, 'customer A sees only its own membership');
select is((select count(*) from public.store_memberships where user_id = '00000000-0000-0000-0000-000000000006'), 0::bigint, 'customer A cannot read customer B membership');
select throws_ok($$select public.set_store_membership('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000005', 'customer', 'active')$$, '42501', null, 'customer cannot assign or alter memberships');

set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000006';
select is((select count(*) from public.store_memberships where user_id = '00000000-0000-0000-0000-000000000005'), 0::bigint, 'customer B cannot read customer A membership');

set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
select lives_ok($$select public.set_store_membership('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000005', 'customer', 'inactive')$$, 'super_admin can revoke a customer membership');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000005';
select is((select count(*) from public.stores where id = '10000000-0000-0000-0000-000000000001'), 0::bigint, 'revoked membership no longer authorizes its store');

set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000007';
select is((select count(*) from public.stores), 0::bigint, 'inactive profile cannot access stores');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000008';
select is((select count(*) from public.stores), 0::bigint, 'inactive membership grants no store access');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000009';
select is((select count(*) from public.stores), 0::bigint, 'inactive platform role grants no store access');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';
select is((select count(*) from public.stores), 1::bigint, 'store_admin B sees only its active store');
select is((select count(*) from public.stores where id = '10000000-0000-0000-0000-000000000003'), 0::bigint, 'inactive store is hidden from store administrator');
select is((select count(*) from public.store_memberships where user_id = '00000000-0000-0000-0000-000000000005'), 0::bigint, 'store_admin B cannot inspect customer A membership');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000006';
select is((select count(*) from public.stores), 1::bigint, 'customer B sees only its active store');
select is((select count(*) from public.stores where id = '10000000-0000-0000-0000-000000000001'), 0::bigint, 'customer B cannot switch tenant by changing store_id');

select * from finish();
rollback;
