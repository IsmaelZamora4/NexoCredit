-- Archivo auxiliar para ejecución manual; no constituye otra migración.
-- Copia transaccional íntegra de 20261126050000_notification_center_2.sql.
BEGIN;

-- Amplía el centro existente con cambios de perfil, clientes, catálogo y membresías.
-- Cada evento relacional se inserta dentro de la misma transacción que su mutación.

alter table public.user_notifications
  alter column store_id drop not null,
  add column entity_label text;

alter table public.user_notifications
  drop constraint user_notifications_recipient_role_check,
  add constraint user_notifications_recipient_role_check
    check (recipient_role in ('super_admin', 'store_admin', 'customer', 'profile')),
  drop constraint user_notifications_event_type_check,
  add constraint user_notifications_event_type_check
    check (event_type in (
      'store_created', 'store_updated', 'store_status_changed', 'membership_changed',
      'customer_linked', 'customer_created', 'customer_updated', 'customer_status_changed',
      'catalog_item_created', 'catalog_item_updated', 'catalog_item_status_changed',
      'profile_name_updated', 'profile_avatar_updated', 'profile_avatar_removed', 'profile_email_change_requested',
      'profile_email_changed', 'profile_password_updated',
      'credit_sale', 'payment', 'account_cut', 'due_soon', 'due_today', 'overdue'
    )),
  drop constraint user_notifications_customer_event_check,
  add constraint user_notifications_customer_event_check check (
    event_type not in (
      'customer_linked', 'customer_created', 'customer_updated', 'customer_status_changed',
      'credit_sale', 'payment', 'account_cut', 'due_soon', 'due_today', 'overdue'
    ) or customer_id is not null
  ),
  add constraint user_notifications_profile_scope_check check (
    recipient_role <> 'profile' or (store_id is null and customer_id is null)
  );

drop policy user_notifications_select_recipient on public.user_notifications;
create policy user_notifications_select_recipient
  on public.user_notifications for select to authenticated
  using (
    recipient_id = (select auth.uid())
    and exists (
      select 1 from public.profiles as profile
      where profile.id = (select auth.uid()) and profile.status = 'active'
    )
    and (
      (recipient_role = 'profile' and store_id is null and customer_id is null)
      or (recipient_role = 'super_admin' and (select private.is_super_admin()))
      or (recipient_role = 'store_admin' and (select private.has_store_role(store_id, 'store_admin')))
      or (
        recipient_role = 'customer' and customer_id is not null
        and (select private.is_linked_customer(customer_id))
        and exists (
          select 1 from public.customers as customer
          join public.stores as store on store.id = customer.store_id
          where customer.store_id = user_notifications.store_id
            and customer.id = user_notifications.customer_id
            and customer.status = 'active' and store.status = 'active'
        )
      )
    )
  );

drop policy user_notifications_update_read_state on public.user_notifications;
create policy user_notifications_update_read_state
  on public.user_notifications for update to authenticated
  using (
    recipient_id = (select auth.uid())
    and read_at is null and resolved_at is null
    and exists (
      select 1 from public.profiles as profile
      where profile.id = (select auth.uid()) and profile.status = 'active'
    )
    and (
      (recipient_role = 'profile' and store_id is null and customer_id is null)
      or (recipient_role = 'super_admin' and (select private.is_super_admin()))
      or (recipient_role = 'store_admin' and (select private.has_store_role(store_id, 'store_admin')))
      or (
        recipient_role = 'customer' and customer_id is not null
        and (select private.is_linked_customer(customer_id))
        and exists (
          select 1 from public.customers as customer
          join public.stores as store on store.id = customer.store_id
          where customer.store_id = user_notifications.store_id
            and customer.id = user_notifications.customer_id
            and customer.status = 'active' and store.status = 'active'
        )
      )
    )
  )
  with check (
    recipient_id = (select auth.uid()) and read_at is not null
    and exists (
      select 1 from public.profiles as profile
      where profile.id = (select auth.uid()) and profile.status = 'active'
    )
    and (
      (recipient_role = 'profile' and store_id is null and customer_id is null)
      or (recipient_role = 'super_admin' and (select private.is_super_admin()))
      or (recipient_role = 'store_admin' and (select private.has_store_role(store_id, 'store_admin')))
      or (
        recipient_role = 'customer' and customer_id is not null
        and (select private.is_linked_customer(customer_id))
        and exists (
          select 1 from public.customers as customer
          join public.stores as store on store.id = customer.store_id
          where customer.store_id = user_notifications.store_id
            and customer.id = user_notifications.customer_id
            and customer.status = 'active' and store.status = 'active'
        )
      )
    )
  );

create function private.capture_profile_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event_type text;
begin
  if new.full_name is distinct from old.full_name then
    v_event_type := 'profile_name_updated';
  elsif new.avatar_path is distinct from old.avatar_path then
    v_event_type := case when new.avatar_path is null then 'profile_avatar_removed' else 'profile_avatar_updated' end;
  else
    return new;
  end if;

  perform private.enqueue_user_notification(
    new.id, 'profile', null, null, v_event_type, new.id,
    v_event_type || ':' || new.id::text || ':' || new.updated_at::text
  );
  return new;
end;
$$;

create trigger profiles_user_notifications
  after update of full_name, avatar_path on public.profiles
  for each row execute function private.capture_profile_notification();

