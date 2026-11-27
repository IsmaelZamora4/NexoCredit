BEGIN;
-- Archivo auxiliar de aplicación manual; no es una segunda migración.
-- Fuente canónica: supabase/migrations/20261126010000_notifications_center.sql.
-- No aplicado en Supabase remoto; sincronizar el historial por separado tras su verificación.

-- Centro de notificaciones por destinatario. No sustituye operation_audit_log.
create table public.user_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references auth.users(id) on delete cascade,
  recipient_role text not null check (recipient_role in ('super_admin', 'store_admin', 'customer')),
  store_id uuid not null references public.stores(id) on delete restrict,
  customer_id uuid,
  event_type text not null check (event_type in (
    'store_created', 'store_status_changed', 'membership_changed', 'customer_linked', 'credit_sale', 'payment', 'account_cut',
    'due_soon', 'due_today', 'overdue'
  )),
  entity_id uuid not null,
  notification_key text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  resolved_at timestamptz,
  constraint user_notifications_store_customer_fkey
    foreign key (store_id, customer_id) references public.customers(store_id, id) on delete restrict,
  constraint user_notifications_customer_event_check check (
    event_type not in ('customer_linked', 'credit_sale', 'payment', 'account_cut', 'due_soon', 'due_today', 'overdue')
    or customer_id is not null
  ),
  constraint user_notifications_recipient_key unique (recipient_id, notification_key)
);

create index user_notifications_recipient_recent_idx
  on public.user_notifications(recipient_id, created_at desc, id desc);
create index user_notifications_unread_idx
  on public.user_notifications(recipient_id, created_at desc)
  where read_at is null and resolved_at is null;
create index user_notifications_store_customer_idx
  on public.user_notifications(store_id, customer_id, event_type);

alter table public.user_notifications enable row level security;
revoke all on public.user_notifications from public, anon, authenticated;
grant select on public.user_notifications to authenticated;
grant update (read_at) on public.user_notifications to authenticated;

