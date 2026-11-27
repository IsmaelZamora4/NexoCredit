-- Auxiliar para SQL Editor. No es una segunda migración versionada.
-- El contenido entre marcadores es idéntico al archivo validado.
-- La nota interna sobre BEGIN/COMMIT se refiere al migrator, no a este auxiliar.
BEGIN;

-- MIGRATION_CONTENT_START
-- NexoCredit: tenant y roles base. Ejecutar tras revisar en Supabase SQL Editor.
-- Todas las sentencias admiten transacción. No añadir BEGIN/COMMIT: el migrator de Supabase controla el límite transaccional.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete restrict,
  full_name text,
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_full_name_length check (full_name is null or char_length(btrim(full_name)) between 1 and 160)
);

create table public.stores (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 160),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  legal_name text check (legal_name is null or char_length(legal_name) between 1 and 200),
  tax_id text check (tax_id is null or char_length(tax_id) between 1 and 32),
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.platform_roles (
  user_id uuid not null references auth.users (id) on delete restrict,
  role text not null check (role in ('super_admin')),
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, role)
);

create table public.store_memberships (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores (id) on delete restrict,
  user_id uuid not null references auth.users (id) on delete restrict,
  role text not null check (role in ('store_admin', 'customer')),
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint store_memberships_store_user_key unique (store_id, user_id)
);

create index store_memberships_user_status_store_idx
  on public.store_memberships (user_id, status, store_id);
create index store_memberships_store_role_status_user_idx
  on public.store_memberships (store_id, role, status, user_id);

create function private.set_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at before update on public.profiles
for each row execute function private.set_updated_at();
create trigger stores_set_updated_at before update on public.stores
for each row execute function private.set_updated_at();
create trigger platform_roles_set_updated_at before update on public.platform_roles
for each row execute function private.set_updated_at();
create trigger store_memberships_set_updated_at before update on public.store_memberships
for each row execute function private.set_updated_at();

