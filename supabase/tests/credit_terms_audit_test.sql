begin;
-- Solo PostgreSQL local aislado; aplicar las migraciones versionadas antes de ejecutar.
create extension if not exists pgtap with schema extensions;
select plan(11);

select ok(not has_function_privilege('anon','public.update_customer_credit_terms(uuid,uuid,uuid,jsonb)','EXECUTE')
  and not has_function_privilege('authenticated','public.update_customer_credit_terms(uuid,uuid,uuid,jsonb)','EXECUTE')
  and not has_function_privilege('anon','public.set_customer_credit_status(uuid,uuid,uuid,text)','EXECUTE')
  and not has_function_privilege('authenticated','public.set_customer_credit_status(uuid,uuid,uuid,text)','EXECUTE'),
  'credit condition RPCs are not executable by public client roles');
select ok(has_function_privilege('service_role','public.update_customer_credit_terms(uuid,uuid,uuid,jsonb)','EXECUTE')
  and has_function_privilege('service_role','public.set_customer_credit_status(uuid,uuid,uuid,text)','EXECUTE'),
  'authorized server role retains credit condition RPC access');

insert into auth.users(id,email) values ('00000000-0000-0000-0000-000000000071','terms-audit@test.invalid');
insert into public.stores(id,name,slug) values ('10000000-0000-0000-0000-000000000071','Comercio auditoría','comercio-auditoria');
insert into public.store_memberships(store_id,user_id,role,status)
values ('10000000-0000-0000-0000-000000000071','00000000-0000-0000-0000-000000000071','store_admin','active');
select set_config('nexocredit.actor_id','00000000-0000-0000-0000-000000000071',true);

select lives_ok($$insert into public.customers(
  id,store_id,given_names,family_names,identity_document_type,identity_document_number,
  credit_currency,credit_limit,compensatory_rate_type,compensatory_rate,compensatory_rate_period,
  moratory_rate_type,moratory_rate,moratory_rate_period,max_installments,cutoff_day,payment_day
) values(
  '20000000-0000-0000-0000-000000000071','10000000-0000-0000-0000-000000000071',
  'Cliente','Completo','TEST','C-071','PEN',1000,'effective',0,'annual','effective',0,'annual',12,20,26
)$$, 'complete financial terms are accepted');
select is((select count(*)::integer from public.operation_audit_log where entity='customer'
  and entity_id='20000000-0000-0000-0000-000000000071'),1,'customer insert records actor, action, tenant and entity');

select throws_ok($$insert into public.customers(
  store_id,given_names,family_names,identity_document_type,identity_document_number,
  credit_currency,credit_limit,compensatory_rate_type,compensatory_rate,moratory_rate_type,moratory_rate
) values('10000000-0000-0000-0000-000000000071','Cliente','Incompleto','TEST','C-072','PEN',1000,'effective',0,'effective',0)$$,
  '23514','Completa todas las condiciones crediticias antes de guardar.','new customers cannot omit credit terms');

alter table public.customers disable trigger customers_require_complete_terms_insert;
alter table public.customers disable trigger customers_require_complete_terms_update;
insert into public.customers(
  id,store_id,given_names,family_names,identity_document_type,identity_document_number,
  credit_currency,credit_limit,compensatory_rate_type,compensatory_rate,moratory_rate_type,moratory_rate
) values('20000000-0000-0000-0000-000000000072','10000000-0000-0000-0000-000000000071',
  'Cliente','Histórico','TEST','C-073','PEN',1000,'effective',0,'effective',0);
alter table public.customers enable trigger customers_require_complete_terms_insert;
alter table public.customers enable trigger customers_require_complete_terms_update;

select lives_ok($$update public.customers set phone=null where id='20000000-0000-0000-0000-000000000072'$$,
  'legacy incomplete row remains usable for non-financial updates');
select throws_ok($$update public.customers set credit_limit=900 where id='20000000-0000-0000-0000-000000000072'$$,
  '23514','Completa todas las condiciones crediticias antes de guardar.','legacy financial terms must be completed before editing');
select is((select count(*)::integer from public.customers where id='20000000-0000-0000-0000-000000000072' and max_installments is null),
  1,'existing incomplete conditions are preserved without inferred values');

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000071',true);
set local role authenticated;
select is((select count(*)::integer from public.operation_audit_log where store_id='10000000-0000-0000-0000-000000000071' and entity='customer'),2,
  'store admin reads audit events within its tenant');
select throws_ok($$update public.operation_audit_log set action='UPDATE' where entity_id='20000000-0000-0000-0000-000000000071'$$,
  '42501',null,'ordinary users cannot modify audit events');
select throws_ok($$delete from public.operation_audit_log where entity_id='20000000-0000-0000-0000-000000000071'$$,
  '42501',null,'ordinary users cannot delete audit events');

select * from finish();
rollback;
