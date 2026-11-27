BEGIN;

-- Aplicación manual consolidada en orden de dependencia.
-- No es una segunda migración; el historial se sincroniza aparte.

-- >>> Fuente íntegra: supabase/migrations/20261125061311_business_management.sql
-- Fases 08–09: clientes comerciales y catálogo por establecimiento.
-- Las tasas se almacenan como datos pactados; aquí no se implementa cálculo financiero.

create extension if not exists pgcrypto with schema extensions;

do $$
declare
  v_schema name;
begin
  select namespace.nspname into v_schema
  from pg_catalog.pg_extension as extension
  join pg_catalog.pg_namespace as namespace on namespace.oid = extension.extnamespace
  where extension.extname = 'pgcrypto';

  if v_schema is distinct from 'extensions' then
    alter extension pgcrypto set schema extensions;
  end if;
end;
$$;

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores (id) on delete restrict,
  given_names text not null check (char_length(btrim(given_names)) between 1 and 160),
  family_names text not null check (char_length(btrim(family_names)) between 1 and 160),
  identity_document_type text not null check (char_length(btrim(identity_document_type)) between 1 and 80),
  identity_document_number text not null check (char_length(btrim(identity_document_number)) between 1 and 80),
  email text check (email is null or char_length(email) <= 254),
  phone text check (phone is null or char_length(phone) <= 80),
  address text check (address is null or char_length(address) <= 500),
  credit_currency text not null default 'PEN' check (credit_currency ~ '^[A-Z]{3}$'),
  credit_limit numeric(14, 2) not null check (credit_limit >= 0),
  compensatory_rate_type text not null check (compensatory_rate_type in ('nominal', 'effective')),
  compensatory_rate numeric(18, 9) not null check (compensatory_rate >= 0),
  compensatory_rate_period text check (compensatory_rate_period is null or char_length(compensatory_rate_period) <= 120),
  capitalization_frequency text check (capitalization_frequency is null or char_length(capitalization_frequency) <= 120),
  moratory_rate_type text not null check (moratory_rate_type in ('nominal', 'effective')),
  moratory_rate numeric(18, 9) not null check (moratory_rate >= 0),
  moratory_rate_period text check (moratory_rate_period is null or char_length(moratory_rate_period) <= 120),
  moratory_parameters text check (moratory_parameters is null or char_length(moratory_parameters) <= 1000),
  max_installments integer check (max_installments is null or max_installments > 0),
  cutoff_day smallint check (cutoff_day is null or cutoff_day between 1 and 31),
  payment_day smallint check (payment_day is null or payment_day between 1 and 31),
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint customers_store_identity_key unique (store_id, identity_document_type, identity_document_number),
  constraint customers_store_id_key unique (store_id, id)
);

create index customers_store_status_created_idx
  on public.customers (store_id, status, created_at desc, id);

create table public.catalog_items (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores (id) on delete restrict,
  name text not null check (char_length(btrim(name)) between 1 and 160),
  item_type text not null check (item_type in ('product', 'service')),
  brand text check (brand is null or char_length(brand) <= 160),
  supplier text check (supplier is null or char_length(supplier) <= 200),
  description text check (description is null or char_length(description) <= 2000),
  unit_of_measure text not null check (char_length(btrim(unit_of_measure)) between 1 and 80),
  cash_price numeric(14, 2) not null check (cash_price >= 0),
  credit_list_price numeric(14, 2) not null check (credit_list_price >= 0),
  allows_month_end boolean not null default false,
  allows_installments boolean not null default false,
  image_path text check (image_path is null or char_length(image_path) <= 512),
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint catalog_items_store_id_key unique (store_id, id),
  constraint catalog_items_sale_mode_check check (allows_month_end or allows_installments)
);

create index catalog_items_store_status_type_created_idx
  on public.catalog_items (store_id, status, item_type, created_at desc, id);

create table public.customer_auth_links (
  store_id uuid not null,
  customer_id uuid not null,
  auth_user_id uuid not null references auth.users (id) on delete restrict,
  linked_at timestamptz not null default now(),
  primary key (store_id, customer_id),
  constraint customer_auth_links_store_user_key unique (store_id, auth_user_id),
  constraint customer_auth_links_customer_fkey
    foreign key (store_id, customer_id) references public.customers (store_id, id) on delete restrict
);

create index customer_auth_links_user_idx on public.customer_auth_links (auth_user_id, store_id);

create table public.customer_link_claims (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  customer_id uuid not null,
  token_hash text not null unique check (token_hash ~ '^[a-f0-9]{64}$'),
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  redeemed_at timestamptz,
  invalidated_at timestamptz,
  constraint customer_link_claims_expiry_check check (expires_at > created_at),
  constraint customer_link_claims_customer_fkey
    foreign key (store_id, customer_id) references public.customers (store_id, id) on delete restrict
);

create index customer_link_claims_customer_idx
  on public.customer_link_claims (store_id, customer_id, expires_at)
  where redeemed_at is null and invalidated_at is null;