create function private.create_profile_for_auth_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    nullif(left(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name')), 160), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function private.set_updated_at() from public, anon, authenticated;
revoke all on function private.create_profile_for_auth_user() from public, anon, authenticated;
create trigger on_auth_user_created_create_profile after insert on auth.users
for each row execute function private.create_profile_for_auth_user();

-- Backfill cuenta preexistente. No modifica perfiles ya creados.
insert into public.profiles (id, full_name)
select users.id,
       nullif(left(btrim(coalesce(users.raw_user_meta_data ->> 'full_name', users.raw_user_meta_data ->> 'name')), 160), '')
from auth.users as users
on conflict (id) do nothing;

create function private.is_super_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select (select auth.uid()) is not null and exists (
    select 1
    from public.profiles as profile
    join public.platform_roles as platform_role on platform_role.user_id = profile.id
    where profile.id = (select auth.uid())
      and profile.status = 'active'
      and platform_role.role = 'super_admin'
      and platform_role.status = 'active'
  );
$$;

create function private.has_store_role(p_store_id uuid, p_role text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select (select auth.uid()) is not null
    and p_role in ('store_admin', 'customer')
    and exists (
      select 1
      from public.profiles as profile
      join public.stores as store on store.id = p_store_id
      join public.store_memberships as membership
        on membership.store_id = store.id and membership.user_id = profile.id
      where profile.id = (select auth.uid())
        and profile.status = 'active'
        and store.status = 'active'
        and membership.role = p_role
        and membership.status = 'active'
    );
$$;

create function private.is_active_member(p_store_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select (select auth.uid()) is not null and exists (
    select 1
    from public.profiles as profile
    join public.stores as store on store.id = p_store_id
    join public.store_memberships as membership
      on membership.store_id = store.id and membership.user_id = profile.id
    where profile.id = (select auth.uid())
      and profile.status = 'active'
      and store.status = 'active'
      and membership.status = 'active'
  );
$$;

revoke all on function private.is_super_admin() from public, anon, authenticated;
revoke all on function private.has_store_role(uuid, text) from public, anon, authenticated;
revoke all on function private.is_active_member(uuid) from public, anon, authenticated;
grant execute on function private.is_super_admin() to authenticated;
grant execute on function private.has_store_role(uuid, text) to authenticated;
grant execute on function private.is_active_member(uuid) to authenticated;

alter table public.profiles enable row level security;
alter table public.stores enable row level security;
alter table public.platform_roles enable row level security;
alter table public.store_memberships enable row level security;

revoke all on table public.profiles, public.stores, public.platform_roles, public.store_memberships
  from public, anon, authenticated;
grant select on table public.profiles, public.stores, public.platform_roles, public.store_memberships
  to authenticated;
grant update (full_name) on table public.profiles to authenticated;

create policy profiles_select_authorized on public.profiles for select to authenticated
using (
  (select auth.uid()) = id
  or (select private.is_super_admin())
  or (
    status = 'active'
    and exists (
      select 1
      from public.store_memberships as membership
      where membership.user_id = profiles.id
        and membership.role = 'customer'
        and (select private.has_store_role(membership.store_id, 'store_admin'))
    )
  )
);

create policy profiles_update_self_name on public.profiles for update to authenticated
using ((select auth.uid()) = id and status = 'active')
with check ((select auth.uid()) = id and status = 'active');

create policy stores_select_authorized on public.stores for select to authenticated
using ((select private.is_super_admin()) or (select private.is_active_member(id)));

create policy platform_roles_select_self_or_super_admin on public.platform_roles for select to authenticated
using (user_id = (select auth.uid()) or (select private.is_super_admin()));

create policy memberships_select_authorized on public.store_memberships for select to authenticated
using (
  user_id = (select auth.uid())
  or (select private.is_super_admin())
  or (role = 'customer' and (select private.has_store_role(store_id, 'store_admin')))
);

-- Las funciones públicas son RPCs acotadas; no asignan privilegios globales.
create function public.create_store(p_name text, p_slug text, p_legal_name text default null, p_tax_id text default null)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  new_store_id uuid;
begin
  if (select auth.uid()) is null or not (select private.is_super_admin()) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  insert into public.stores (name, slug, legal_name, tax_id)
  values (btrim(p_name), lower(btrim(p_slug)), nullif(btrim(p_legal_name), ''), nullif(btrim(p_tax_id), ''))
  returning id into new_store_id;
  return new_store_id;
end;
$$;

create function public.update_store(
  p_store_id uuid, p_name text, p_slug text, p_legal_name text, p_tax_id text, p_status text
)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not (select private.is_super_admin()) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  update public.stores
  set name = btrim(p_name), slug = lower(btrim(p_slug)),
      legal_name = nullif(btrim(p_legal_name), ''), tax_id = nullif(btrim(p_tax_id), ''),
      status = p_status
  where id = p_store_id;
  if not found then
    raise exception 'store not found' using errcode = 'P0002';
  end if;
end;
$$;

create function public.set_store_membership(
  p_store_id uuid, p_user_id uuid, p_role text, p_status text default 'active'
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  actor_is_super_admin boolean;
  membership_id uuid;
begin
  if (select auth.uid()) is null or p_user_id = (select auth.uid()) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if p_role not in ('store_admin', 'customer') then
    raise exception 'invalid store role' using errcode = '23514';
  end if;

  actor_is_super_admin := (select private.is_super_admin());
  if not actor_is_super_admin then
    if p_role <> 'customer' or not (select private.has_store_role(p_store_id, 'store_admin')) then
      raise exception 'not authorized' using errcode = '42501';
    end if;
    if exists (
      select 1 from public.store_memberships as existing_membership
      where existing_membership.store_id = p_store_id
        and existing_membership.user_id = p_user_id
        and existing_membership.role <> 'customer'
    ) then
      raise exception 'cannot modify administrative membership' using errcode = '42501';
    end if;
  end if;

  insert into public.store_memberships as current_membership (store_id, user_id, role, status)
  values (p_store_id, p_user_id, p_role, p_status)
  on conflict (store_id, user_id) do update
    set role = excluded.role, status = excluded.status
    where actor_is_super_admin or current_membership.role = 'customer'
  returning current_membership.id into membership_id;
  if membership_id is null then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  return membership_id;
end;
$$;

revoke all on function public.create_store(text, text, text, text) from public, anon, authenticated;
revoke all on function public.update_store(uuid, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.set_store_membership(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.create_store(text, text, text, text) to authenticated;
grant execute on function public.update_store(uuid, text, text, text, text, text) to authenticated;
grant execute on function public.set_store_membership(uuid, uuid, text, text) to authenticated;


-- MIGRATION_CONTENT_END

COMMIT;
