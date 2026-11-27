BEGIN;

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

COMMIT;
