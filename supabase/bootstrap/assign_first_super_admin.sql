-- Bootstrap manual del primer super_admin.
-- Sustituye el UUID cero por el UUID comprobado en Authentication > Users.
-- Ejecutar una sola vez desde Supabase Dashboard > SQL Editor, después de la migración.
-- No ejecutar en una sesión de aplicación ni desde navegador.

do $$
declare
  bootstrap_user_id uuid := '00000000-0000-0000-0000-000000000000';
  confirmation_phrase text := 'PENDIENTE';
begin
  -- Serializa intentos manuales para que solo una sesión pueda asignar el primer rol.
  perform pg_catalog.pg_advisory_xact_lock(7007, 1);

  if bootstrap_user_id is null
     or bootstrap_user_id = '00000000-0000-0000-0000-000000000000' then
    raise exception 'Reemplaza el UUID de ejemplo por el UUID verificado de Auth.';
  end if;

  if confirmation_phrase is distinct from 'ASIGNAR_SUPER_ADMIN_A_LA_CUENTA_VERIFICADA' then
    raise exception 'Confirma explícitamente la asignación después de verificar el UUID.';
  end if;

  if not exists (select 1 from auth.users where id = bootstrap_user_id) then
    raise exception 'El UUID indicado no corresponde a una cuenta de Supabase Auth.';
  end if;

  if not exists (
    select 1 from public.profiles
    where id = bootstrap_user_id and status = 'active'
  ) then
    raise exception 'La cuenta no tiene un perfil activo; no se asignó el privilegio.';
  end if;

  if exists (
    select 1 from public.platform_roles where role = 'super_admin'
  ) then
    raise exception 'Ya existe un registro de super_admin; no se asignó otro.';
  end if;

  insert into public.platform_roles (user_id, role, status)
  values (bootstrap_user_id, 'super_admin', 'active');
end;
$$;
