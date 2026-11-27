-- Aplicación agrupada y reejecutable: cambia solo políticas/objetos ausentes o desactualizados.
-- Ejecutar solo después de revisar preflight_storage_profile_remote.sql en el proyecto confirmado.
-- Consolida 20261125233056, 20261125233849, 20261125234950 y 20261126031343.
-- No incluye notificaciones 20261126010000.
begin;

do $$
declare
  v_policy record;
  v_bucket storage.buckets%rowtype;
  v_has_old_profile_policy boolean;
  v_has_new_profile_policy boolean;
  v_avatar_path_type text;
  v_constraint_definition text;
begin
  if to_regclass('public.stores') is null
     or to_regprocedure('private.has_store_role(uuid,text)') is null
     or to_regclass('storage.objects') is null
     or not coalesce((select relrowsecurity from pg_class where oid = to_regclass('storage.objects')), false)
     or not coalesce(has_table_privilege('authenticated', to_regclass('storage.objects'), 'SELECT'), false)
     or not coalesce(has_table_privilege('authenticated', to_regclass('storage.objects'), 'INSERT'), false)
     or not coalesce(has_table_privilege('authenticated', to_regclass('storage.objects'), 'DELETE'), false)
     or not coalesce(has_schema_privilege('authenticated', to_regnamespace('private'), 'USAGE'), false)
     or not coalesce(has_function_privilege('authenticated', to_regprocedure('private.has_store_role(uuid,text)'), 'EXECUTE'), false)
     or not coalesce((select procedure.prosecdef and procedure.proconfig @> array['search_path=""']
       from pg_catalog.pg_proc as procedure
       where procedure.oid = to_regprocedure('private.has_store_role(uuid,text)')), false)
     or to_regclass('public.profiles') is null then
    raise exception 'Faltan prerrequisitos de Storage o profiles; no se aplicaron cambios.';
  end if;

  if not coalesce((select relrowsecurity from pg_class where oid = 'public.profiles'::regclass), false)
     or not has_column_privilege('authenticated', 'public.profiles', 'full_name', 'UPDATE')
     or has_column_privilege('authenticated', 'public.profiles', 'status', 'UPDATE') then
    raise exception 'RLS o grants base de profiles no coinciden con lo esperado; detenerse para revisión.';
  end if;

  if not exists (select 1 from pg_catalog.pg_policies where schemaname = 'public'
      and tablename = 'profiles' and policyname in ('profiles_update_self_name', 'profiles_update_self_details')
      and cmd = 'UPDATE' and permissive = 'PERMISSIVE' and roles = array['authenticated']::name[]
      and qual like '%auth.uid()%' and qual like '%active%'
      and qual !~* '(^|[^a-z])or([^a-z]|$)'
      and with_check like '%auth.uid()%' and with_check like '%active%'
      and with_check !~* '(^|[^a-z])or([^a-z]|$)') then
    raise exception 'La política de actualización propia de profiles falta o no conserva la condición de cuenta activa.';
  end if;

  if not exists (select 1 from storage.buckets where id = 'nexocredit-catalog'
      and not public and file_size_limit = 5242880
      and allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']) then
    raise exception 'El bucket nexocredit-catalog falta o tiene una configuración incompatible.';
  end if;

  if exists (select 1 from pg_catalog.pg_policies where schemaname = 'storage'
      and tablename = 'objects' and policyname like 'nexocredit_profile_avatars_%'
      and policyname not in (
        'nexocredit_profile_avatars_select_own',
        'nexocredit_profile_avatars_insert_own',
        'nexocredit_profile_avatars_delete_own'
      )) then
    raise exception 'Hay una política adicional de avatar fuera del alcance; revisar antes de continuar.';
  end if;

  for v_policy in
    select policyname, cmd, permissive, roles, qual, with_check
    from pg_catalog.pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname in (
        'nexocredit_catalog_select_store_admin',
        'nexocredit_catalog_insert_store_admin',
        'nexocredit_catalog_delete_store_admin'
      )
  loop
    if not (
      (v_policy.policyname = 'nexocredit_catalog_select_store_admin' and v_policy.cmd = 'SELECT')
      or (v_policy.policyname = 'nexocredit_catalog_insert_store_admin' and v_policy.cmd = 'INSERT')
      or (v_policy.policyname = 'nexocredit_catalog_delete_store_admin' and v_policy.cmd = 'DELETE')
    ) or v_policy.permissive <> 'PERMISSIVE'
      or v_policy.roles <> array['authenticated']::name[] then
      raise exception 'La política % tiene comando o rol inesperado; no se modificó.', v_policy.policyname;
    end if;

    if v_policy.policyname = 'nexocredit_catalog_select_store_admin'
       and (coalesce(v_policy.qual, '') not like '%nexocredit-catalog%'
         or coalesce(v_policy.qual, '') not like '%foldername(objects.name)%'
         or coalesce(v_policy.qual, '') not like '%has_store_role%'
         or coalesce(v_policy.qual, '') ~* '(^|[^a-z])or([^a-z]|$)') then
      alter policy nexocredit_catalog_select_store_admin on storage.objects
      using (
        bucket_id = 'nexocredit-catalog'
        and exists (
          select 1 from public.stores as store
          where store.id::text = (storage.foldername(objects.name))[1]
            and (select private.has_store_role(store.id, 'store_admin'))
        )
      );
    elsif v_policy.policyname = 'nexocredit_catalog_insert_store_admin'
       and (coalesce(v_policy.with_check, '') not like '%nexocredit-catalog%'
         or coalesce(v_policy.with_check, '') not like '%foldername(objects.name)%'
         or coalesce(v_policy.with_check, '') not like '%has_store_role%'
         or coalesce(v_policy.with_check, '') ~* '(^|[^a-z])or([^a-z]|$)') then
      alter policy nexocredit_catalog_insert_store_admin on storage.objects
      with check (
        bucket_id = 'nexocredit-catalog'
        and exists (
          select 1 from public.stores as store
          where store.id::text = (storage.foldername(objects.name))[1]
            and (select private.has_store_role(store.id, 'store_admin'))
        )
      );
    elsif v_policy.policyname = 'nexocredit_catalog_delete_store_admin'
       and (coalesce(v_policy.qual, '') not like '%nexocredit-catalog%'
         or coalesce(v_policy.qual, '') not like '%foldername(objects.name)%'
         or coalesce(v_policy.qual, '') not like '%has_store_role%'
         or coalesce(v_policy.qual, '') ~* '(^|[^a-z])or([^a-z]|$)') then
      alter policy nexocredit_catalog_delete_store_admin on storage.objects
      using (
        bucket_id = 'nexocredit-catalog'
        and exists (
          select 1 from public.stores as store
          where store.id::text = (storage.foldername(objects.name))[1]
            and (select private.has_store_role(store.id, 'store_admin'))
        )
      );
    end if;
  end loop;

  if (select count(*) from pg_catalog.pg_policies where schemaname = 'storage'
      and tablename = 'objects' and policyname in (
        'nexocredit_catalog_select_store_admin',
        'nexocredit_catalog_insert_store_admin',
        'nexocredit_catalog_delete_store_admin'
      )) <> 3 then
    raise exception 'Falta una política base del catálogo; no se crearon políticas nuevas.';
  end if;

  select data_type into v_avatar_path_type from information_schema.columns
  where table_schema = 'public' and table_name = 'profiles' and column_name = 'avatar_path';
  if v_avatar_path_type is null then
    alter table public.profiles add column avatar_path text;
  elsif v_avatar_path_type <> 'text' then
    raise exception 'profiles.avatar_path existe con tipo incompatible: %.', v_avatar_path_type;
  end if;

  select pg_get_constraintdef(oid) into v_constraint_definition
  from pg_catalog.pg_constraint
  where conrelid = 'public.profiles'::regclass and conname = 'profiles_avatar_path_length';
  if v_constraint_definition is null then
    alter table public.profiles add constraint profiles_avatar_path_length
      check (avatar_path is null or char_length(avatar_path) <= 512);
  elsif lower(v_constraint_definition) not like '%avatar_path%'
     or lower(v_constraint_definition) not like '%char_length%'
     or v_constraint_definition not like '%512%' then
    raise exception 'profiles_avatar_path_length existe con definición incompatible.';
  end if;

  select pg_get_constraintdef(oid) into v_constraint_definition
  from pg_catalog.pg_constraint
  where conrelid = 'public.profiles'::regclass and conname = 'profiles_avatar_path_owner_check';
  if v_constraint_definition is null then
    alter table public.profiles add constraint profiles_avatar_path_owner_check
      check (avatar_path is null or avatar_path ~ ('^' || id::text || '/[^/]+$'));
  elsif lower(v_constraint_definition) not like '%avatar_path%'
     or v_constraint_definition not like '%~%'
     or v_constraint_definition not like '%[^/]+$%'
     or lower(v_constraint_definition) not like '%id%' then
    raise exception 'profiles_avatar_path_owner_check existe con definición incompatible.';
  end if;

  if not has_column_privilege('authenticated', 'public.profiles', 'avatar_path', 'UPDATE') then
    grant update (full_name, avatar_path) on table public.profiles to authenticated;
  end if;

  select exists (select 1 from pg_catalog.pg_policies where schemaname = 'public'
    and tablename = 'profiles' and policyname = 'profiles_update_self_name') into v_has_old_profile_policy;
  select exists (select 1 from pg_catalog.pg_policies where schemaname = 'public'
    and tablename = 'profiles' and policyname = 'profiles_update_self_details') into v_has_new_profile_policy;
  if v_has_old_profile_policy and v_has_new_profile_policy then
    raise exception 'Coexisten las políticas antiguas y nuevas de perfil; revisar antes de continuar.';
  elsif v_has_old_profile_policy then
    alter policy profiles_update_self_name on public.profiles rename to profiles_update_self_details;
  elsif not v_has_new_profile_policy then
    raise exception 'No se encontró la política propia de perfil esperada.';
  end if;

  select * into v_bucket from storage.buckets where id = 'nexocredit-avatars';
  if not found then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('nexocredit-avatars', 'nexocredit-avatars', false, 5242880,
      array['image/jpeg', 'image/png', 'image/webp']);
  elsif v_bucket.public or v_bucket.file_size_limit <> 5242880
     or v_bucket.allowed_mime_types is distinct from array['image/jpeg', 'image/png', 'image/webp'] then
    raise exception 'El bucket nexocredit-avatars existe con una configuración incompatible.';
  end if;

  if exists (select 1 from pg_catalog.pg_policies where schemaname = 'storage'
    and tablename = 'objects' and policyname = 'nexocredit_profile_avatars_select_own') then
    if not exists (select 1 from pg_catalog.pg_policies where schemaname = 'storage'
      and tablename = 'objects' and policyname = 'nexocredit_profile_avatars_select_own'
      and cmd = 'SELECT' and permissive = 'PERMISSIVE' and roles = array['authenticated']::name[]) then
      raise exception 'La política select de avatares existe con comando o rol incompatible.';
    elsif not exists (select 1 from pg_catalog.pg_policies where schemaname = 'storage'
      and tablename = 'objects' and policyname = 'nexocredit_profile_avatars_select_own'
      and qual like '%nexocredit-avatars%' and qual like '%foldername(objects.name)%' and qual like '%auth.uid()%'
      and qual !~* '(^|[^a-z])or([^a-z]|$)') then
      alter policy nexocredit_profile_avatars_select_own on storage.objects using (
        bucket_id = 'nexocredit-avatars'
        and (storage.foldername(objects.name))[1] = (select auth.uid())::text
      );
    end if;
  else
    create policy nexocredit_profile_avatars_select_own on storage.objects
    for select to authenticated using (
      bucket_id = 'nexocredit-avatars'
      and (storage.foldername(objects.name))[1] = (select auth.uid())::text
    );
  end if;

  if exists (select 1 from pg_catalog.pg_policies where schemaname = 'storage'
    and tablename = 'objects' and policyname = 'nexocredit_profile_avatars_insert_own') then
    if not exists (select 1 from pg_catalog.pg_policies where schemaname = 'storage'
      and tablename = 'objects' and policyname = 'nexocredit_profile_avatars_insert_own'
      and cmd = 'INSERT' and permissive = 'PERMISSIVE' and roles = array['authenticated']::name[]) then
      raise exception 'La política insert de avatares existe con comando o rol incompatible.';
    elsif not exists (select 1 from pg_catalog.pg_policies where schemaname = 'storage'
      and tablename = 'objects' and policyname = 'nexocredit_profile_avatars_insert_own'
      and with_check like '%nexocredit-avatars%' and with_check like '%foldername(objects.name)%' and with_check like '%auth.uid()%'
      and with_check !~* '(^|[^a-z])or([^a-z]|$)') then
      alter policy nexocredit_profile_avatars_insert_own on storage.objects with check (
        bucket_id = 'nexocredit-avatars'
        and (storage.foldername(objects.name))[1] = (select auth.uid())::text
      );
    end if;
  else
    create policy nexocredit_profile_avatars_insert_own on storage.objects
    for insert to authenticated with check (
      bucket_id = 'nexocredit-avatars'
      and (storage.foldername(objects.name))[1] = (select auth.uid())::text
    );
  end if;

  if exists (select 1 from pg_catalog.pg_policies where schemaname = 'storage'
    and tablename = 'objects' and policyname = 'nexocredit_profile_avatars_delete_own') then
    if not exists (select 1 from pg_catalog.pg_policies where schemaname = 'storage'
      and tablename = 'objects' and policyname = 'nexocredit_profile_avatars_delete_own'
      and cmd = 'DELETE' and permissive = 'PERMISSIVE' and roles = array['authenticated']::name[]) then
      raise exception 'La política delete de avatares existe con comando o rol incompatible.';
    elsif not exists (select 1 from pg_catalog.pg_policies where schemaname = 'storage'
      and tablename = 'objects' and policyname = 'nexocredit_profile_avatars_delete_own'
      and qual like '%nexocredit-avatars%' and qual like '%foldername(objects.name)%' and qual like '%auth.uid()%'
      and qual !~* '(^|[^a-z])or([^a-z]|$)') then
      alter policy nexocredit_profile_avatars_delete_own on storage.objects using (
        bucket_id = 'nexocredit-avatars'
        and (storage.foldername(objects.name))[1] = (select auth.uid())::text
      );
    end if;
  else
    create policy nexocredit_profile_avatars_delete_own on storage.objects
    for delete to authenticated using (
      bucket_id = 'nexocredit-avatars'
      and (storage.foldername(objects.name))[1] = (select auth.uid())::text
    );
  end if;
end;
$$;

commit;