create policy user_notifications_select_recipient
  on public.user_notifications for select to authenticated
  using (
    recipient_id = (select auth.uid())
    and exists (
      select 1 from public.profiles as profile
      where profile.id = (select auth.uid()) and profile.status = 'active'
    )
    and (
      (recipient_role = 'super_admin' and (select private.is_super_admin()))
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

create policy user_notifications_update_read_state
  on public.user_notifications for update to authenticated
  using (
    recipient_id = (select auth.uid())
    and read_at is null
    and resolved_at is null
    and exists (
      select 1 from public.profiles as profile
      where profile.id = (select auth.uid()) and profile.status = 'active'
    )
    and (
      (recipient_role = 'super_admin' and (select private.is_super_admin()))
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
    recipient_id = (select auth.uid())
    and exists (
      select 1 from public.profiles as profile
      where profile.id = (select auth.uid()) and profile.status = 'active'
    )
    and (
      (recipient_role = 'super_admin' and (select private.is_super_admin()))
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
    and read_at is not null
  );

create function private.enqueue_user_notification(
  p_recipient_id uuid,
  p_recipient_role text,
  p_store_id uuid,
  p_customer_id uuid,
  p_event_type text,
  p_entity_id uuid,
  p_notification_key text
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.user_notifications(recipient_id, recipient_role, store_id, customer_id, event_type, entity_id, notification_key)
  values (p_recipient_id, p_recipient_role, p_store_id, p_customer_id, p_event_type, p_entity_id, p_notification_key)
  on conflict (recipient_id, notification_key) do nothing;
$$;

create function private.capture_user_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store_id uuid;
  v_customer_id uuid;
  v_entity_id uuid;
  v_actor_id uuid;
  v_event_type text;
  v_notification_key text;
  v_recipient_id uuid;
begin
  v_actor_id := coalesce(
    (select auth.uid()),
    nullif(current_setting('nexocredit.actor_id', true), '')::uuid
  );

  if tg_table_name = 'stores' then
    if tg_op = 'UPDATE' and old.status = new.status then return new; end if;
    v_store_id := new.id;
    v_entity_id := new.id;
    v_event_type := case when tg_op = 'INSERT' then 'store_created' else 'store_status_changed' end;
    v_notification_key := v_event_type || ':' || new.id::text || ':' || new.updated_at::text;
    for v_recipient_id in
      select role.user_id
      from public.platform_roles as role
      join public.profiles as profile on profile.id = role.user_id and profile.status = 'active'
      where role.role = 'super_admin' and role.status = 'active'
        and role.user_id is distinct from v_actor_id
    loop
      perform private.enqueue_user_notification(v_recipient_id, 'super_admin', v_store_id, null, v_event_type, v_entity_id, v_notification_key);
    end loop;
    return new;
  end if;

  if tg_table_name = 'store_memberships' then
    if (tg_op = 'INSERT' and (new.role <> 'store_admin' or new.status <> 'active'))
       or (tg_op = 'UPDATE' and (old.role <> 'store_admin' and new.role <> 'store_admin'))
       or (tg_op = 'UPDATE' and old.role = new.role and old.status = new.status) then
      return new;
    end if;
    v_store_id := new.store_id;
    v_entity_id := new.id;
    v_event_type := 'membership_changed';
    v_notification_key := 'membership_changed:' || new.id::text || ':' || new.updated_at::text;
    for v_recipient_id in
      select role.user_id
      from public.platform_roles as role
      join public.profiles as profile on profile.id = role.user_id and profile.status = 'active'
      where role.role = 'super_admin' and role.status = 'active'
        and role.user_id is distinct from v_actor_id
    loop
      perform private.enqueue_user_notification(v_recipient_id, 'super_admin', v_store_id, null, v_event_type, v_entity_id, v_notification_key);
    end loop;
    return new;
  end if;

  if tg_table_name = 'customer_auth_links' then
    v_store_id := new.store_id;
    v_customer_id := new.customer_id;
    v_entity_id := new.customer_id;
    v_event_type := 'customer_linked';
    v_notification_key := 'customer_linked:' || new.store_id::text || ':' || new.customer_id::text;
  elsif tg_table_name = 'credit_sales' then
    v_store_id := new.store_id;
    v_customer_id := new.customer_id;
    v_entity_id := new.id;
    v_event_type := 'credit_sale';
    v_notification_key := 'credit_sale:' || new.id::text;
    v_actor_id := coalesce(v_actor_id, new.created_by);
  elsif tg_table_name = 'credit_payments' then
    v_store_id := new.store_id;
    v_customer_id := new.customer_id;
    v_entity_id := new.id;
    v_event_type := 'payment';
    v_notification_key := 'payment:' || new.id::text;
    v_actor_id := coalesce(v_actor_id, new.received_by);
  elsif tg_table_name = 'account_cuts' then
    v_store_id := new.store_id;
    v_customer_id := new.customer_id;
    v_entity_id := new.id;
    v_event_type := 'account_cut';
    v_notification_key := 'account_cut:' || new.id::text;
    v_actor_id := coalesce(v_actor_id, new.generated_by);
  else
    return new;
  end if;

  for v_recipient_id in
    select membership.user_id
    from public.store_memberships as membership
    join public.profiles as profile on profile.id = membership.user_id and profile.status = 'active'
    where membership.store_id = v_store_id and membership.role = 'store_admin' and membership.status = 'active'
      and membership.user_id is distinct from v_actor_id
  loop
    perform private.enqueue_user_notification(v_recipient_id, 'store_admin', v_store_id, v_customer_id, v_event_type, v_entity_id, v_notification_key);
  end loop;

  if v_event_type in ('credit_sale', 'payment', 'account_cut') then
    for v_recipient_id in
      select link.auth_user_id
      from public.customer_auth_links as link
      join public.profiles as profile on profile.id = link.auth_user_id and profile.status = 'active'
      where link.store_id = v_store_id and link.customer_id = v_customer_id
    loop
      perform private.enqueue_user_notification(v_recipient_id, 'customer', v_store_id, v_customer_id, v_event_type, v_entity_id, v_notification_key);
    end loop;
  end if;
  return new;
end;
$$;

create trigger stores_user_notifications after insert or update of status on public.stores
for each row execute function private.capture_user_notification();
create trigger store_memberships_user_notifications after insert or update on public.store_memberships
for each row execute function private.capture_user_notification();
create trigger customer_auth_links_user_notifications after insert on public.customer_auth_links
for each row execute function private.capture_user_notification();
create trigger credit_sales_user_notifications after insert on public.credit_sales
for each row execute function private.capture_user_notification();
create trigger credit_payments_user_notifications after insert on public.credit_payments
for each row execute function private.capture_user_notification();
create trigger account_cuts_user_notifications after insert on public.account_cuts
for each row execute function private.capture_user_notification();

create function public.refresh_my_due_notifications()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_today date := (now() at time zone 'America/Lima')::date;
begin
  if v_user_id is null or not exists (
    select 1 from public.profiles as profile where profile.id = v_user_id and profile.status = 'active'
  ) then
    raise exception 'Se requiere una cuenta activa.' using errcode = '42501';
  end if;

  update public.user_notifications as notification
  set resolved_at = now()
  where notification.recipient_id = v_user_id
    and notification.event_type in ('due_soon', 'due_today', 'overdue')
    and notification.resolved_at is null
    and not exists (
      select 1
      from public.credit_obligations as obligation
      join public.stores as store on store.id = obligation.store_id and store.status = 'active'
      join public.customers as customer on customer.store_id = obligation.store_id
        and customer.id = obligation.customer_id and customer.status = 'active'
      where obligation.id = notification.entity_id
        and obligation.store_id = notification.store_id
        and obligation.customer_id = notification.customer_id
        and obligation.status = 'open'
        and obligation.principal_balance + obligation.compensatory_balance > 0
        and case
          when obligation.due_date < v_today then 'overdue'
          when obligation.due_date = v_today then 'due_today'
          when obligation.due_date <= v_today + 3 then 'due_soon'
          else null
        end = notification.event_type
    );

  insert into public.user_notifications(recipient_id, recipient_role, store_id, customer_id, event_type, entity_id, notification_key)
  select v_user_id, 'store_admin', obligation.store_id, obligation.customer_id,
    case
      when obligation.due_date < v_today then 'overdue'
      when obligation.due_date = v_today then 'due_today'
      else 'due_soon'
    end,
    obligation.id,
    (case
      when obligation.due_date < v_today then 'overdue'
      when obligation.due_date = v_today then 'due_today'
      else 'due_soon'
    end) || ':' || obligation.id::text
  from public.credit_obligations as obligation
  join public.store_memberships as membership on membership.store_id = obligation.store_id
    and membership.user_id = v_user_id and membership.role = 'store_admin' and membership.status = 'active'
  join public.stores as store on store.id = obligation.store_id and store.status = 'active'
  join public.customers as customer on customer.store_id = obligation.store_id
    and customer.id = obligation.customer_id and customer.status = 'active'
  where obligation.status = 'open'
    and obligation.principal_balance + obligation.compensatory_balance > 0
    and case
      when obligation.due_date < v_today then 'overdue'
      when obligation.due_date = v_today then 'due_today'
      when obligation.due_date <= v_today + 3 then 'due_soon'
      else null
    end is not null
  union
  select v_user_id, 'customer', obligation.store_id, obligation.customer_id,
    case
      when obligation.due_date < v_today then 'overdue'
      when obligation.due_date = v_today then 'due_today'
      else 'due_soon'
    end,
    obligation.id,
    (case
      when obligation.due_date < v_today then 'overdue'
      when obligation.due_date = v_today then 'due_today'
      else 'due_soon'
    end) || ':' || obligation.id::text
  from public.customer_auth_links as link
  join public.credit_obligations as obligation on obligation.store_id = link.store_id and obligation.customer_id = link.customer_id
  join public.stores as store on store.id = obligation.store_id and store.status = 'active'
  join public.customers as customer on customer.store_id = obligation.store_id
    and customer.id = obligation.customer_id and customer.status = 'active'
  where link.auth_user_id = v_user_id
    and obligation.status = 'open'
    and obligation.principal_balance + obligation.compensatory_balance > 0
    and case
      when obligation.due_date < v_today then 'overdue'
      when obligation.due_date = v_today then 'due_today'
      when obligation.due_date <= v_today + 3 then 'due_soon'
      else null
    end is not null
  on conflict (recipient_id, notification_key) do nothing;
end;
$$;

revoke all on function private.enqueue_user_notification(uuid, text, uuid, uuid, text, uuid, text) from public, anon, authenticated;
revoke all on function private.capture_user_notification() from public, anon, authenticated;
revoke all on function public.refresh_my_due_notifications() from public, anon, authenticated;
grant execute on function public.refresh_my_due_notifications() to authenticated;

COMMIT;