create trigger customers_set_updated_at before update on public.customers
for each row execute function private.set_updated_at();
create trigger catalog_items_set_updated_at before update on public.catalog_items
for each row execute function private.set_updated_at();

alter table public.customers enable row level security;
alter table public.catalog_items enable row level security;
alter table public.customer_auth_links enable row level security;
alter table public.customer_link_claims enable row level security;

revoke all on table public.customers, public.catalog_items, public.customer_auth_links, public.customer_link_claims
  from public, anon, authenticated;
grant select, insert, update on table public.customers to authenticated;
grant select, insert, update on table public.catalog_items to authenticated;
grant select on table public.customer_auth_links to authenticated;

create function private.is_linked_customer(p_customer_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select (select auth.uid()) is not null and exists (
    select 1 from public.customer_auth_links as account_link
    where account_link.customer_id = p_customer_id
      and account_link.auth_user_id = (select auth.uid())
  );
$$;

revoke all on function private.is_linked_customer(uuid) from public, anon, authenticated;
grant execute on function private.is_linked_customer(uuid) to authenticated;

create policy customers_select_store_admin_or_linked_customer
  on public.customers for select to authenticated
  using (
    (select private.has_store_role(store_id, 'store_admin'))
    or (
      status = 'active'
      and (select private.has_store_role(store_id, 'customer'))
      and (select private.is_linked_customer(id))
    )
  );

create policy customers_insert_store_admin
  on public.customers for insert to authenticated
  with check ((select private.has_store_role(store_id, 'store_admin')));

create policy customers_update_store_admin
  on public.customers for update to authenticated
  using ((select private.has_store_role(store_id, 'store_admin')))
  with check ((select private.has_store_role(store_id, 'store_admin')));

create policy catalog_items_select_store_admin
  on public.catalog_items for select to authenticated
  using ((select private.has_store_role(store_id, 'store_admin')));

create policy catalog_items_insert_store_admin
  on public.catalog_items for insert to authenticated
  with check ((select private.has_store_role(store_id, 'store_admin')));

create policy catalog_items_update_store_admin
  on public.catalog_items for update to authenticated
  using ((select private.has_store_role(store_id, 'store_admin')))
  with check ((select private.has_store_role(store_id, 'store_admin')));

create policy customer_auth_links_select_authorized
  on public.customer_auth_links for select to authenticated
  using (
    auth_user_id = (select auth.uid())
    or (select private.has_store_role(store_id, 'store_admin'))
  );

create function public.create_customer_link_token(p_customer_id uuid)
returns table (token text, expires_at timestamptz)
language plpgsql security definer set search_path = ''
as $$
declare
  v_store_id uuid;
  v_token text;
  v_expires_at timestamptz := now() + interval '24 hours';
begin
  if (select auth.uid()) is null then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;

  select customer.store_id into v_store_id
  from public.customers as customer
  where customer.id = p_customer_id and customer.status = 'active'
  for update;

  if not found or not private.has_store_role(v_store_id, 'store_admin') then
    raise exception 'No se pudo generar el código de vinculación.' using errcode = '42501';
  end if;

  if exists (
    select 1 from public.customer_auth_links as account_link
    where account_link.store_id = v_store_id and account_link.customer_id = p_customer_id
  ) then
    raise exception 'El cliente ya tiene una cuenta vinculada.' using errcode = '23505';
  end if;

  update public.customer_link_claims as claim
  set invalidated_at = now()
  where claim.store_id = v_store_id
    and claim.customer_id = p_customer_id
    and claim.redeemed_at is null
    and claim.invalidated_at is null;

  v_token := pg_catalog.encode(extensions.gen_random_bytes(32), 'hex');

  insert into public.customer_link_claims (store_id, customer_id, token_hash, created_by, expires_at)
  values (
    v_store_id,
    p_customer_id,
    pg_catalog.encode(extensions.digest(pg_catalog.convert_to(v_token, 'UTF8'), 'sha256'), 'hex'),
    (select auth.uid()),
    v_expires_at
  );

  return query select v_token, v_expires_at;
end;
$$;

create function public.claim_customer_link(p_token text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_customer_id uuid;
  v_store_id uuid;
  v_existing_role text;
  v_existing_status text;
  v_has_membership boolean := false;
begin
  if v_user_id is null or p_token is null or p_token !~ '^[a-f0-9]{64}$' then
    raise exception 'El código de vinculación no es válido o venció.' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.profiles as profile
    where profile.id = v_user_id and profile.status = 'active'
  ) then
    raise exception 'El código de vinculación no es válido o venció.' using errcode = '42501';
  end if;

  select claim.customer_id, claim.store_id into v_customer_id, v_store_id
  from public.customer_link_claims as claim
  where claim.token_hash = pg_catalog.encode(
      extensions.digest(pg_catalog.convert_to(p_token, 'UTF8'), 'sha256'),
      'hex'
    )
    and claim.expires_at > now()
    and claim.redeemed_at is null
    and claim.invalidated_at is null
  for update;

  if not found or not exists (
    select 1 from public.customers as customer
    join public.stores as store on store.id = customer.store_id
    where customer.id = v_customer_id
      and customer.store_id = v_store_id
      and customer.status = 'active'
      and store.status = 'active'
  ) then
    raise exception 'El código de vinculación no es válido o venció.' using errcode = '42501';
  end if;

  if exists (
    select 1 from public.customer_auth_links as account_link
    where account_link.store_id = v_store_id and account_link.customer_id = v_customer_id
  ) then
    raise exception 'El código de vinculación no es válido o venció.' using errcode = '42501';
  end if;

  select membership.role, membership.status into v_existing_role, v_existing_status
  from public.store_memberships as membership
  where membership.store_id = v_store_id and membership.user_id = v_user_id
  for update;

  v_has_membership := found;
  if v_has_membership and (v_existing_role <> 'customer' or v_existing_status <> 'active') then
    raise exception 'El código de vinculación no es válido o venció.' using errcode = '42501';
  end if;

  insert into public.customer_auth_links (store_id, customer_id, auth_user_id)
  values (v_store_id, v_customer_id, v_user_id);

  if not v_has_membership then
    insert into public.store_memberships (store_id, user_id, role, status)
    values (v_store_id, v_user_id, 'customer', 'active');
  end if;

  update public.customer_link_claims as claim
  set redeemed_at = now()
  where claim.token_hash = pg_catalog.encode(
      extensions.digest(pg_catalog.convert_to(p_token, 'UTF8'), 'sha256'),
      'hex'
    );
end;
$$;

revoke all on function public.create_customer_link_token(uuid) from public, anon, authenticated;
revoke all on function public.claim_customer_link(text) from public, anon, authenticated;
grant execute on function public.create_customer_link_token(uuid) to authenticated;
grant execute on function public.claim_customer_link(text) to authenticated;

do $$
declare
  v_bucket storage.buckets%rowtype;
begin
  select * into v_bucket from storage.buckets where id = 'nexocredit-catalog';
  if not found then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('nexocredit-catalog', 'nexocredit-catalog', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']);
  elsif v_bucket.public
     or v_bucket.file_size_limit <> 5242880
     or v_bucket.allowed_mime_types is distinct from array['image/jpeg', 'image/png', 'image/webp'] then
    raise exception 'El bucket nexocredit-catalog existe con una configuración incompatible.';
  end if;
end;
$$;

create policy nexocredit_catalog_select_store_admin on storage.objects
for select to authenticated
using (
  bucket_id = 'nexocredit-catalog'
  and exists (
    select 1 from public.stores as store
    where store.id::text = (storage.foldername(name))[1]
      and (select private.has_store_role(store.id, 'store_admin'))
  )
);

create policy nexocredit_catalog_insert_store_admin on storage.objects
for insert to authenticated
with check (
  bucket_id = 'nexocredit-catalog'
  and exists (
    select 1 from public.stores as store
    where store.id::text = (storage.foldername(name))[1]
      and (select private.has_store_role(store.id, 'store_admin'))
  )
);

create policy nexocredit_catalog_delete_store_admin on storage.objects
for delete to authenticated
using (
  bucket_id = 'nexocredit-catalog'
  and exists (
    select 1 from public.stores as store
    where store.id::text = (storage.foldername(name))[1]
      and (select private.has_store_role(store.id, 'store_admin'))
  )
);
-- <<< Fin de fuente: supabase/migrations/20261125061311_business_management.sql

-- >>> Fuente íntegra: supabase/migrations/20261125090000_financial_operations.sql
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
-- <<< Fin de fuente: supabase/migrations/20261125090000_financial_operations.sql

-- >>> Fuente íntegra: supabase/migrations/20261125100000_platform_analytics.sql
-- Fases 13–14: conteos globales mínimos para el panel Super Admin.

create or replace function public.get_platform_analytics()
returns table (
  stores_total bigint,
  stores_active bigint,
  stores_inactive bigint,
  admins_active bigint,
  customers_registered bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (select private.is_super_admin()) then
    raise exception 'No tienes permiso para consultar los indicadores de plataforma.' using errcode = '42501';
  end if;

  return query
  select
    (select count(*) from public.stores),
    (select count(*) from public.stores where status = 'active'),
    (select count(*) from public.stores where status = 'inactive'),
    (select count(distinct membership.user_id)
      from public.store_memberships as membership
      join public.profiles as profile on profile.id = membership.user_id
      join public.stores as store on store.id = membership.store_id
      where membership.role = 'store_admin' and membership.status = 'active'
        and profile.status = 'active' and store.status = 'active'),
    (select count(*) from public.customers);
end;
$$;

revoke all on function public.get_platform_analytics() from public, anon, authenticated;
grant execute on function public.get_platform_analytics() to authenticated;
-- <<< Fin de fuente: supabase/migrations/20261125100000_platform_analytics.sql

COMMIT;
