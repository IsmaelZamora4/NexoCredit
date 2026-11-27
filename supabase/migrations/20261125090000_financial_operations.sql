-- Fases 10–12: ventas, obligaciones, cortes y pagos. Aplicación remota manual pendiente.
alter table public.customers add column moratory_capitalization_frequency text
  check (moratory_capitalization_frequency is null or char_length(moratory_capitalization_frequency) <= 120);
alter table public.customers add column credit_used numeric(14,2) not null default 0 check (credit_used >= 0);
revoke update on public.customers from authenticated;

create table public.credit_sales (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  customer_id uuid not null,
  created_by uuid not null references auth.users(id) on delete restrict,
  idempotency_key uuid not null,
  request_hash text not null check (request_hash ~ '^[a-f0-9]{64}$'),
  mode text not null check (mode in ('month_end', 'installments')),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  purchase_at timestamptz not null,
  cash_total numeric(14,2) not null check (cash_total >= 0),
  credit_principal numeric(14,2) not null check (credit_principal > 0),
  credit_basis numeric(14,2) not null check (credit_basis >= credit_principal),
  terms_snapshot jsonb not null,
  calculation_snapshot jsonb not null,
  status text not null default 'active' check (status in ('active', 'void')),
  created_at timestamptz not null default now(),
  constraint credit_sales_store_customer_fkey foreign key (store_id, customer_id)
    references public.customers(store_id, id) on delete restrict,
  constraint credit_sales_store_id_key unique (store_id, id),
  constraint credit_sales_idempotency_key unique (store_id, idempotency_key)
);
create index credit_sales_customer_date_idx on public.credit_sales(store_id, customer_id, purchase_at desc, id);

create table public.credit_sale_items (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  sale_id uuid not null,
  catalog_item_id uuid not null,
  item_name_snapshot text not null,
  unit_of_measure_snapshot text not null,
  quantity numeric(12,3) not null check (quantity > 0),
  cash_unit_price numeric(14,2) not null check (cash_unit_price >= 0),
  credit_unit_price numeric(14,2) not null check (credit_unit_price >= 0),
  cash_line_total numeric(14,2) not null check (cash_line_total >= 0),
  credit_line_total numeric(14,2) not null check (credit_line_total >= 0),
  constraint credit_sale_items_sale_fkey foreign key (store_id, sale_id)
    references public.credit_sales(store_id, id) on delete restrict,
  constraint credit_sale_items_catalog_fkey foreign key (store_id, catalog_item_id)
    references public.catalog_items(store_id, id) on delete restrict
);
create index credit_sale_items_sale_idx on public.credit_sale_items(store_id, sale_id, id);

create table public.credit_obligations (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  sale_id uuid not null,
  customer_id uuid not null,
  sequence integer not null check (sequence > 0),
  due_date date not null,
  principal_balance numeric(14,2) not null check (principal_balance >= 0),
  compensatory_balance numeric(14,2) not null check (compensatory_balance >= 0),
  initial_principal numeric(14,2) not null check (initial_principal >= 0),
  initial_compensatory numeric(14,2) not null check (initial_compensatory >= 0),
  moratory_paid numeric(14,2) not null default 0 check (moratory_paid >= 0),
  calculation_snapshot jsonb not null,
  status text not null default 'open' check (status in ('open', 'paid')),
  created_at timestamptz not null default now(),
  constraint credit_obligations_sale_fkey foreign key (store_id, sale_id)
    references public.credit_sales(store_id, id) on delete restrict,
  constraint credit_obligations_customer_fkey foreign key (store_id, customer_id)
    references public.customers(store_id, id) on delete restrict,
  constraint credit_obligations_sale_sequence_key unique (sale_id, sequence),
  constraint credit_obligations_store_id_key unique (store_id, id)
);
create index credit_obligations_customer_due_idx on public.credit_obligations(store_id, customer_id, due_date, id) where status = 'open';

create table public.account_cuts (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  customer_id uuid not null,
  cutoff_date date not null,
  due_date date not null,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  total_principal numeric(14,2) not null check (total_principal >= 0),
  total_compensatory numeric(14,2) not null check (total_compensatory >= 0),
  total_moratory numeric(14,2) not null check (total_moratory >= 0),
  statement_snapshot jsonb not null,
  generated_by uuid not null references auth.users(id) on delete restrict,
  generated_at timestamptz not null default now(),
  constraint account_cuts_customer_fkey foreign key (store_id, customer_id)
    references public.customers(store_id, id) on delete restrict,
  constraint account_cuts_store_customer_date_key unique (store_id, customer_id, cutoff_date),
  constraint account_cuts_store_id_key unique (store_id, id)
);
create index account_cuts_customer_date_idx on public.account_cuts(store_id, customer_id, cutoff_date desc);

