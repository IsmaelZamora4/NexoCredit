-- Solo lectura. Una tabla con ACL directas, privilegios efectivos y ajustes de funciones.
-- Ejecutar después de confirmar que la migración se aplicó al proyecto esperado.
WITH principals(principal, role_oid) AS (
  SELECT 'PUBLIC'::text, 0::oid
  UNION ALL
  SELECT rolname, oid FROM pg_roles WHERE rolname IN ('anon', 'authenticated')
),
target_tables(schema_name, table_name) AS (
  VALUES
    ('public'::text, 'profiles'::text),
    ('public', 'stores'),
    ('public', 'platform_roles'),
    ('public', 'store_memberships')
),
table_acl_source AS (
  SELECT
    namespace.nspname AS schema_name,
    relation.relname AS table_name,
    relation.oid AS relation_oid,
    COALESCE(relation.relacl, acldefault('r', relation.relowner)) AS acl_array
  FROM target_tables AS target
  JOIN pg_namespace AS namespace ON namespace.nspname = target.schema_name
  JOIN pg_class AS relation
    ON relation.relnamespace = namespace.oid
   AND relation.relname = target.table_name
   AND relation.relkind = 'r'
),
table_acls AS (
  SELECT
    schema_name,
    table_name,
    relation_oid,
    CASE
      WHEN cardinality(acl_array) > 0 THEN acl_array
      ELSE NULL::aclitem[]
    END AS acl_array
  FROM table_acl_source
),
column_acl_source AS (
  SELECT
    namespace.nspname AS schema_name,
    relation.relname AS table_name,
    relation.oid AS relation_oid,
    attribute.attnum,
    attribute.attname AS column_name,
    attribute.attacl AS acl_array
  FROM pg_attribute AS attribute
  JOIN pg_class AS relation ON relation.oid = attribute.attrelid
  JOIN pg_namespace AS namespace ON namespace.oid = relation.relnamespace
  WHERE namespace.nspname = 'public'
    AND relation.relname = 'profiles'
    AND attribute.attnum > 0
    AND NOT attribute.attisdropped
),
column_acls AS (
  SELECT
    schema_name,
    table_name,
    relation_oid,
    attnum,
    column_name,
    CASE
      WHEN cardinality(acl_array) > 0 THEN acl_array
      ELSE NULL::aclitem[]
    END AS acl_array
  FROM column_acl_source
),
expected_functions(schema_name, function_name, expected_security_definer) AS (
  VALUES
    ('private'::text, 'set_updated_at'::text, false),
    ('private', 'create_profile_for_auth_user', true),
    ('private', 'is_super_admin', true),
    ('private', 'has_store_role', true),
    ('private', 'is_active_member', true),
    ('public', 'create_store', true),
    ('public', 'update_store', true),
    ('public', 'set_store_membership', true)
),
function_acl_source AS (
  SELECT
    expected.schema_name,
    expected.function_name,
    expected.expected_security_definer,
    procedure_entry.oid AS function_oid,
    procedure_entry.prosecdef AS security_definer,
    procedure_entry.proconfig AS function_config,
    CASE
      WHEN procedure_entry.oid IS NULL THEN NULL::aclitem[]
      ELSE COALESCE(procedure_entry.proacl, acldefault('f', procedure_entry.proowner))
    END AS acl_array
  FROM expected_functions AS expected
  LEFT JOIN pg_namespace AS namespace ON namespace.nspname = expected.schema_name
  LEFT JOIN pg_proc AS procedure_entry
    ON procedure_entry.pronamespace = namespace.oid
   AND procedure_entry.proname = expected.function_name
),
function_acls AS (
  SELECT
    schema_name,
    function_name,
    expected_security_definer,
    function_oid,
    security_definer,
    function_config,
    CASE
      WHEN cardinality(acl_array) > 0 THEN acl_array
      ELSE NULL::aclitem[]
    END AS acl_array
  FROM function_acl_source
),
schema_acl_source AS (
  SELECT
    namespace.oid AS schema_oid,
    namespace.nspname AS schema_name,
    COALESCE(namespace.nspacl, acldefault('n', namespace.nspowner)) AS acl_array
  FROM pg_namespace AS namespace
  WHERE namespace.nspname IN ('public', 'private')
),
schema_acls AS (
  SELECT
    schema_oid,
    schema_name,
    CASE
      WHEN cardinality(acl_array) > 0 THEN acl_array
      ELSE NULL::aclitem[]
    END AS acl_array
  FROM schema_acl_source
),
table_privileges AS (
  SELECT
    'table'::text AS object_type,
    format('%I.%I', target.schema_name, target.table_name) AS object_name,
    principal.principal,
    privilege.privilege,
    EXISTS (
      SELECT 1
      FROM aclexplode(target.acl_array) AS acl
      WHERE acl.grantee = principal.role_oid
        AND acl.privilege_type = privilege.privilege
    ) AS direct_acl,
    CASE
      WHEN principal.principal = 'PUBLIC' THEN EXISTS (
        SELECT 1
        FROM aclexplode(target.acl_array) AS acl
        WHERE acl.grantee = principal.role_oid
          AND acl.privilege_type = privilege.privilege
      )
      ELSE has_table_privilege(principal.role_oid, target.relation_oid, privilege.privilege)
    END AS effective_privilege,
    CASE
      WHEN principal.principal = 'PUBLIC' THEN EXISTS (
        SELECT 1
        FROM aclexplode(target.acl_array) AS acl
        WHERE acl.grantee = principal.role_oid
          AND acl.privilege_type = privilege.privilege
          AND acl.is_grantable
      )
      ELSE has_table_privilege(
        principal.role_oid, target.relation_oid,
        privilege.privilege || ' WITH GRANT OPTION'
      )
    END AS effective_grant_option,
    NULL::boolean AS security_definer,
    NULL::boolean AS safe_search_path,
    NULL::text AS function_settings
  FROM table_acls AS target
  CROSS JOIN principals AS principal
  CROSS JOIN (VALUES
    ('SELECT'::text), ('INSERT'), ('UPDATE'), ('DELETE'),
    ('TRUNCATE'), ('REFERENCES'), ('TRIGGER'), ('MAINTAIN')
  ) AS privilege(privilege)
),
column_privileges AS (
  SELECT
    'column'::text AS object_type,
    format('%I.%I.%I', target.schema_name, target.table_name, target.column_name) AS object_name,
    principal.principal,
    privilege.privilege,
    EXISTS (
      SELECT 1
      FROM aclexplode(target.acl_array) AS acl
      WHERE acl.grantee = principal.role_oid
        AND acl.privilege_type = privilege.privilege
    ) AS direct_acl,
    CASE
      WHEN principal.principal = 'PUBLIC' THEN
        EXISTS (
          SELECT 1
          FROM aclexplode(target.acl_array) AS acl
          WHERE acl.grantee = principal.role_oid
            AND acl.privilege_type = privilege.privilege
        )
        OR EXISTS (
          SELECT 1
          FROM aclexplode(table_target.acl_array) AS acl
          WHERE acl.grantee = principal.role_oid
            AND acl.privilege_type = privilege.privilege
        )
      ELSE has_column_privilege(
        principal.role_oid, target.relation_oid, target.attnum, privilege.privilege
      )
    END AS effective_privilege,
    CASE
      WHEN principal.principal = 'PUBLIC' THEN
        EXISTS (
          SELECT 1
          FROM aclexplode(target.acl_array) AS acl
          WHERE acl.grantee = principal.role_oid
            AND acl.privilege_type = privilege.privilege
            AND acl.is_grantable
        )
        OR EXISTS (
          SELECT 1
          FROM aclexplode(table_target.acl_array) AS acl
          WHERE acl.grantee = principal.role_oid
            AND acl.privilege_type = privilege.privilege
            AND acl.is_grantable
        )
      ELSE has_column_privilege(
        principal.role_oid, target.relation_oid, target.attnum,
        privilege.privilege || ' WITH GRANT OPTION'
      )
    END AS effective_grant_option,
    NULL::boolean AS security_definer,
    NULL::boolean AS safe_search_path,
    NULL::text AS function_settings
  FROM column_acls AS target
  JOIN table_acls AS table_target ON table_target.relation_oid = target.relation_oid
  CROSS JOIN principals AS principal
  CROSS JOIN (VALUES ('SELECT'::text), ('INSERT'), ('UPDATE'), ('REFERENCES')) AS privilege(privilege)
),
function_privileges AS (
  SELECT
    'function'::text AS object_type,
    format(
      '%I.%I(%s)', target.schema_name, target.function_name,
      CASE WHEN target.function_oid IS NULL
        THEN 'FUNCIÓN AUSENTE'
        ELSE pg_get_function_identity_arguments(target.function_oid)
      END
    ) AS object_name,
    principal.principal,
    'EXECUTE'::text AS privilege,
    EXISTS (
      SELECT 1
      FROM aclexplode(target.acl_array) AS acl
      WHERE acl.grantee = principal.role_oid
        AND acl.privilege_type = 'EXECUTE'
    ) AS direct_acl,
    CASE
      WHEN target.function_oid IS NULL THEN false
      WHEN principal.principal = 'PUBLIC' THEN EXISTS (
        SELECT 1
        FROM aclexplode(target.acl_array) AS acl
        WHERE acl.grantee = principal.role_oid
          AND acl.privilege_type = 'EXECUTE'
      )
      ELSE has_function_privilege(principal.role_oid, target.function_oid, 'EXECUTE')
    END AS effective_privilege,
    CASE
      WHEN target.function_oid IS NULL THEN false
      WHEN principal.principal = 'PUBLIC' THEN EXISTS (
        SELECT 1
        FROM aclexplode(target.acl_array) AS acl
        WHERE acl.grantee = principal.role_oid
          AND acl.privilege_type = 'EXECUTE'
          AND acl.is_grantable
      )
      ELSE has_function_privilege(
        principal.role_oid, target.function_oid, 'EXECUTE WITH GRANT OPTION'
      )
    END AS effective_grant_option,
    target.security_definer,
    COALESCE(target.function_config, ARRAY[]::text[]) @> ARRAY['search_path=""']::text[] AS safe_search_path,
    format(
      'function_found=%s; expected SECURITY DEFINER=%s; %s',
      target.function_oid IS NOT NULL,
      target.expected_security_definer,
      COALESCE(array_to_string(target.function_config, ', '), '')
    ) AS function_settings
  FROM function_acls AS target
  CROSS JOIN principals AS principal
),
schema_privileges AS (
  SELECT
    'schema'::text AS object_type,
    target.schema_name AS object_name,
    principal.principal,
    privilege.privilege,
    EXISTS (
      SELECT 1
      FROM aclexplode(target.acl_array) AS acl
      WHERE acl.grantee = principal.role_oid
        AND acl.privilege_type = privilege.privilege
    ) AS direct_acl,
    CASE
      WHEN principal.principal = 'PUBLIC' THEN EXISTS (
        SELECT 1
        FROM aclexplode(target.acl_array) AS acl
        WHERE acl.grantee = principal.role_oid
          AND acl.privilege_type = privilege.privilege
      )
      ELSE has_schema_privilege(principal.role_oid, target.schema_oid, privilege.privilege)
    END AS effective_privilege,
    CASE
      WHEN principal.principal = 'PUBLIC' THEN EXISTS (
        SELECT 1
        FROM aclexplode(target.acl_array) AS acl
        WHERE acl.grantee = principal.role_oid
          AND acl.privilege_type = privilege.privilege
          AND acl.is_grantable
      )
      ELSE has_schema_privilege(
        principal.role_oid, target.schema_oid,
        privilege.privilege || ' WITH GRANT OPTION'
      )
    END AS effective_grant_option,
    NULL::boolean AS security_definer,
    NULL::boolean AS safe_search_path,
    NULL::text AS function_settings
  FROM schema_acls AS target
  CROSS JOIN principals AS principal
  CROSS JOIN (VALUES ('USAGE'::text), ('CREATE')) AS privilege(privilege)
)
SELECT * FROM table_privileges
UNION ALL
SELECT * FROM column_privileges
UNION ALL
SELECT * FROM function_privileges
UNION ALL
SELECT * FROM schema_privileges
ORDER BY object_type, object_name, principal, privilege;
