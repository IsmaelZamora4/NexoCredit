-- Solo lectura. Sustituye el UUID cero por el UUID objetivo confirmado en Auth.
-- No devuelve UUID, correo, nombre ni metadata.
WITH target_user AS (
  SELECT '00000000-0000-0000-0000-000000000000'::uuid AS user_id
)
SELECT
  (SELECT count(*) FROM auth.users)::bigint AS usuarios_auth,
  (SELECT count(*) FROM public.profiles)::bigint AS perfiles,
  (SELECT count(*) FROM public.profiles WHERE status = 'active')::bigint AS perfiles_activos,
  (SELECT count(*) FROM public.platform_roles)::bigint AS platform_roles,
  (SELECT count(*) FROM public.platform_roles WHERE role = 'super_admin')::bigint AS super_admin_existentes,
  (SELECT count(*) FROM public.stores)::bigint AS establecimientos,
  (SELECT count(*) FROM public.store_memberships)::bigint AS membresias,
  EXISTS (
    SELECT 1 FROM auth.users AS auth_user, target_user
    WHERE auth_user.id = target_user.user_id
  ) AS usuario_objetivo_existe,
  EXISTS (
    SELECT 1 FROM public.profiles AS profile, target_user
    WHERE profile.id = target_user.user_id
      AND profile.status = 'active'
  ) AS perfil_objetivo_activo;
