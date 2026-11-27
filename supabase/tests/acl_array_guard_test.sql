BEGIN;
-- SOLO PostgreSQL local aislado. No requiere datos de aplicación.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(3);

SELECT is(
  (
    SELECT count(*)
    FROM aclexplode(
      CASE
        WHEN cardinality(NULL::aclitem[]) > 0 THEN NULL::aclitem[]
        ELSE NULL::aclitem[]
      END
    )
  ),
  0::bigint,
  'ACL nula se normaliza antes de aclexplode'
);

SELECT is(
  (
    SELECT count(*)
    FROM aclexplode(
      CASE
        WHEN cardinality('{}'::aclitem[]) > 0 THEN '{}'::aclitem[]
        ELSE NULL::aclitem[]
      END
    )
  ),
  0::bigint,
  'ACL vacía se normaliza antes de aclexplode'
);

SELECT ok(
  (
    SELECT count(*) > 0
    FROM aclexplode(
      CASE
        WHEN cardinality(COALESCE(
          NULL::aclitem[],
          acldefault('r', current_user::regrole::oid)
        )) > 0 THEN COALESCE(
          NULL::aclitem[],
          acldefault('r', current_user::regrole::oid)
        )
        ELSE NULL::aclitem[]
      END
    )
  ),
  'acldefault se conserva cuando la ACL de tabla es NULL'
);

SELECT * FROM finish();
ROLLBACK;
