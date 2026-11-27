-- Solo lectura; devuelve una fila booleana, sin UUID, correos, nombres ni rutas.
-- Diagnostica bucket, grants, políticas RLS y helper para imágenes del catálogo.
with bucket_check as (
  select coalesce(bool_or(
    not public
    and file_size_limit = 5242880
    and allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
  ), false) as configured
  from storage.buckets
  where id = 'nexocredit-catalog'
),
policy_check as (
  select
    count(*)::integer as policy_count,
    coalesce(bool_or(policyname = 'nexocredit_catalog_select_store_admin' and cmd = 'SELECT'), false) as has_select_policy,
    coalesce(bool_or(policyname = 'nexocredit_catalog_insert_store_admin' and cmd = 'INSERT'), false) as has_insert_policy,
    coalesce(bool_or(policyname = 'nexocredit_catalog_delete_store_admin' and cmd = 'DELETE'), false) as has_delete_policy,
    coalesce(bool_or(
      policyname = 'nexocredit_catalog_select_store_admin'
      and cmd = 'SELECT'
      and qual like '%foldername(objects.name)%'
      and qual not like '%foldername(store.name)%'
    ), false) as select_policy_checks_object_path,
    coalesce(bool_or(
      policyname = 'nexocredit_catalog_insert_store_admin'
      and cmd = 'INSERT'
      and roles @> array['authenticated']::name[]
      and with_check like '%nexocredit-catalog%'
      and with_check like '%foldername(objects.name)%'
      and with_check not like '%foldername(store.name)%'
      and with_check like '%has_store_role%'
    ), false) as insert_policy_checks_bucket_folder_and_role,
    coalesce(bool_or(
      policyname = 'nexocredit_catalog_delete_store_admin'
      and cmd = 'DELETE'
      and qual like '%foldername(objects.name)%'
      and qual not like '%foldername(store.name)%'
    ), false) as delete_policy_checks_object_path
  from pg_catalog.pg_policies
  where schemaname = 'storage'
    and tablename = 'objects'
    and policyname like 'nexocredit_catalog_%'
),
helper_check as (
  select
    to_regprocedure('private.has_store_role(uuid,text)') is not null as helper_exists,
    coalesce(has_schema_privilege('authenticated', 'private', 'USAGE'), false) as authenticated_can_use_private_schema,
    coalesce(has_function_privilege('authenticated', 'private.has_store_role(uuid,text)', 'EXECUTE'), false) as authenticated_can_execute_helper,
    coalesce((
      select procedure.prosecdef
        and procedure.proconfig @> array['search_path=""']
      from pg_catalog.pg_proc as procedure
      where procedure.oid = to_regprocedure('private.has_store_role(uuid,text)')
    ), false) as helper_is_secure_definer_with_empty_search_path
),
grant_check as (
  select
    coalesce(has_table_privilege('authenticated', 'storage.objects', 'INSERT'), false) as authenticated_can_insert_objects,
    coalesce(has_table_privilege('authenticated', 'storage.objects', 'SELECT'), false) as authenticated_can_select_objects,
    coalesce(has_table_privilege('authenticated', 'storage.objects', 'DELETE'), false) as authenticated_can_delete_objects
)
select bucket_check.configured as catalog_bucket_configured,
       grant_check.authenticated_can_insert_objects,
       grant_check.authenticated_can_select_objects,
       grant_check.authenticated_can_delete_objects,
       policy_check.policy_count,
       policy_check.has_select_policy,
       policy_check.has_insert_policy,
       policy_check.has_delete_policy,
       policy_check.select_policy_checks_object_path,
       policy_check.insert_policy_checks_bucket_folder_and_role,
       policy_check.delete_policy_checks_object_path,
       helper_check.helper_exists as store_role_helper_exists,
       helper_check.authenticated_can_use_private_schema,
       helper_check.authenticated_can_execute_helper as authenticated_can_execute_store_role_helper,
       helper_check.helper_is_secure_definer_with_empty_search_path
from bucket_check, grant_check, policy_check, helper_check;