create function private.capture_auth_profile_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event_type text;
begin
  if new.email_change is distinct from old.email_change and coalesce(new.email_change, '') <> '' then
    v_event_type := 'profile_email_change_requested';
  elsif new.email is distinct from old.email then
    v_event_type := 'profile_email_changed';
  elsif new.encrypted_password is distinct from old.encrypted_password then
    v_event_type := 'profile_password_updated';
  else
    return new;
  end if;

  perform private.enqueue_user_notification(
    new.id, 'profile', null, null, v_event_type, new.id,
    v_event_type || ':' || new.id::text || ':' || new.updated_at::text
  );
  return new;
end;
$$;

create trigger auth_users_profile_notifications
  after update of email, email_change, encrypted_password on auth.users
  for each row execute function private.capture_auth_profile_notification();

create function private.capture_store_info_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := coalesce((select auth.uid()), nullif(current_setting('nexocredit.actor_id', true), '')::uuid);
  v_recipient_id uuid;
begin
  if new.status is distinct from old.status
    or (new.name, new.slug, new.legal_name, new.tax_id) is not distinct from (old.name, old.slug, old.legal_name, old.tax_id) then
    return new;
  end if;

  for v_recipient_id in
    select role.user_id from public.platform_roles as role
    join public.profiles as profile on profile.id = role.user_id and profile.status = 'active'
    where role.role = 'super_admin' and role.status = 'active'
      and role.user_id is distinct from v_actor_id
  loop
    perform private.enqueue_user_notification(
      v_recipient_id, 'super_admin', new.id, null, 'store_updated', new.id,
      'store_updated:' || new.id::text || ':' || new.updated_at::text
    );
  end loop;
  return new;
end;
$$;

create trigger stores_info_user_notifications
  after update of name, slug, legal_name, tax_id on public.stores
  for each row execute function private.capture_store_info_notification();

create function private.capture_membership_recipient_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role <> 'store_admin' or new.status <> 'active'
    or (tg_op = 'UPDATE' and old.role = new.role and old.status = new.status) then
    return new;
  end if;

  perform private.enqueue_user_notification(
    new.user_id, 'store_admin', new.store_id, null, 'membership_changed', new.id,
    'membership_changed:' || new.id::text || ':' || new.updated_at::text
  );
  return new;
end;
$$;

create trigger store_memberships_recipient_notification
  after insert or update on public.store_memberships
  for each row execute function private.capture_membership_recipient_notification();

create function private.capture_customer_link_recipient_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.enqueue_user_notification(
    new.auth_user_id, 'customer', new.store_id, new.customer_id, 'customer_linked', new.customer_id,
    'customer_linked:' || new.store_id::text || ':' || new.customer_id::text
  );
  return new;
end;
$$;

create trigger customer_auth_links_recipient_notification
  after insert on public.customer_auth_links
  for each row execute function private.capture_customer_link_recipient_notification();

create function private.capture_customer_catalog_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_recipient_id uuid;
  v_event_type text;
begin
  if tg_table_name = 'customers' then
    if tg_op = 'INSERT' then
      v_event_type := 'customer_created';
    elsif new.status is distinct from old.status then
      v_event_type := 'customer_status_changed';
    elsif (to_jsonb(new) - 'updated_at') is distinct from (to_jsonb(old) - 'updated_at') then
      v_event_type := 'customer_updated';
    else
      return new;
    end if;
    for v_recipient_id in
      select membership.user_id from public.store_memberships as membership
      join public.profiles as profile on profile.id = membership.user_id and profile.status = 'active'
      where membership.store_id = new.store_id and membership.role = 'store_admin' and membership.status = 'active'
    loop
      perform private.enqueue_user_notification(
        v_recipient_id, 'store_admin', new.store_id, new.id, v_event_type, new.id,
        v_event_type || ':' || new.id::text || ':' || new.updated_at::text
      );
    end loop;
  else
    if tg_op = 'INSERT' then
      v_event_type := 'catalog_item_created';
    elsif new.status is distinct from old.status then
      v_event_type := 'catalog_item_status_changed';
    elsif (to_jsonb(new) - 'updated_at') is distinct from (to_jsonb(old) - 'updated_at') then
      v_event_type := 'catalog_item_updated';
    else
      return new;
    end if;
    for v_recipient_id in
      select membership.user_id from public.store_memberships as membership
      join public.profiles as profile on profile.id = membership.user_id and profile.status = 'active'
      where membership.store_id = new.store_id and membership.role = 'store_admin' and membership.status = 'active'
    loop
      perform private.enqueue_user_notification(
        v_recipient_id, 'store_admin', new.store_id, null, v_event_type, new.id,
        v_event_type || ':' || new.id::text || ':' || new.updated_at::text
      );
      if tg_table_name = 'catalog_items' then
        update public.user_notifications
        set entity_label = new.name
        where recipient_id = v_recipient_id
          and notification_key = v_event_type || ':' || new.id::text || ':' || new.updated_at::text;
      end if;
    end loop;
  end if;
  return new;
end;
$$;

create trigger customers_user_notifications
  after insert or update on public.customers
  for each row execute function private.capture_customer_catalog_notification();
create trigger catalog_items_user_notifications
  after insert or update on public.catalog_items
  for each row execute function private.capture_customer_catalog_notification();

revoke all on function private.capture_profile_notification() from public, anon, authenticated;
revoke all on function private.capture_auth_profile_notification() from public, anon, authenticated;
revoke all on function private.capture_store_info_notification() from public, anon, authenticated;
revoke all on function private.capture_membership_recipient_notification() from public, anon, authenticated;
revoke all on function private.capture_customer_link_recipient_notification() from public, anon, authenticated;
revoke all on function private.capture_customer_catalog_notification() from public, anon, authenticated;

COMMIT;
