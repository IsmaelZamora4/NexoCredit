begin;
select plan(9);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000061','platform-admin@test.invalid'),
  ('00000000-0000-0000-0000-000000000062','platform-member@test.invalid');
insert into public.platform_roles (user_id, role, status)
values ('00000000-0000-0000-0000-000000000061','super_admin','active');
insert into public.stores (id, name, slug)
values ('10000000-0000-0000-0000-000000000061','Comercio sintético','comercio-sintetico');
insert into public.store_memberships (store_id,user_id,role,status)
values ('10000000-0000-0000-0000-000000000061','00000000-0000-0000-0000-000000000062','store_admin','active');
insert into public.customers (id,store_id,given_names,family_names,identity_document_type,identity_document_number,
  credit_currency,credit_limit,compensatory_rate_type,compensatory_rate,compensatory_rate_period,
  moratory_rate_type,moratory_rate,moratory_rate_period,max_installments,cutoff_day,payment_day)
values ('20000000-0000-0000-0000-000000000061','10000000-0000-0000-0000-000000000061',
  'Cliente','Sintético','TEST','P-061','PEN',1000,'effective',0,'annual','effective',0,'annual',12,20,26);

select is((select count(*)::integer from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='public' and p.proname='get_platform_analytics'),1,'platform aggregate RPC exists');
select ok(not has_function_privilege('anon','public.get_platform_analytics()','EXECUTE'),'anon cannot execute platform aggregate');
select ok(has_function_privilege('authenticated','public.get_platform_analytics()','EXECUTE'),'authenticated may invoke guarded aggregate');

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000062',true);
set local role authenticated;
select throws_ok($$select * from public.get_platform_analytics()$$,'42501',
  'No tienes permiso para consultar los indicadores de plataforma.','store admin cannot read platform aggregate');
reset role;

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000061',true);
set local role authenticated;
select is((select stores_total::integer from public.get_platform_analytics()),1,'super admin sees aggregate store count');
select is((select stores_active::integer from public.get_platform_analytics()),1,'super admin sees active store count');
select is((select stores_inactive::integer from public.get_platform_analytics()),0,'super admin sees inactive store count');
select is((select admins_active::integer from public.get_platform_analytics()),1,'super admin sees active admin count');
select is((select customers_registered::integer from public.get_platform_analytics()),1,'super admin sees customer count');
reset role;

select * from finish();
rollback;