create table public.credit_payments (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  customer_id uuid not null,
  received_by uuid not null references auth.users(id) on delete restrict,
  idempotency_key uuid not null,
  request_hash text not null check (request_hash ~ '^[a-f0-9]{64}$'),
  paid_at timestamptz not null,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  amount numeric(14,2) not null check (amount > 0),
  receipt_snapshot jsonb not null,
  created_at timestamptz not null default now(),
  constraint credit_payments_customer_fkey foreign key (store_id, customer_id)
    references public.customers(store_id, id) on delete restrict,
  constraint credit_payments_store_id_key unique (store_id, id),
  constraint credit_payments_idempotency_key unique (store_id, idempotency_key)
);
create index credit_payments_customer_date_idx on public.credit_payments(store_id, customer_id, paid_at desc);

create table public.credit_payment_allocations (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  payment_id uuid not null,
  obligation_id uuid not null,
  moratory numeric(14,2) not null check (moratory >= 0),
  compensatory numeric(14,2) not null check (compensatory >= 0),
  principal numeric(14,2) not null check (principal >= 0),
  days_late integer not null check (days_late >= 0),
  constraint credit_payment_allocations_payment_fkey foreign key (store_id, payment_id)
    references public.credit_payments(store_id, id) on delete restrict,
  constraint credit_payment_allocations_obligation_fkey foreign key (store_id, obligation_id)
    references public.credit_obligations(store_id, id) on delete restrict,
  constraint credit_payment_allocations_obligation_key unique (payment_id, obligation_id)
);
create index credit_payment_allocations_obligation_idx on public.credit_payment_allocations(store_id, obligation_id);

alter table public.credit_sales enable row level security;
alter table public.credit_sale_items enable row level security;
alter table public.credit_obligations enable row level security;
alter table public.account_cuts enable row level security;
alter table public.credit_payments enable row level security;
alter table public.credit_payment_allocations enable row level security;

revoke all on public.credit_sales, public.credit_sale_items, public.credit_obligations,
  public.account_cuts, public.credit_payments, public.credit_payment_allocations from public, anon, authenticated;
grant select on public.credit_sales, public.credit_sale_items, public.credit_obligations,
  public.account_cuts, public.credit_payments, public.credit_payment_allocations to authenticated;

create policy credit_sales_select on public.credit_sales for select to authenticated
using ((select private.has_store_role(store_id, 'store_admin')) or exists (
  select 1 from public.customer_auth_links as link
  where link.store_id = credit_sales.store_id and link.customer_id = credit_sales.customer_id
    and link.auth_user_id = (select auth.uid())
));
create policy credit_sale_items_select on public.credit_sale_items for select to authenticated
using (exists (select 1 from public.credit_sales as sale where sale.store_id = credit_sale_items.store_id
  and sale.id = credit_sale_items.sale_id
  and ((select private.has_store_role(sale.store_id, 'store_admin')) or exists (
    select 1 from public.customer_auth_links as link where link.store_id = sale.store_id
      and link.customer_id = sale.customer_id and link.auth_user_id = (select auth.uid())
  ))));
create policy credit_obligations_select on public.credit_obligations for select to authenticated
using ((select private.has_store_role(store_id, 'store_admin')) or exists (
  select 1 from public.customer_auth_links as link where link.store_id = credit_obligations.store_id
    and link.customer_id = credit_obligations.customer_id and link.auth_user_id = (select auth.uid())
));
create policy account_cuts_select on public.account_cuts for select to authenticated
using ((select private.has_store_role(store_id, 'store_admin')) or exists (
  select 1 from public.customer_auth_links as link where link.store_id = account_cuts.store_id
    and link.customer_id = account_cuts.customer_id and link.auth_user_id = (select auth.uid())
));
create policy credit_payments_select on public.credit_payments for select to authenticated
using ((select private.has_store_role(store_id, 'store_admin')) or exists (
  select 1 from public.customer_auth_links as link where link.store_id = credit_payments.store_id
    and link.customer_id = credit_payments.customer_id and link.auth_user_id = (select auth.uid())
));
create policy credit_payment_allocations_select on public.credit_payment_allocations for select to authenticated
using (exists (select 1 from public.credit_payments as payment where payment.store_id = credit_payment_allocations.store_id
  and payment.id = credit_payment_allocations.payment_id
  and ((select private.has_store_role(payment.store_id, 'store_admin')) or exists (
    select 1 from public.customer_auth_links as link where link.store_id = payment.store_id
      and link.customer_id = payment.customer_id and link.auth_user_id = (select auth.uid())
  ))));

