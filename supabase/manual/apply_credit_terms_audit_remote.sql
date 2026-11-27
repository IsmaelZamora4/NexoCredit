BEGIN;
-- Archivo auxiliar de ejecución manual; no es una segunda migración.
-- Ejecutar únicamente después de revisar el preflight y confirmar proyecto your Supabase project.
-- Completa condiciones crediticias para nuevas operaciones y agrega trazabilidad append-only.
-- No transforma fichas históricas: se validan al crear o al editar condiciones.

create function private.assert_complete_customer_credit_terms()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_comp_period text := lower(btrim(coalesce(new.compensatory_rate_period, '')));
  v_mora_period text := lower(btrim(coalesce(new.moratory_rate_period, '')));
  v_comp_frequency text := lower(btrim(coalesce(new.capitalization_frequency, '')));
  v_mora_frequency text := lower(btrim(coalesce(new.moratory_capitalization_frequency, '')));
begin
  if new.credit_currency is null or new.credit_currency !~ '^[A-Z]{3}$'
    or new.credit_limit is null
    or new.compensatory_rate_type not in ('nominal', 'effective')
    or new.moratory_rate_type not in ('nominal', 'effective')
    or new.compensatory_rate is null or new.moratory_rate is null
    or new.max_installments is null or new.max_installments not between 1 and 360
    or new.cutoff_day is null or new.cutoff_day not between 1 and 31
    or new.payment_day is null or new.payment_day not between 1 and 31 then
    raise exception 'Completa todas las condiciones crediticias antes de guardar.' using errcode = '23514';
  end if;

  if new.compensatory_rate_type = 'nominal' then
    if v_comp_period not in ('annual','annually','yearly','anual','anualmente','tea','tna')
      or not (
        case when v_comp_frequency ~ '^[0-9]+$' then v_comp_frequency::integer between 1 and 360 else false end
        or v_comp_frequency in ('annual','annually','yearly','anual','anualmente','monthly','mensual','quarterly','trimestral','semiannual','semestral','daily','diario')
      ) then
      raise exception 'La tasa nominal compensatoria requiere periodo anual y capitalización válida.' using errcode = '23514';
    end if;
  elsif v_comp_period not in ('annual','annually','yearly','anual','anualmente','tea','monthly','mensual','mensualmente','tem','quarterly','trimestral','semiannual','semestral','daily','diario','diaria','diariamente','ted') then
    raise exception 'Indica una periodicidad efectiva compensatoria reconocida.' using errcode = '23514';
  end if;

  if new.moratory_rate_type = 'nominal' then
    if v_mora_period not in ('annual','annually','yearly','anual','anualmente','tea','tna')
      or not (
        case when v_mora_frequency ~ '^[0-9]+$' then v_mora_frequency::integer between 1 and 360 else false end
        or v_mora_frequency in ('annual','annually','yearly','anual','anualmente','monthly','mensual','quarterly','trimestral','semiannual','semestral','daily','diario')
      ) then
      raise exception 'La tasa nominal moratoria requiere periodo anual y capitalización válida.' using errcode = '23514';
    end if;
  elsif v_mora_period not in ('annual','annually','yearly','anual','anualmente','tea','monthly','mensual','mensualmente','tem','quarterly','trimestral','semiannual','semestral','daily','diario','diaria','diariamente','ted') then
    raise exception 'Indica una periodicidad efectiva moratoria reconocida.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger customers_require_complete_terms_insert
before insert on public.customers
for each row execute function private.assert_complete_customer_credit_terms();
create trigger customers_require_complete_terms_update
before update of credit_currency, credit_limit, compensatory_rate_type, compensatory_rate,
  compensatory_rate_period, capitalization_frequency, moratory_rate_type, moratory_rate,
  moratory_rate_period, moratory_capitalization_frequency, max_installments, cutoff_day, payment_day
on public.customers
for each row execute function private.assert_complete_customer_credit_terms();

create function private.assert_credit_sale_terms_snapshot()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer public.customers%rowtype;
  v_installments integer;
