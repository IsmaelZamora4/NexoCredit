-- Verificación agrupada de solo lectura. No devuelve PII ni rutas de objetos.
-- Esperar passed=true en todas las filas antes de considerar migration repair.
with catalog_policies as (
  select policyname, cmd, permissive, roles, qual, with_check
  from pg_catalog.pg_policies
  where schemaname = 'storage' and tablename = 'objects'
    and policyname in (
      'nexocredit_catalog_select_store_admin',
      'nexocredit_catalog_insert_store_admin',
      'nexocredit_catalog_delete_store_admin'
    )
), avatar_policies as (
  select policyname, cmd, permissive, roles, qual, with_check
  from pg_catalog.pg_policies
  where schemaname = 'storage' and tablename = 'objects'
    and policyname like 'nexocredit_profile_avatars_%'
), checks as (
  select 'bucket de catálogo privado y limitado a imágenes de 5 MB'::text as check_name,
    exists (select 1 from storage.buckets where id = 'nexocredit-catalog'
      and not public and file_size_limit = 5242880
      and allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']) as passed
  union all
  select 'políticas catalog select, insert y delete verifican bucket, ruta del objeto y rol',
    (select count(*) = 3
      and bool_and(permissive = 'PERMISSIVE' and roles = array['authenticated']::name[])
      and bool_and(
        (policyname = 'nexocredit_catalog_select_store_admin' and cmd = 'SELECT'
          and qual like '%nexocredit-catalog%' and qual like '%foldername(objects.name)%' and qual like '%has_store_role%'
          and qual !~* '(^|[^a-z])or([^a-z]|$)')
        or (policyname = 'nexocredit_catalog_insert_store_admin' and cmd = 'INSERT'
          and with_check like '%nexocredit-catalog%' and with_check like '%foldername(objects.name)%' and with_check like '%has_store_role%'
          and with_check !~* '(^|[^a-z])or([^a-z]|$)')
        or (policyname = 'nexocredit_catalog_delete_store_admin' and cmd = 'DELETE'
          and qual like '%nexocredit-catalog%' and qual like '%foldername(objects.name)%' and qual like '%has_store_role%'
          and qual !~* '(^|[^a-z])or([^a-z]|$)')
      ) from catalog_policies)
  union all
  select 'grants Storage y helper de rol disponibles',
    has_table_privilege('authenticated', 'storage.objects', 'SELECT')
    and has_table_privilege('authenticated', 'storage.objects', 'INSERT')
    and has_table_privilege('authenticated', 'storage.objects', 'DELETE')
    and to_regprocedure('private.has_store_role(uuid,text)') is not null
    and coalesce(has_schema_privilege('authenticated', to_regnamespace('private'), 'USAGE'), false)
    and coalesce(has_function_privilege('authenticated', to_regprocedure('private.has_store_role(uuid,text)'), 'EXECUTE'), false)
    and (select relrowsecurity from pg_class where oid = 'storage.objects'::regclass)
    and coalesce((select procedure.prosecdef
      and procedure.proconfig @> array['search_path=""']
      from pg_catalog.pg_proc as procedure
      where procedure.oid = to_regprocedure('private.has_store_role(uuid,text)')), false)
  union all
  select 'profiles.avatar_path text y RLS habilitado',
    exists (select 1 from information_schema.columns where table_schema = 'public'
      and table_name = 'profiles' and column_name = 'avatar_path' and data_type = 'text')
    and (select relrowsecurity from pg_class where oid = 'public.profiles'::regclass)
  union all
  select 'grants de perfil limitados a nombre y avatar',
    has_column_privilege('authenticated', 'public.profiles', 'full_name', 'UPDATE')
    and has_column_privilege('authenticated', 'public.profiles', 'avatar_path', 'UPDATE')
    and not has_column_privilege('authenticated', 'public.profiles', 'status', 'UPDATE')
  union all
  select 'restricciones de avatar limitan longitud y ruta al dueño',
    exists (select 1 from pg_catalog.pg_constraint where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_avatar_path_length'
      and lower(pg_get_constraintdef(oid)) like '%avatar_path%'
      and lower(pg_get_constraintdef(oid)) like '%char_length%'
      and pg_get_constraintdef(oid) like '%512%')
    and exists (select 1 from pg_catalog.pg_constraint where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_avatar_path_owner_check'
      and lower(pg_get_constraintdef(oid)) like '%avatar_path%'
      and pg_get_constraintdef(oid) like '%~%'
      and pg_get_constraintdef(oid) like '%[^/]+$%'
      and lower(pg_get_constraintdef(oid)) like '%id%')
  union all
  select 'bucket de avatares privado y limitado a imágenes de 5 MB',
    exists (select 1 from storage.buckets where id = 'nexocredit-avatars'
      and not public and file_size_limit = 5242880
      and allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'])
  union all
  select 'políticas de avatar limitadas al usuario autenticado',
    (select count(*) = 3
      and bool_and(permissive = 'PERMISSIVE' and roles = array['authenticated']::name[])
      and bool_and(
        (policyname = 'nexocredit_profile_avatars_select_own' and cmd = 'SELECT'
          and qual like '%nexocredit-avatars%'
          and (qual like '%foldername(objects.name)%' or qual like '%foldername(name)%')
          and qual like '%auth.uid()%'
          and qual !~* '(^|[^a-z])or([^a-z]|$)')
        or (policyname = 'nexocredit_profile_avatars_insert_own' and cmd = 'INSERT'
          and with_check like '%nexocredit-avatars%'
          and (with_check like '%foldername(objects.name)%' or with_check like '%foldername(name)%')
          and with_check like '%auth.uid()%'
          and with_check !~* '(^|[^a-z])or([^a-z]|$)')
        or (policyname = 'nexocredit_profile_avatars_delete_own' and cmd = 'DELETE'
          and qual like '%nexocredit-avatars%'
          and (qual like '%foldername(objects.name)%' or qual like '%foldername(name)%')
          and qual like '%auth.uid()%'
          and qual !~* '(^|[^a-z])or([^a-z]|$)')
      ) from avatar_policies)
  union all
  select 'política de perfil actualizada',
    (select count(*) = 1 and bool_and(cmd = 'UPDATE' and permissive = 'PERMISSIVE'
      and roles = array['authenticated']::name[] and qual like '%auth.uid()%'
      and qual like '%active%' and qual !~* '(^|[^a-z])or([^a-z]|$)'
      and with_check like '%auth.uid()%' and with_check like '%active%'
      and with_check !~* '(^|[^a-z])or([^a-z]|$)')
     from pg_catalog.pg_policies where schemaname = 'public' and tablename = 'profiles'
       and policyname = 'profiles_update_self_details')
)
select check_name, coalesce(passed, false) as passed from checks order by check_name;
