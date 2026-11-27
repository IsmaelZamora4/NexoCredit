-- Preflight agrupado de solo lectura. No devuelve rutas ni datos de usuarios.
-- Comprueba el estado final de catálogo y los prerrequisitos de Mi Perfil.
with catalog_policies as (
  select policyname, cmd, permissive, roles, qual, with_check
  from pg_catalog.pg_policies
  where schemaname = 'storage'
    and tablename = 'objects'
    and policyname in (
      'nexocredit_catalog_select_store_admin',
      'nexocredit_catalog_insert_store_admin',
      'nexocredit_catalog_delete_store_admin'
    )
), avatar_policies as (
  select policyname, cmd, permissive, roles, qual, with_check
  from pg_catalog.pg_policies
  where schemaname = 'storage'
    and tablename = 'objects'
    and policyname like 'nexocredit_profile_avatars_%'
), checks as (
  select 'prerrequisitos base de Storage'::text as item,
    to_regclass('public.stores') is not null
    and to_regprocedure('private.has_store_role(uuid,text)') is not null
    and to_regclass('storage.objects') is not null
    and coalesce((select relrowsecurity from pg_class where oid = to_regclass('storage.objects')), false)
    and coalesce(has_table_privilege('authenticated', to_regclass('storage.objects'), 'SELECT'), false)
    and coalesce(has_table_privilege('authenticated', to_regclass('storage.objects'), 'INSERT'), false)
    and coalesce(has_table_privilege('authenticated', to_regclass('storage.objects'), 'DELETE'), false)
    and coalesce(has_schema_privilege('authenticated', to_regnamespace('private'), 'USAGE'), false)
    and coalesce(has_function_privilege('authenticated', to_regprocedure('private.has_store_role(uuid,text)'), 'EXECUTE'), false)
    and coalesce((select procedure.prosecdef and procedure.proconfig @> array['search_path=""']
      from pg_catalog.pg_proc as procedure
      where procedure.oid = to_regprocedure('private.has_store_role(uuid,text)')), false) as ready,
    'public.stores, private.has_store_role(uuid,text), storage.objects'::text as expected
  union all
  select 'bucket de catálogo',
    exists (select 1 from storage.buckets where id = 'nexocredit-catalog'
      and not public and file_size_limit = 5242880
      and allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']),
    'privado, 5 MB, JPG/PNG/WebP'
  union all
  select 'políticas de catálogo presentes y reparables',
    (select count(*) = 3
      and bool_and((policyname = 'nexocredit_catalog_select_store_admin' and cmd = 'SELECT'
          or policyname = 'nexocredit_catalog_insert_store_admin' and cmd = 'INSERT'
          or policyname = 'nexocredit_catalog_delete_store_admin' and cmd = 'DELETE')
        and permissive = 'PERMISSIVE' and roles = array['authenticated']::name[])
     from catalog_policies),
    'SELECT, INSERT y DELETE con rol authenticated'
  union all
  select 'perfil base y RLS',
    to_regclass('public.profiles') is not null
    and coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.profiles')), false)
    and (select has_column_privilege('authenticated', 'public.profiles', 'full_name', 'UPDATE'))
    and not (select has_column_privilege('authenticated', 'public.profiles', 'status', 'UPDATE'))
    and ((select count(*) from pg_catalog.pg_policies where schemaname = 'public'
          and tablename = 'profiles' and policyname in ('profiles_update_self_name', 'profiles_update_self_details')) = 1
    and exists (select 1 from pg_catalog.pg_policies where schemaname = 'public'
      and tablename = 'profiles' and policyname in ('profiles_update_self_name', 'profiles_update_self_details')
      and cmd = 'UPDATE' and permissive = 'PERMISSIVE' and roles = array['authenticated']::name[]
      and qual like '%auth.uid()%' and qual like '%active%'
      and qual !~* '(^|[^a-z])or([^a-z]|$)'
      and with_check like '%auth.uid()%' and with_check like '%active%'
      and with_check !~* '(^|[^a-z])or([^a-z]|$)')),
    'profiles con RLS, grant full_name, sin grant status y una política propia'
  union all
  select 'columna avatar_path compatible',
    not exists (select 1 from information_schema.columns where table_schema = 'public'
      and table_name = 'profiles' and column_name = 'avatar_path')
    or exists (select 1 from information_schema.columns where table_schema = 'public'
      and table_name = 'profiles' and column_name = 'avatar_path' and data_type = 'text'),
    'ausente o text'
  union all
  select 'restricción de longitud compatible',
    not exists (select 1 from pg_catalog.pg_constraint where conrelid = to_regclass('public.profiles')
      and conname = 'profiles_avatar_path_length')
    or exists (select 1 from pg_catalog.pg_constraint where conrelid = to_regclass('public.profiles')
      and conname = 'profiles_avatar_path_length'
      and lower(pg_get_constraintdef(oid)) like '%avatar_path%'
      and lower(pg_get_constraintdef(oid)) like '%char_length%'
      and pg_get_constraintdef(oid) like '%512%'),
    'ausente o limita avatar_path a 512 caracteres'
  union all
  select 'restricción de propietario compatible',
    not exists (select 1 from pg_catalog.pg_constraint where conrelid = to_regclass('public.profiles')
      and conname = 'profiles_avatar_path_owner_check')
    or exists (select 1 from pg_catalog.pg_constraint where conrelid = to_regclass('public.profiles')
      and conname = 'profiles_avatar_path_owner_check'
      and lower(pg_get_constraintdef(oid)) like '%avatar_path%'
      and pg_get_constraintdef(oid) like '%~%'
      and pg_get_constraintdef(oid) like '%[^/]+$%'
      and lower(pg_get_constraintdef(oid)) like '%id%'),
    'ausente o restringe la ruta al UUID del perfil'
  union all
  select 'bucket de avatares compatible',
    not exists (select 1 from storage.buckets where id = 'nexocredit-avatars')
    or exists (select 1 from storage.buckets where id = 'nexocredit-avatars'
      and not public and file_size_limit = 5242880
      and allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']),
    'ausente o privado, 5 MB, JPG/PNG/WebP'
  union all
  select 'políticas de avatar ausentes o correctas',
    (select count(*) <= 3
      and coalesce(bool_and(permissive = 'PERMISSIVE' and roles = array['authenticated']::name[]), true)
      and coalesce(bool_and(
        (policyname = 'nexocredit_profile_avatars_select_own' and cmd = 'SELECT')
        or (policyname = 'nexocredit_profile_avatars_insert_own' and cmd = 'INSERT')
        or (policyname = 'nexocredit_profile_avatars_delete_own' and cmd = 'DELETE')
      ), true)
      from avatar_policies),
    'ninguna creada o las tres políticas limitadas al usuario autenticado'
)
select item, ready, expected from checks order by item;