begin
  select * into v_customer from public.customers
  where id = new.customer_id and store_id = new.store_id;
  if not found or v_customer.max_installments is null or v_customer.cutoff_day is null or v_customer.payment_day is null
    or jsonb_typeof(new.terms_snapshot) is distinct from 'object'
    or jsonb_typeof(new.calculation_snapshot->'obligations') is distinct from 'array'
    or new.terms_snapshot->>'max_installments' is distinct from v_customer.max_installments::text
    or new.terms_snapshot->>'cutoff_day' is distinct from v_customer.cutoff_day::text
    or new.terms_snapshot->>'payment_day' is distinct from v_customer.payment_day::text then
    raise exception 'La venta requiere condiciones crediticias completas y vigentes.' using errcode = '23514';
  end if;
  if new.mode = 'installments' then
    v_installments := jsonb_array_length(new.calculation_snapshot->'obligations');
    if v_installments < 1 or v_installments > v_customer.max_installments then
      raise exception 'El plazo supera el máximo pactado.' using errcode = '23514';
    end if;
  elsif new.mode <> 'month_end' then
    raise exception 'Modalidad de crédito inválida.' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger credit_sales_require_complete_terms
before insert on public.credit_sales
for each row execute function private.assert_credit_sale_terms_snapshot();

