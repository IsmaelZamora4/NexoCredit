-- Solo lectura. Sustituye el UUID cero por el mismo UUID objetivo del preflight.
-- No devuelve UUID, correo, nombre ni metadata.
WITH target_user AS (
  SELECT '00000000-0000-0000-0000-000000000000'::uuid AS user_id
),
active_super_admin AS (
  SELECT user_id
  FROM public.platform_roles
  WHERE role = 'super_admin'
    AND status = 'active'
),
checks AS (
  SELECT
    'super_admin_activo'::text AS verificacion,
    (SELECT count(*) FROM active_super_admin)::bigint AS resultado,
    '1'::text AS esperado,
    (SELECT count(*) FROM active_super_admin) = 1 AS correcto
  UNION ALL
  SELECT
    'super_admin_objetivo_activo',
    (SELECT count(*)
     FROM active_super_admin AS admin, target_user
     WHERE admin.user_id = target_user.user_id),
    '1',
    (SELECT count(*)
     FROM active_super_admin AS admin, target_user
     WHERE admin.user_id = target_user.user_id) = 1
  UNION ALL
  SELECT
    'perfil_objetivo_activo',
    (SELECT count(*)
     FROM public.profiles AS profile, target_user
     WHERE profile.id = target_user.user_id
       AND profile.status = 'active'),
    '1',
    (SELECT count(*)
     FROM public.profiles AS profile, target_user
     WHERE profile.id = target_user.user_id
       AND profile.status = 'active') = 1
  UNION ALL
  SELECT
    'filas_de_roles_globales',
    (SELECT count(*) FROM public.platform_roles),
    '1',
    (SELECT count(*) FROM public.platform_roles) = 1
  UNION ALL
  SELECT
    'membresias',
    (SELECT count(*) FROM public.store_memberships),
    '0',
    (SELECT count(*) FROM public.store_memberships) = 0
  UNION ALL
  SELECT
    'establecimientos',
    (SELECT count(*) FROM public.stores),
    '0',
    (SELECT count(*) FROM public.stores) = 0
)
SELECT verificacion, resultado, esperado, correcto
FROM checks
ORDER BY verificacion;
