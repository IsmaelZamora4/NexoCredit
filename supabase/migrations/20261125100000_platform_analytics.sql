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
