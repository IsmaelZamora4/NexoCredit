-- Solo lectura. Ejecutar después de confirmar la aplicación completa.
-- No devuelve UUID, correo ni metadata de usuarios.

WITH target_tables(name) AS (
  VALUES
    ('profiles'::text),
    ('stores'),
    ('platform_roles'),
    ('store_memberships')
)
SELECT
  count(relation.oid) AS tablas_objetivo,
  count(relation.oid) FILTER (WHERE relation.relrowsecurity) AS tablas_con_rls
FROM target_tables AS target
LEFT JOIN pg_namespace AS namespace ON namespace.nspname = 'public'
LEFT JOIN pg_class AS relation
  ON relation.relnamespace = namespace.oid
 AND relation.relname = target.name
 AND relation.relkind = 'r';

SELECT
  relation.relname AS tabla,
  relation.relrowsecurity AS rls_habilitado
FROM pg_class AS relation
JOIN pg_namespace AS namespace ON namespace.oid = relation.relnamespace
WHERE namespace.nspname = 'public'
  AND relation.relname = ANY (ARRAY[
    'profiles', 'stores', 'platform_roles', 'store_memberships'
  ])
  AND relation.relkind = 'r'
ORDER BY relation.relname;

SELECT count(*) AS restricciones
FROM pg_constraint AS constraint_entry
JOIN pg_class AS relation ON relation.oid = constraint_entry.conrelid
JOIN pg_namespace AS namespace ON namespace.oid = relation.relnamespace
WHERE namespace.nspname = 'public'
  AND relation.relname = ANY (ARRAY[
    'profiles', 'stores', 'platform_roles', 'store_memberships'
  ]);

SELECT count(*) AS indices
FROM pg_index AS index_entry
JOIN pg_class AS relation ON relation.oid = index_entry.indrelid
JOIN pg_namespace AS namespace ON namespace.oid = relation.relnamespace
WHERE namespace.nspname = 'public'
  AND relation.relname = ANY (ARRAY[
    'profiles', 'stores', 'platform_roles', 'store_memberships'
  ]);

SELECT count(*) AS politicas_rls
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename = ANY (ARRAY[
    'profiles', 'stores', 'platform_roles', 'store_memberships'
  ]);

SELECT count(*) AS triggers_objetivo
FROM pg_trigger AS trigger_entry
JOIN pg_class AS relation ON relation.oid = trigger_entry.tgrelid
JOIN pg_namespace AS namespace ON namespace.oid = relation.relnamespace
WHERE NOT trigger_entry.tgisinternal
  AND (
    (
      namespace.nspname = 'public'
      AND relation.relname = ANY (ARRAY[
        'profiles', 'stores', 'platform_roles', 'store_memberships'
      ])
    )
    OR (namespace.nspname = 'auth' AND relation.relname = 'users')
  );

SELECT count(*) AS rpc_publicas
FROM pg_proc AS procedure_entry
JOIN pg_namespace AS namespace ON namespace.oid = procedure_entry.pronamespace
WHERE namespace.nspname = 'public'
  AND procedure_entry.proname = ANY (ARRAY[
    'create_store', 'update_store', 'set_store_membership'
  ]);

SELECT
  namespace.nspname AS esquema,
  procedure_entry.proname AS funcion,
  pg_get_function_identity_arguments(procedure_entry.oid) AS argumentos,
  procedure_entry.prosecdef AS security_definer,
  COALESCE(array_to_string(procedure_entry.proconfig, ', '), '') AS configuracion,
  has_function_privilege('anon', procedure_entry.oid, 'EXECUTE') AS anon_execute,
  has_function_privilege('authenticated', procedure_entry.oid, 'EXECUTE') AS authenticated_execute
FROM pg_proc AS procedure_entry
JOIN pg_namespace AS namespace ON namespace.oid = procedure_entry.pronamespace
WHERE (namespace.nspname = 'private' AND procedure_entry.proname = ANY (ARRAY[
         'set_updated_at', 'create_profile_for_auth_user', 'is_super_admin',
         'has_store_role', 'is_active_member'
       ]))
   OR (namespace.nspname = 'public' AND procedure_entry.proname = ANY (ARRAY[
         'create_store', 'update_store', 'set_store_membership'
       ]))
ORDER BY namespace.nspname, procedure_entry.proname, argumentos;

SELECT
  target.table_name AS tabla,
  has_table_privilege('anon', 'public.' || target.table_name, 'SELECT') AS anon_select,
  has_table_privilege('authenticated', 'public.' || target.table_name, 'SELECT') AS authenticated_select,
  has_table_privilege('authenticated', 'public.' || target.table_name, 'INSERT') AS authenticated_insert,
  has_table_privilege('authenticated', 'public.' || target.table_name, 'UPDATE') AS authenticated_table_update,
  has_table_privilege('authenticated', 'public.' || target.table_name, 'DELETE') AS authenticated_delete
FROM (VALUES
  ('profiles'),
  ('stores'),
  ('platform_roles'),
  ('store_memberships')
) AS target(table_name)
ORDER BY target.table_name;

SELECT
  has_column_privilege('authenticated', 'public.profiles', 'full_name', 'UPDATE') AS authenticated_update_full_name,
  has_column_privilege('authenticated', 'public.profiles', 'status', 'UPDATE') AS authenticated_update_status;

SELECT
  (SELECT count(*) FROM auth.users) AS usuarios_auth,
  (SELECT count(*) FROM public.profiles) AS perfiles,
  (
    SELECT count(*)
    FROM auth.users AS auth_user
    WHERE NOT EXISTS (
      SELECT 1 FROM public.profiles AS profile WHERE profile.id = auth_user.id
    )
  ) AS usuarios_sin_perfil,
  (SELECT count(*) FROM public.stores) AS establecimientos,
  (SELECT count(*) FROM public.platform_roles) AS roles_globales,
  (SELECT count(*) FROM public.store_memberships) AS membresias;