create function public.update_customer_credit_terms(p_actor_id uuid,p_store_id uuid,p_customer_id uuid,p_payload jsonb)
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

create function public.set_customer_credit_status(p_actor_id uuid,p_store_id uuid,p_customer_id uuid,p_status text)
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
  update public.customers set status=p_status where id=p_customer_id and store_id=p_store_id;
  return p_customer_id;
end;
$$;

create function public.create_credit_sale(p_actor_id uuid, p_store_id uuid, p_customer_id uuid, p_key uuid, p_payload jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_customer public.customers%rowtype;
  v_catalog_item public.catalog_items%rowtype;
  v_sale_id uuid;
  v_hash text := pg_catalog.encode(extensions.digest(pg_catalog.convert_to(p_payload::text, 'UTF8'), 'sha256'), 'hex');
  v_mode text := p_payload->>'mode';
  v_currency text := p_payload->>'currency';
  v_credit numeric(14,2) := (p_payload->>'credit_principal')::numeric;
  v_basis numeric(14,2) := (p_payload->>'credit_basis')::numeric;
  v_existing_hash text;
  v_line record;
  v_obligation record;
  v_line_total numeric(14,2) := 0;
  v_cash_total numeric(14,2) := 0;
  v_obligation_principal numeric(14,2) := 0;
begin
  if p_actor_id is null or p_key is null or jsonb_typeof(p_payload) <> 'object'
    or v_mode not in ('month_end','installments') or v_credit <= 0 or v_basis < v_credit then
    raise exception 'Datos de venta inválidos.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles where id = p_actor_id and status = 'active')
    or not exists (select 1 from public.stores where id = p_store_id and status = 'active')
    or not exists (select 1 from public.store_memberships where store_id = p_store_id and user_id = p_actor_id and role = 'store_admin' and status = 'active') then
    raise exception 'Operación no autorizada.' using errcode = '42501';
  end if;
  select * into v_customer from public.customers where id = p_customer_id and store_id = p_store_id for update;
  if not found or v_customer.status <> 'active' or v_customer.credit_currency <> v_currency
    or jsonb_typeof(p_payload->'terms_snapshot') <> 'object'
    or jsonb_typeof(p_payload->'calculation_snapshot') <> 'object' then
    raise exception 'Cliente inactivo, inexistente o con moneda incompatible.' using errcode = '23514';
  end if;
  select id, request_hash into v_sale_id, v_existing_hash from public.credit_sales where store_id=p_store_id and idempotency_key=p_key;
  if found then
    if v_existing_hash <> v_hash then raise exception 'Clave idempotente reutilizada con otros datos.' using errcode='23505'; end if;
    return v_sale_id;
  end if;
  if jsonb_typeof(p_payload->'items') <> 'array' or jsonb_array_length(p_payload->'items') = 0
    or jsonb_typeof(p_payload->'obligations') <> 'array' or jsonb_array_length(p_payload->'obligations') = 0 then
    raise exception 'La venta requiere artículos y obligaciones.' using errcode = '22023';
  end if;
  for v_line in select value as item from jsonb_array_elements(p_payload->'items') loop
    if (v_line.item->>'quantity')::numeric <= 0 then raise exception 'Cantidad inválida.' using errcode='22023'; end if;
    select * into v_catalog_item from public.catalog_items as item
      where item.id=(v_line.item->>'catalog_item_id')::uuid and item.store_id=p_store_id for share;
    if not found or v_catalog_item.status <> 'active'
      or v_catalog_item.credit_list_price <> (v_line.item->>'credit_unit_price')::numeric
      or v_catalog_item.cash_price <> (v_line.item->>'cash_unit_price')::numeric
      or not ((v_mode='month_end' and v_catalog_item.allows_month_end) or (v_mode='installments' and v_catalog_item.allows_installments)) then
      raise exception 'Artículo inactivo, cambiado o incompatible con la modalidad.' using errcode='23514';
    end if;
    v_line_total := v_line_total + round((v_line.item->>'quantity')::numeric * v_catalog_item.credit_list_price,2);
    v_cash_total := v_cash_total + round((v_line.item->>'quantity')::numeric * v_catalog_item.cash_price,2);
  end loop;
  if round(v_line_total,2) <> v_credit or round(v_cash_total,2) <> (p_payload->>'cash_total')::numeric then
    raise exception 'El total de artículos no coincide.' using errcode='23514';
  end if;
  if v_customer.credit_used + v_basis > v_customer.credit_limit then raise exception 'La venta supera el crédito disponible.' using errcode='23514'; end if;

  insert into public.credit_sales(store_id,customer_id,created_by,idempotency_key,request_hash,mode,currency,purchase_at,
    cash_total,credit_principal,credit_basis,terms_snapshot,calculation_snapshot)
  values (p_store_id,p_customer_id,p_actor_id,p_key,v_hash,v_mode,v_currency,(p_payload->>'purchase_at')::timestamptz,
    (p_payload->>'cash_total')::numeric,v_credit,v_basis,p_payload->'terms_snapshot',p_payload->'calculation_snapshot') returning id into v_sale_id;
  for v_line in select value as item from jsonb_array_elements(p_payload->'items') loop
    insert into public.credit_sale_items(store_id,sale_id,catalog_item_id,item_name_snapshot,unit_of_measure_snapshot,quantity,
      cash_unit_price,credit_unit_price,cash_line_total,credit_line_total)
    select p_store_id,v_sale_id,item.id,item.name,item.unit_of_measure,(v_line.item->>'quantity')::numeric,item.cash_price,item.credit_list_price,
      round((v_line.item->>'quantity')::numeric*item.cash_price,2),round((v_line.item->>'quantity')::numeric*item.credit_list_price,2)
    from public.catalog_items as item where item.id=(v_line.item->>'catalog_item_id')::uuid and item.store_id=p_store_id;
  end loop;
  for v_obligation in select value as item from jsonb_array_elements(p_payload->'obligations') loop
    if (v_obligation.item->>'sequence')::integer < 1
      or round((v_obligation.item->>'principal')::numeric,2) < 0
      or round((v_obligation.item->>'compensatory')::numeric,2) < 0
      or round((v_obligation.item->>'principal')::numeric + (v_obligation.item->>'compensatory')::numeric,2)
        <> round((v_obligation.item->>'total')::numeric,2) then
      raise exception 'Cronograma inconsistente.' using errcode='23514';
    end if;
    v_obligation_principal := v_obligation_principal + (v_obligation.item->>'principal')::numeric;
    insert into public.credit_obligations(store_id,sale_id,customer_id,sequence,due_date,principal_balance,compensatory_balance,
      initial_principal,initial_compensatory,calculation_snapshot)
    values (p_store_id,v_sale_id,p_customer_id,(v_obligation.item->>'sequence')::integer,(v_obligation.item->>'due_date')::date,
      (v_obligation.item->>'principal')::numeric,(v_obligation.item->>'compensatory')::numeric,
      (v_obligation.item->>'principal')::numeric,(v_obligation.item->>'compensatory')::numeric,v_obligation.item);
  end loop;
  if round(v_obligation_principal,2) <> v_basis
    or (v_mode='month_end' and jsonb_array_length(p_payload->'obligations') <> 1)
    or (v_mode='installments' and v_customer.max_installments is not null
      and jsonb_array_length(p_payload->'obligations') > v_customer.max_installments) then
    raise exception 'El cronograma no concilia con el capital o plazo pactado.' using errcode='23514';
  end if;
  update public.customers set credit_used=credit_used+v_basis where id=p_customer_id and store_id=p_store_id;
  return v_sale_id;
end;
$$;

create function public.record_credit_payment(p_actor_id uuid,p_store_id uuid,p_customer_id uuid,p_key uuid,p_payload jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_customer public.customers%rowtype;
  v_payment_id uuid;
  v_hash text := pg_catalog.encode(extensions.digest(pg_catalog.convert_to(p_payload::text, 'UTF8'), 'sha256'), 'hex');
  v_existing_hash text;
  v_row record;
  v_obligation public.credit_obligations%rowtype;
  v_amount numeric(14,2) := (p_payload->>'amount')::numeric;
  v_parts numeric(14,2) := 0;
  v_principal_paid numeric(14,2) := 0;
begin
  if not exists (select 1 from public.profiles where id=p_actor_id and status='active')
    or not exists (select 1 from public.stores where id=p_store_id and status='active')
    or not exists (select 1 from public.store_memberships where store_id=p_store_id and user_id=p_actor_id and role='store_admin' and status='active') then
    raise exception 'Operación no autorizada.' using errcode='42501';
  end if;
  select * into v_customer from public.customers where id=p_customer_id and store_id=p_store_id for update;
  if not found or v_customer.status <> 'active' or v_customer.credit_currency <> p_payload->>'currency' then
    raise exception 'Cliente inactivo, inexistente o con moneda incompatible.' using errcode='23514';
  end if;
  select id,request_hash into v_payment_id,v_existing_hash from public.credit_payments where store_id=p_store_id and idempotency_key=p_key;
  if found then
    if v_existing_hash <> v_hash then raise exception 'Clave idempotente reutilizada con otros datos.' using errcode='23505'; end if;
    return v_payment_id;
  end if;
  if v_amount <= 0 or jsonb_typeof(p_payload->'allocations') <> 'array' or jsonb_array_length(p_payload->'allocations') = 0 then
    raise exception 'El pago requiere obligaciones completas.' using errcode='22023';
  end if;
  for v_row in select value as item from jsonb_array_elements(p_payload->'allocations') order by value->>'obligation_id' loop
    select * into v_obligation from public.credit_obligations where id=(v_row.item->>'obligation_id')::uuid
      and store_id=p_store_id and customer_id=p_customer_id and status='open' for update;
    if not found then raise exception 'Obligación inexistente o ya pagada.' using errcode='23514'; end if;
    if (v_row.item->>'principal')::numeric <> v_obligation.principal_balance
      or (v_row.item->>'compensatory')::numeric <> v_obligation.compensatory_balance then
      raise exception 'El pago no liquida la obligación completa.' using errcode='23514';
    end if;
    if round((v_row.item->>'moratory')::numeric + v_obligation.compensatory_balance + v_obligation.principal_balance,2)
      <> (v_row.item->>'total')::numeric then raise exception 'Importe de liquidación inconsistente.' using errcode='23514'; end if;
    v_parts := v_parts + (v_row.item->>'total')::numeric;
  end loop;
  if round(v_parts,2) <> v_amount then raise exception 'El pago debe cubrir exactamente las obligaciones seleccionadas.' using errcode='23514'; end if;
  insert into public.credit_payments(store_id,customer_id,received_by,idempotency_key,request_hash,paid_at,currency,amount,receipt_snapshot)
  values(p_store_id,p_customer_id,p_actor_id,p_key,v_hash,(p_payload->>'paid_at')::timestamptz,p_payload->>'currency',v_amount,p_payload)
  returning id into v_payment_id;
  for v_row in select value as item from jsonb_array_elements(p_payload->'allocations') loop
    insert into public.credit_payment_allocations(store_id,payment_id,obligation_id,moratory,compensatory,principal,days_late)
    values(p_store_id,v_payment_id,(v_row.item->>'obligation_id')::uuid,(v_row.item->>'moratory')::numeric,
      (v_row.item->>'compensatory')::numeric,(v_row.item->>'principal')::numeric,(v_row.item->>'days_late')::integer);
    update public.credit_obligations set principal_balance=0,compensatory_balance=0,moratory_paid=moratory_paid+(v_row.item->>'moratory')::numeric,status='paid'
      where id=(v_row.item->>'obligation_id')::uuid and store_id=p_store_id;
    v_principal_paid := v_principal_paid + (v_row.item->>'principal')::numeric;
  end loop;
  update public.customers set credit_used=credit_used-v_principal_paid where id=p_customer_id and store_id=p_store_id;
  return v_payment_id;
end;
$$;

revoke all on function public.update_customer_credit_terms(uuid,uuid,uuid,jsonb) from public,anon,authenticated;
revoke all on function public.set_customer_credit_status(uuid,uuid,uuid,text) from public,anon,authenticated;
revoke all on function public.create_credit_sale(uuid,uuid,uuid,uuid,jsonb) from public,anon,authenticated;
revoke all on function public.record_credit_payment(uuid,uuid,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.update_customer_credit_terms(uuid,uuid,uuid,jsonb) to service_role;
grant execute on function public.set_customer_credit_status(uuid,uuid,uuid,text) to service_role;
grant execute on function public.create_credit_sale(uuid,uuid,uuid,uuid,jsonb) to service_role;
grant execute on function public.record_credit_payment(uuid,uuid,uuid,uuid,jsonb) to service_role;
