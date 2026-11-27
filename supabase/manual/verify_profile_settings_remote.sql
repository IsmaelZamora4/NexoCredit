-- Verificación de solo lectura para Mi Perfil. No devuelve datos de usuarios.
with checks as (
  select 'profiles.avatar_path existe'::text as check_name,
    exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'profiles' and column_name = 'avatar_path'
    ) as passed
  union all
  select 'authenticated puede actualizar full_name y avatar_path, pero no status',
    has_column_privilege('authenticated', 'public.profiles', 'full_name', 'UPDATE')
    and has_column_privilege('authenticated', 'public.profiles', 'avatar_path', 'UPDATE')
    and not has_column_privilege('authenticated', 'public.profiles', 'status', 'UPDATE')
  union all
  select 'profiles mantiene RLS habilitado',
    (select relrowsecurity from pg_class where oid = 'public.profiles'::regclass)
  union all
  select 'bucket privado limitado a imágenes de 5 MB',
    exists (
      select 1 from storage.buckets
      where id = 'nexocredit-avatars'
        and not public
        and file_size_limit = 5242880
        and allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
    )
  union all
  select 'existen tres políticas de avatar acotadas al usuario autenticado',
    (select count(*) = 3
      and bool_and(roles @> array['authenticated']::name[])
      and bool_and(coalesce(qual, '') || coalesce(with_check, '') like '%auth.uid()%')
     from pg_catalog.pg_policies
     where schemaname = 'storage'
       and tablename = 'objects'
       and policyname like 'nexocredit_profile_avatars_%')
  union all
  select 'la ruta del avatar está limitada al dueño del perfil',
    exists (
      select 1 from pg_catalog.pg_constraint
      where conrelid = 'public.profiles'::regclass
        and conname = 'profiles_avatar_path_owner_check'
    )
)
select check_name, passed from checks order by check_name;
