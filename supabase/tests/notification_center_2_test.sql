begin;
-- PostgreSQL local aislado. Requiere las migraciones hasta 20261126050000.
create extension if not exists pgtap with schema extensions;
select plan(17);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000201', 'notification-2-admin-a@test.invalid'),
  ('00000000-0000-0000-0000-000000000202', 'notification-2-admin-b@test.invalid'),
  ('00000000-0000-0000-0000-000000000203', 'notification-2-profile@test.invalid'),
  ('00000000-0000-0000-0000-000000000204', 'notification-2-super@test.invalid');
insert into public.platform_roles(user_id, role, status)
values ('00000000-0000-0000-0000-000000000204', 'super_admin', 'active');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000204', true);
insert into public.stores(id, name, slug) values
  ('10000000-0000-0000-0000-000000000201', 'Comercio aviso A', 'notification-2-a'),
  ('10000000-0000-0000-0000-000000000202', 'Comercio aviso B', 'notification-2-b');
insert into public.store_memberships(store_id, user_id, role, status) values
  ('10000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000201', 'store_admin', 'active'),
  ('10000000-0000-0000-0000-000000000202', '00000000-0000-0000-0000-000000000202', 'store_admin', 'active');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000201', true);
insert into public.catalog_items (
  id, store_id, name, item_type, unit_of_measure, cash_price, credit_list_price,
  allows_month_end, allows_installments
) values (
  '20000000-0000-0000-0000-000000000201', '10000000-0000-0000-0000-000000000201',
  'Producto de prueba', 'product', 'unidad', 10, 12, true, false
);
select is((select count(*)::integer from public.user_notifications where recipient_id = auth.uid() and event_type = 'catalog_item_created'), 1, 'crear producto genera un aviso persistido');
update public.catalog_items set image_path = '10000000-0000-0000-0000-000000000201/products/prueba.jpg'
where id = '20000000-0000-0000-0000-000000000201';
select is((select count(*)::integer from public.user_notifications where recipient_id = auth.uid() and event_type = 'catalog_item_updated'), 1, 'cambiar imagen genera un aviso de actualización con etiqueta');
select is((select entity_label from public.user_notifications where recipient_id = auth.uid() and event_type = 'catalog_item_updated'), 'Producto de prueba', 'aviso del catálogo incluye nombre contextual');
update public.catalog_items set cash_price = cash_price where id = '20000000-0000-0000-0000-000000000201';
select is((select count(*)::integer from public.user_notifications where recipient_id = auth.uid() and event_type = 'catalog_item_updated'), 1, 'guardar sin cambios no duplica el aviso');
select throws_ok(
  $$update public.catalog_items set cash_price = -1 where id = '20000000-0000-0000-0000-000000000201'$$,
  '23514', null, 'una mutación inválida falla antes de crear un aviso'
);
select is((select count(*)::integer from public.user_notifications where recipient_id = auth.uid() and event_type = 'catalog_item_updated'), 1, 'una mutación fallida no agrega avisos');

insert into public.customers (
  id, store_id, given_names, family_names, identity_document_type, identity_document_number,
  credit_limit, compensatory_rate_type, compensatory_rate, moratory_rate_type, moratory_rate
) values (
  '30000000-0000-0000-0000-000000000201', '10000000-0000-0000-0000-000000000201',
  'Cliente', 'Prueba', 'TEST', 'NOTIF-201', 1000, 'effective', 0, 'effective', 0
);
select is((select count(*)::integer from public.user_notifications where recipient_id = auth.uid() and event_type = 'customer_created'), 1, 'crear cliente genera un aviso para el establecimiento');
update public.customers set credit_limit = 1200 where id = '30000000-0000-0000-0000-000000000201';
select is((select count(*)::integer from public.user_notifications where recipient_id = auth.uid() and event_type = 'customer_updated'), 1, 'editar cliente genera un aviso contextual');
update public.customers set credit_limit = credit_limit where id = '30000000-0000-0000-0000-000000000201';
select is((select count(*)::integer from public.user_notifications where recipient_id = auth.uid() and event_type = 'customer_updated'), 1, 'guardar cliente sin cambios no duplica el aviso');
update public.customers set status = 'inactive' where id = '30000000-0000-0000-0000-000000000201';
select is((select count(*)::integer from public.user_notifications where recipient_id = auth.uid() and event_type = 'customer_status_changed'), 1, 'cambiar estado de cliente genera su evento específico');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000203', true);
update public.profiles set full_name = 'Perfil aviso' where id = auth.uid();
select is((select count(*)::integer from public.user_notifications where recipient_id = auth.uid() and recipient_role = 'profile' and event_type = 'profile_name_updated'), 1, 'cambio de nombre genera aviso personal');
update public.profiles set full_name = full_name where id = auth.uid();
select is((select count(*)::integer from public.user_notifications where recipient_id = auth.uid() and recipient_role = 'profile' and event_type = 'profile_name_updated'), 1, 'cambio de perfil sin efecto no duplica el aviso');
update public.profiles set avatar_path = auth.uid()::text || '/profile.jpg' where id = auth.uid();
select is((select count(*)::integer from public.user_notifications where recipient_id = auth.uid() and recipient_role = 'profile' and event_type = 'profile_avatar_updated'), 1, 'foto guardada genera su aviso personal');
update public.profiles set avatar_path = null where id = auth.uid();
select is((select count(*)::integer from public.user_notifications where recipient_id = auth.uid() and recipient_role = 'profile' and event_type = 'profile_avatar_removed'), 1, 'foto quitada genera un aviso diferenciado');
update auth.users set email = 'notification-2-profile-new@test.invalid' where id = auth.uid();
select is((select count(*)::integer from public.user_notifications where recipient_id = auth.uid() and recipient_role = 'profile' and event_type = 'profile_email_changed'), 1, 'confirmación de correo genera aviso personal');
update auth.users set encrypted_password = 'synthetic-test-hash' where id = auth.uid();
select is((select count(*)::integer from public.user_notifications where recipient_id = auth.uid() and recipient_role = 'profile' and event_type = 'profile_password_updated'), 1, 'cambio exitoso de contraseña genera aviso sin guardar el secreto');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000202', true);
select is((select count(*)::integer from public.user_notifications where entity_id = '20000000-0000-0000-0000-000000000201'), 0, 'otro establecimiento no puede leer eventos del catálogo');

reset role;
select * from finish();
rollback;