create or replace function public.update_customer_credit_terms(p_actor_id uuid,p_store_id uuid,p_customer_id uuid,p_payload jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_customer public.customers%rowtype;
  v_limit numeric(14,2);
  v_currency text;
  v_status text;
begin
  if not exists (select 1 from public.profiles where id=p_actor_id and status='active')
    or not exists (select 1 from public.stores where id=p_store_id and status='active')
    or not exists (select 1 from public.store_memberships where store_id=p_store_id and user_id=p_actor_id and role='store_admin' and status='active') then
    raise exception 'Operación no autorizada.' using errcode='42501';
  end if;
  select * into v_customer from public.customers where id=p_customer_id and store_id=p_store_id for update;
  if not found then raise exception 'Cliente inexistente.' using errcode='P0002'; end if;
  v_limit := coalesce(nullif(p_payload->>'credit_limit','')::numeric,v_customer.credit_limit);
  v_currency := coalesce(nullif(p_payload->>'credit_currency',''),v_customer.credit_currency);
  v_status := coalesce(nullif(p_payload->>'status',''),v_customer.status);
  if v_limit < v_customer.credit_used then raise exception 'El límite no puede quedar debajo del crédito utilizado.' using errcode='23514'; end if;
  if v_currency <> v_customer.credit_currency and v_customer.credit_used > 0 then
    raise exception 'No se puede cambiar la moneda mientras exista crédito utilizado.' using errcode='23514';
  end if;
  if v_status='inactive' and v_customer.credit_used > 0 then
    raise exception 'No se puede desactivar un cliente con crédito pendiente.' using errcode='23514';
  end if;
  perform pg_catalog.set_config('nexocredit.actor_id', p_actor_id::text, true);
  update public.customers set
    given_names=coalesce(nullif(p_payload->>'given_names',''),given_names),
    family_names=coalesce(nullif(p_payload->>'family_names',''),family_names),
    identity_document_type=coalesce(nullif(p_payload->>'identity_document_type',''),identity_document_type),
    identity_document_number=coalesce(nullif(p_payload->>'identity_document_number',''),identity_document_number),
    email=nullif(p_payload->>'email',''), phone=nullif(p_payload->>'phone',''), address=nullif(p_payload->>'address',''),
    credit_currency=v_currency, credit_limit=v_limit,
    compensatory_rate_type=coalesce(nullif(p_payload->>'compensatory_rate_type',''),compensatory_rate_type),
    compensatory_rate=coalesce(nullif(p_payload->>'compensatory_rate','')::numeric,compensatory_rate),
    compensatory_rate_period=nullif(p_payload->>'compensatory_rate_period',''),
    capitalization_frequency=nullif(p_payload->>'capitalization_frequency',''),
    moratory_rate_type=coalesce(nullif(p_payload->>'moratory_rate_type',''),moratory_rate_type),
    moratory_rate=coalesce(nullif(p_payload->>'moratory_rate','')::numeric,moratory_rate),
    moratory_rate_period=nullif(p_payload->>'moratory_rate_period',''),
    moratory_capitalization_frequency=nullif(p_payload->>'moratory_capitalization_frequency',''),
    moratory_parameters=nullif(p_payload->>'moratory_parameters',''),
    max_installments=nullif(p_payload->>'max_installments','')::integer,
    cutoff_day=nullif(p_payload->>'cutoff_day','')::smallint,
    payment_day=nullif(p_payload->>'payment_day','')::smallint,
    status=v_status
  where id=p_customer_id and store_id=p_store_id;
  return p_customer_id;
end;
$$;

create or replace function public.set_customer_credit_status(p_actor_id uuid,p_store_id uuid,p_customer_id uuid,p_status text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_customer public.customers%rowtype;
begin
  if p_status not in ('active','inactive')
    or not exists (select 1 from public.profiles where id=p_actor_id and status='active')
    or not exists (select 1 from public.stores where id=p_store_id and status='active')
    or not exists (select 1 from public.store_memberships where store_id=p_store_id and user_id=p_actor_id and role='store_admin' and status='active') then
    raise exception 'Operación no autorizada o estado inválido.' using errcode='42501';
  end if;
  select * into v_customer from public.customers where id=p_customer_id and store_id=p_store_id for update;
  if not found then raise exception 'Cliente inexistente.' using errcode='P0002'; end if;
  if p_status='inactive' and v_customer.credit_used > 0 then
    raise exception 'No se puede desactivar un cliente con crédito pendiente.' using errcode='23514';
  end if;
  perform pg_catalog.set_config('nexocredit.actor_id', p_actor_id::text, true);
  update public.customers set status=p_status where id=p_customer_id and store_id=p_store_id;
  return p_customer_id;
end;
$$;

create table public.operation_audit_log (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete restrict,
  actor_id uuid not null references auth.users(id) on delete restrict,
  action text not null check (action in ('INSERT','UPDATE')),
  entity text not null check (entity in ('store','membership','customer','catalog_item','credit_sale','payment','account_cut')),
  entity_id uuid not null,
  occurred_at timestamptz not null default now()
);

create index operation_audit_log_store_time_idx
  on public.operation_audit_log(store_id, occurred_at desc, id);
alter table public.operation_audit_log enable row level security;
revoke all on public.operation_audit_log from public, anon, authenticated;
grant select on public.operation_audit_log to authenticated;
create policy operation_audit_log_select_authorized
  on public.operation_audit_log for select to authenticated
  using ((select private.has_store_role(store_id, 'store_admin')) or (select private.is_super_admin()));

create function private.capture_operation_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  v_store_id uuid;
  v_actor_id uuid;
  v_entity_id uuid;
  v_entity text := case tg_table_name
    when 'stores' then 'store'
    when 'store_memberships' then 'membership'
    when 'customers' then 'customer'
    when 'catalog_items' then 'catalog_item'
    when 'credit_sales' then 'credit_sale'
    when 'credit_payments' then 'payment'
    when 'account_cuts' then 'account_cut'
  end;
begin
  v_entity_id := (v_row->>'id')::uuid;
  v_store_id := case when tg_table_name = 'stores' then v_entity_id else (v_row->>'store_id')::uuid end;
  v_actor_id := coalesce(
    auth.uid(),
    nullif(current_setting('nexocredit.actor_id', true), '')::uuid,
    nullif(v_row->>'created_by', '')::uuid,
    nullif(v_row->>'received_by', '')::uuid,
    nullif(v_row->>'generated_by', '')::uuid
  );
  if v_store_id is null or v_entity is null then
    raise exception 'No se pudo determinar el establecimiento para la auditoría.' using errcode = '23514';
  end if;
  -- Operaciones de mantenimiento del propietario de la base no representan acciones de usuario.
  if v_actor_id is null then
    return new;
  end if;
  insert into public.operation_audit_log(store_id, actor_id, action, entity, entity_id)
  values (v_store_id, v_actor_id, tg_op, v_entity, v_entity_id);
  return new;
end;
$$;

create trigger stores_audit after insert or update on public.stores
for each row execute function private.capture_operation_audit();
create trigger store_memberships_audit after insert or update on public.store_memberships
for each row execute function private.capture_operation_audit();
create trigger customers_audit after insert or update on public.customers
for each row execute function private.capture_operation_audit();
create trigger catalog_items_audit after insert or update on public.catalog_items
for each row execute function private.capture_operation_audit();
create trigger credit_sales_audit after insert on public.credit_sales
for each row execute function private.capture_operation_audit();
create trigger credit_payments_audit after insert on public.credit_payments
for each row execute function private.capture_operation_audit();
create trigger account_cuts_audit after insert on public.account_cuts
for each row execute function private.capture_operation_audit();

revoke all on function private.assert_complete_customer_credit_terms() from public, anon, authenticated;
revoke all on function private.assert_credit_sale_terms_snapshot() from public, anon, authenticated;
revoke all on function private.capture_operation_audit() from public, anon, authenticated;
revoke all on function public.update_customer_credit_terms(uuid,uuid,uuid,jsonb) from public, anon, authenticated;
revoke all on function public.set_customer_credit_status(uuid,uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.update_customer_credit_terms(uuid,uuid,uuid,jsonb) to service_role;
grant execute on function public.set_customer_credit_status(uuid,uuid,uuid,text) to service_role;

COMMIT;
