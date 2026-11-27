# Integración segura de Supabase

## Registro de usuarios por email y contraseña

`/register` usa `auth.signUp` por SSR. No asigna roles: el trigger crea únicamente el perfil. Para que la demostración funcione sin SMTP, el propietario debe revisar manualmente el Dashboard del proyecto correcto:

1. En **Authentication → General Configuration**, activar **Allow new users to sign up**.
2. En **Authentication → Sign In / Providers → Email**, habilitar email/contraseña y desactivar **Confirm email**. Supabase confirmará automáticamente estos correos y entregará sesión en el registro. Es un ajuste para demo; para producción, mantener confirmación y configurar SMTP.
3. En **Authentication → URL Configuration**, agregar `http://localhost:4321/auth/callback` como Redirect URL.

No se modificó configuración remota. Si **Confirm email** permanece activo, el usuario no tendrá sesión hasta confirmar el correo; la confirmación requiere entrega de email. Referencias: [configuración general de Auth](https://supabase.com/docs/guides/auth/general-configuration), [autenticación con contraseña y email](https://supabase.com/docs/guides/auth/passwords).

## Prompt 007.1.2 — Preparación de aplicación remota

**Estado al 2026-11-25:** esta guía se creó antes de la aplicación remota. Después, el usuario reportó que aplicó la migración y pasó 8/8 verificaciones en `your Supabase project`. No se conectó a Supabase remoto desde este entorno; ver sección actual de integración remota abajo.

Resultados reportados: PostgreSQL 17.12; sin tablas/vistas públicas ni conflictos de tablas, funciones o triggers; `gen_random_uuid()` disponible; `pgcrypto` 1.3; cuenta de prueba encontrada; 1 usuario Auth. No se copió UUID real a Git.

La consulta inicial del preflight falló con `ERROR 22004: null values cannot be formatted as an SQL identifier`: `format('%I', NULL)` recibía valores NULL producidos por `LEFT JOIN` dentro de agregaciones de conflictos. Se corrigieron las agregaciones de tablas, funciones y triggers con `FILTER (WHERE <alias>.oid IS NOT NULL)`. El usuario reportó ejecución exitosa de la versión corregida. No registrar detalles personales de la cuenta.

Hash SHA-256 confirmado del archivo validado por pgTAP local 43/43:

~~~text
3FE6D4FE5E46D189097A0021CD2B5C72BAFA6CB0FC1F2B1C2BBC3F1EDF38F8DB  supabase/migrations/20261125034737_multi_tenant_roles_foundation.sql
~~~

El archivo original no contiene `BEGIN;` ni `COMMIT;` de nivel superior. Sus `BEGIN` son bloques PL/pgSQL. No se encontraron comandos incompatibles con una transacción (`CREATE INDEX CONCURRENTLY`, `VACUUM`, creación/borrado de bases o `REINDEX CONCURRENTLY`). El DDL, funciones, triggers, grants y backfill admiten transacción PostgreSQL explícita.

Auxiliares preparados, no ejecutados:

- `supabase/manual/apply_multi_tenant_roles_remote.sql`: transacción explícita alrededor del contenido íntegro de la migración. El hash SHA-256 del bloque embebido coincide con el original. Este auxiliar **no es una segunda migración** y no debe copiarse a `supabase/migrations/`.
- `supabase/manual/verify_multi_tenant_roles_remote.sql`: solo consultas `SELECT`; no devuelve UUIDs, correos ni metadata.

### Aplicación manual previa — instrucciones históricas

1. Abrir Supabase Dashboard y seleccionar `your Supabase project`; confirmar el proyecto en pantalla.
2. Entrar a **SQL Editor** y crear una consulta nueva.
3. Abrir `supabase/manual/apply_multi_tenant_roles_remote.sql` localmente; copiar el archivo completo.
4. Pegar y ejecutar todo el contenido una sola vez. No separar sentencias ni ejecutar la migración original por segunda vez.
5. Si SQL Editor informa éxito, abrir otra consulta, ejecutar el contenido completo de `supabase/manual/verify_multi_tenant_roles_remote.sql` y comparar con los resultados esperados que aparecen en ese archivo y abajo.
6. No ejecutar el bootstrap. Esta migración no asigna roles.

Si aparece cualquier error, detenerse. No volver a ejecutar el auxiliar ni fragmentos de la migración. Guardar el mensaje y revisar el estado mediante consultas de solo lectura; pedir diagnóstico antes de reparar o repetir.

Resultados esperados de la verificación: 4 tablas, las 4 con RLS; 21 restricciones; 8 índices; 5 políticas; 5 triggers; 3 RPC. Grants: `anon` sin SELECT; `authenticated` con SELECT y sin INSERT/UPDATE de tabla/DELETE; únicamente `profiles.full_name` admite UPDATE por columna. En RPC y helpers, `anon_execute=false`, `authenticated_execute=true`; las 7 funciones privilegiadas usan `SECURITY DEFINER` y `search_path=""`. `private.set_updated_at` no es SECURITY DEFINER ni ejecutable directamente por usuarios.

Conteos esperados: `usuarios_auth=1`, `perfiles=1`, `usuarios_sin_perfil=0`, `establecimientos=0`, `roles_globales=0`, `membresias=0`. `rls_habilitado=true` para cada tabla.

Esta instrucción describe el estado previo. Estado actual reportado por el usuario: aplicación remota, sincronización del historial y Super Admin operativo. No se reconectó para corroborarlo.

### Historial de migraciones

Supabase registra migraciones en `supabase_migrations.schema_migrations`. La ejecución manual desde SQL Editor no añade necesariamente el timestamp al historial. La guía oficial recomienda, si el esquema ya se aplicó y verificó pero falta su registro, marcar solo el historial mediante `migration repair`; el comando **no ejecuta SQL**: [Database migrations — Diagnosing and fixing sync errors](https://supabase.com/docs/guides/deployment/database-migrations).

CLI disponible: Supabase 3.4.0. Sin vincular el proyecto, el procedimiento posterior a la aplicación/verificación y autorización es obtener el project ref de la URL del Dashboard y ejecutar interactivamente:

~~~powershell
npm exec --no -- supabase migration repair 20261125034737 --status applied --remote=PROJECT_REF
npm exec --no -- supabase migration list --remote=PROJECT_REF
~~~

CLI v3 apunta a local por defecto; `--remote=PROJECT_REF` elige el remoto explícitamente. `migration repair` modifica el historial remoto; no usar `--yes`, `supabase link` ni `db push`. No editar manualmente `supabase_migrations.schema_migrations`.

Estado reportado después: el usuario ejecutó `supabase migration repair 20261125034737 --status applied --remote=PROJECT_REF`; CLI devolvió `[20261125034737] => applied`. La consulta posterior mostró `20261125034737` en Local y Remote. Proyecto reportado: `your Supabase project`; ref `PROJECT_REF`. No repetir `repair` ni ejecutar la migración de nuevo. Este resultado lo reportó el usuario; no se reconectó para corroborarlo.

## Estado al preparar Prompt 007.1.2

Proyecto destino: your Supabase project. Pruebas locales de Prompt 007.1.1.

- Migración auditada y aplicada en Supabase local.
- No se consultó ni modificó el proyecto remoto durante esa actividad.
- No se ejecutó el bootstrap ni se asignó un rol.
- SQL: supabase/migrations/20261125034737_multi_tenant_roles_foundation.sql.
- Bootstrap: supabase/bootstrap/assign_first_super_admin.sql.
- pgTAP local: 43/43 aprobadas. PostgREST local: comprobado con sesiones Auth ficticias.
- En esa actividad, la aplicación remota esperaba autorización explícita. El usuario la aplicó posteriormente, según su reporte.

## Auditoría y correcciones

- Todas las sentencias del DDL admiten transacción. No hay DROP, CREATE INDEX CONCURRENTLY, side effects externos ni modificaciones a auth.users. No se añadieron BEGIN/COMMIT: Supabase administra la transacción del migrator; límites embebidos pueden dejar objetos aplicados sin registrar la versión.
- El trigger hace backfill de usuarios existentes con ON CONFLICT DO NOTHING y crea perfiles para nuevos usuarios. No asigna roles. Metadata solo inicializa el nombre descriptivo; no participa en autorización. Nombres largos se recortan para evitar bloquear altas de Auth.
- Se retiró el índice parcial de platform_roles porque duplicaba la PK para el único rol permitido.
- Se corrigió una carrera en set_store_membership: el UPSERT solo cambia una fila existente si el actor es super_admin o el rol almacenado sigue siendo customer. store_admin no puede degradar un administrador por concurrencia.
- SECURITY DEFINER usa search_path = '' y nombres calificados. Helpers viven en private. RPC públicas requieren identidad y rol activos; no existe RPC que otorgue super_admin.
- RLS habilitada en cuatro tablas. anon sin grants; authenticated recibe SELECT según políticas. Solo puede actualizar profiles.full_name. Sin INSERT/DELETE directo ni cambios de roles/estados.
- FKs usan ON DELETE RESTRICT. Baja por status; sin cascadas destructivas.
- Bootstrap requiere UUID no sentinel, frase de confirmación, usuario Auth y perfil activo. Solo SQL Editor; sin RPC/navegador.
- La prueba pgTAP simula anon/authenticated y JWT sub con IDs sintéticos. Setup corre como rol de migración. Las 43 aserciones RLS se evalúan como los roles de aplicación, no como postgres.

## Entorno PostgreSQL local

- Docker Desktop 4.43.2; Engine 28.3.2, Linux/WSL2. `docker version`, `docker info` y `docker ps` respondieron correctamente.
- Supabase CLI 3.4.0 disponible vía `npm exec --no --`; sin instalación en `package.json`.
- Configuración: `supabase/config.jsonc`, formato generado por CLI v3. `project_id=local Supabase project`; migraciones activadas; seed desactivado porque no existe seed file; URLs Auth apuntan a `localhost:4321`.
- PostgreSQL local 17.12.0.002 en `127.0.0.1:54322`; API local `http://127.0.0.1:54321`; Studio `http://127.0.0.1:54323`.
- La migración se aplicó al iniciar la instancia local. `supabase migration list` confirmó `20261125034737` en la base local.
- Catálogo: 4/4 tablas con RLS; 21 restricciones; 8 índices; 5 políticas; 5 triggers; 3 RPC solo ejecutables por `authenticated`; anon sin privilegios de tablas. Fixtures quedaron limpios.
- pgTAP: 43/43 aprobadas. PostgREST: sesión propia permitida; lecturas de otro tenant vacías; RPC entre tenants devuelve 403; anon devuelve 401.
- Concurrencia: dos transacciones independientes reprodujeron la carrera. La RPC concurrente fue rechazada con SQLSTATE `42501`; la membresía terminó `store_admin:active`.
- `psql` no está instalado en Windows; CLI ejecutó pgTAP en su contenedor oficial y verificaciones ad hoc usaron `psql` dentro del contenedor PostgreSQL local.
- Docker informó `DOCKER_INSECURE_NO_IPTABLES_RAW is set`. Aunque se creó la red Docker con opción de bind a loopback y las URLs del CLI son loopback, `docker ps` muestra algunos puertos publicados en `0.0.0.0`. No tratar el stack como aislado de una red no confiable; detenerlo al terminar.
- Vector aparecía reiniciándose con código 0. No afectó a Postgres, Auth ni PostgREST; no se pudo conservar el contenedor para inspeccionar sus logs tras `supabase stop`. No se modificó Windows.
- La pila se detuvo al finalizar; `supabase stop` conservó los volúmenes locales. No quedan contenedores `local Supabase project` activos.

Desde PowerShell, en `repository root`:

~~~powershell
docker network create --driver bridge --opt 'com.docker.network.bridge.host_binding_ipv4=127.0.0.1' local Supabase project
npm exec --no -- supabase start --network-id local Supabase project
npm exec --no -- supabase status
npm exec --no -- supabase test db --network-id local Supabase project supabase/tests/multi_tenant_rls_test.sql
npm exec --no -- supabase stop
~~~

La red solo se crea una vez; si ya existe, omitir `docker network create`. CLI v3 ejecuta comandos de base local por defecto; no usar `--remote`. No ejecutar `supabase db reset`: puede borrar datos locales.

No ejecutar supabase db reset: puede borrar datos locales. No apuntar pgTAP al proyecto remoto.

## Aplicación manual posterior

No ejecutar estos pasos hasta recibir autorización explícita del usuario.

1. Abrir Supabase Dashboard y seleccionar your Supabase project.
2. Abrir SQL Editor.
3. Ejecutar por separado las consultas previas de esta guía. Son solo lectura.
4. Si hay conflictos de nombres, detenerse y comparar estructura, datos, RLS y propietarios.
5. Abrir el archivo supabase/migrations/20261125034737_multi_tenant_roles_foundation.sql. Copiarlo completo.
6. Tras autorización, pegar el archivo entero como una sola consulta y ejecutarlo una vez. No incluir el bootstrap.
7. Ejecutar consultas posteriores de solo lectura.
8. Confirmar perfil para todas las cuentas Auth, cero roles y cero membresías iniciales.
9. Abrir http://localhost:4321/login y probar la cuenta existente. No compartir credenciales.
10. Si alguna verificación falla, detenerse. No reintentar ni ejecutar bootstrap hasta entender el estado.

La edición SQL Editor no registra por sí sola el timestamp en supabase_migrations.schema_migrations. Coordinar historial antes de aplicar el mismo cambio en otro entorno.

## Integración remota reportada y sincronización del historial

Al cierre de la verificación 007.2.2, el usuario reportó que aplicó `20261125034737_multi_tenant_roles_foundation.sql`, que las ocho verificaciones pasaron y que aún no había roles ni membresías. Más adelante reportó la asignación operativa del Super Admin y el alta de las migraciones siguientes. Son resultados reportados, no corroborados conectándose al proyecto.

### Prompt 007.2.1 — Auditoría remota de seguridad

El usuario ejecutó la consulta corregida en Supabase SQL Editor y reportó 192 filas: 96 privilegios de tablas, 60 de columnas, 24 de funciones y 12 de schemas. Reportó cero privilegios inesperados, `search_path` seguro en 8/8 funciones, 7 funciones `SECURITY DEFINER`, una `SECURITY INVOKER`, las 3 RPC restringidas a `authenticated`, cero `GRANT OPTION` efectivo, `PUBLIC`/`anon` sin permisos en las cuatro tablas, `authenticated` con SELECT y UPDATE solo sobre `profiles.full_name`.

La primera ejecución de `supabase/manual/verify_remote_security_privileges.sql` falló con `ERROR 22023: ACL arrays must be one-dimensional`. El usuario compartió la corrección: pasar a `aclexplode` solo ACL cuya `cardinality` sea mayor que cero y convertir ACL nulas/vacías a `NULL::aclitem[]`. Se aplicó a tablas, columnas, funciones y schemas; los ACL de tabla/función/schema conservan `acldefault` cuando el catálogo los devuelve NULL. Para PUBLIC en columnas se suma el grant de columna y el heredado de tabla; las funciones `has_*_privilege` reciben OID. El error y la causa corresponden al informe del usuario; no se conectó al remoto para reproducirlos.

Resultados de catálogo no demuestran autorización efectiva por identidad, RLS ni SSR. Mantener separadas estas limitaciones y las pruebas funcionales de roles.

Se añadió `supabase/tests/acl_array_guard_test.sql` con tres aserciones pgTAP para ACL nula, ACL vacía y conservación de `acldefault`. **Preparada, no ejecutada**: requiere Supabase/PostgreSQL local; Docker no se inició. Comando para un entorno local autorizado, si Docker está disponible:

~~~powershell
npm exec --no -- supabase test db --network-id local Supabase project supabase/tests/acl_array_guard_test.sql
~~~

### Prompt 007.2.2 — Historial remoto

CLI `3.4.0` reportado por usuario: ejecutó `supabase migration repair 20261125034737 --status applied --remote=PROJECT_REF`; recibió `[20261125034737] => applied`. `migration list` posterior mostró `20261125034737` en Local y Remote. Proyecto `your Supabase project`, ref `PROJECT_REF`. No volver a ejecutar `repair` ni la migración. Resultado reportado por usuario, sin reconexión independiente. Auditoría de catálogo e historial no prueban autorización funcional de cada rol.

## Inspección de grants y funciones

### Cierre agrupado de Storage y Mi Perfil — completado

La migración `supabase/migrations/20261126031343_profile_settings.sql` agrega `profiles.avatar_path`, habilita su actualización solo para el usuario dueño y crea el bucket privado `nexocredit-avatars` con políticas RLS de lectura, carga y borrado por carpeta. No altera cuentas Auth existentes ni asigna roles. La edición del nombre sigue limitada a `profiles.full_name`; correo y contraseña se procesan mediante Supabase Auth desde Astro SSR.

**Cierre remoto confirmado por el propietario — 2026-11-26:** proyecto `your Supabase project` (`PROJECT_REF`). El preflight agrupado de tres correcciones de Storage y Mi Perfil pasó 9/9; la aplicación agrupada terminó correctamente; el verificador final pasó 9/9. Se ejecutó `migration repair` para `20261125233056`, `20261125233849`, `20261125234950` y `20261126031343`. `migration list` confirma 10/10 versiones sincronizadas entre Local y Remote. La migración de notificaciones `20261126010000` ya estaba aplicada, verificada y sincronizada.

No volver a aplicar ni reparar estas cuatro migraciones ni la migración de notificaciones. El resultado fue confirmado por el propietario; no se hizo una conexión remota independiente desde este agente.

Las 19 aserciones pgTAP de `supabase/tests/profile_settings_test.sql` corresponden a verificación local previa. Las comprobaciones funcionales de la página Mi Perfil siguen pendientes en la matriz de interfaz. El cambio de correo depende de la configuración de confirmación de Supabase Auth.

`supabase/manual/verify_remote_security_privileges.sql` es una sola consulta de solo lectura y devuelve una tabla con ACL directas, privilegios efectivos y `GRANT OPTION` de `anon`, `authenticated` y `PUBLIC`, grants por columna de `profiles`, permisos `EXECUTE`, `SECURITY DEFINER`, `search_path` y acceso a esquemas `public` y `private`.

Contra la migración, esperar: cero permisos de tabla para `anon`/`PUBLIC`; `authenticated` con SELECT en cuatro tablas y sin INSERT/DELETE/TRUNCATE/REFERENCES/TRIGGER/MAINTAIN; sin ACL directa de UPDATE a nivel tabla. `effective_privilege` de UPDATE puede ser true en `profiles` porque `has_table_privilege` también detecta grants por columna; confirmar `profiles.full_name` como única columna con UPDATE y las demás sin ese grant. Todos los `GRANT OPTION` deben ser false para los tres principals. Esperar cero EXECUTE para `anon`/`PUBLIC`; EXECUTE de helpers internos y RPC para `authenticated`; `search_path=""` en las funciones esperadas; `private` sin USAGE/CREATE para `anon`/`PUBLIC` y USAGE para `authenticated`. `public.USAGE` puede estar concedido por configuración por defecto; `CREATE` debe ser falso para esos principals. PostgreSQL 17 incluye `MAINTAIN` entre los privilegios de tabla, por eso la consulta lo inspecciona. Comparar filas completas, incluyendo herencia de roles y ACL directas. [PostgreSQL 17: Privileges](https://www.postgresql.org/docs/17/ddl-priv.html)

Una discrepancia requiere detenerse y revisar la definición de migración, roles heredados y configuración de schemas expuestos. El catálogo no sustituye las pruebas de autorización en PostgREST, SSR ni RLS.

## Prompt 007.2.3 — Preparación del primer Super Admin

Asignación aún pendiente. No ejecutar hasta que el usuario revise y apruebe el procedimiento.

1. En Dashboard, confirmar proyecto `your Supabase project` y ref `PROJECT_REF`; abrir Authentication → Users.
2. Copiar localmente el UUID de la cuenta objetivo. No enviarlo por chat ni guardarlo en Git.
3. En `supabase/manual/verify_first_super_admin_preflight_remote.sql` y `supabase/manual/verify_first_super_admin_remote.sql`, reemplazar el UUID cero por el mismo UUID objetivo. Ejecutar primero el preflight en SQL Editor.
4. Continuar solo si el preflight indica 1 usuario Auth, 1 perfil, 1 perfil activo, cero `platform_roles`, cero Super Admin, cero establecimientos y cero membresías; `usuario_objetivo_existe=true` y `perfil_objetivo_activo=true`.
5. Abrir `supabase/bootstrap/assign_first_super_admin.sql` en un editor local. Reemplazar el UUID cero de `bootstrap_user_id` por el verificado; reemplazar `PENDIENTE` por `ASIGNAR_SUPER_ADMIN_A_LA_CUENTA_VERIFICADA`.
6. Copiar y ejecutar el bloque completo una sola vez en SQL Editor del proyecto confirmado. Esperar ejecución exitosa (`DO` o “Success. No rows returned”); no repetir ante error hasta revisar estado.
7. Ejecutar `supabase/manual/verify_first_super_admin_remote.sql`. Esperado: Super Admin activo, Super Admin objetivo activo, perfil objetivo activo, una fila de rol, cero membresías y cero establecimientos; todas las filas `correcto=true`.
8. Si proyecto, preflight, resultado `DO` o verificación posterior difieren, detenerse y no asignar ni corregir filas manualmente.

Ambos SQL de verificación devuelven conteos/booleanos sin UUID ni datos personales. El bootstrap es una sentencia `DO` atómica; no crea endpoints, establecimientos ni membresías; no modifica `auth.users`, RLS ni políticas.

El lock serializa este bootstrap; un operador privilegiado podría insertar un rol por SQL fuera de ese lock. La migración no impone unicidad global de `super_admin`. Mantener la asignación fuera de otras rutas SQL y revisar el resultado antes de usar la cuenta.

## Pruebas posteriores del Super Admin

Después de que el usuario ejecute el bootstrap y confirme el SQL posterior, no declarar aprobaciones hasta que confirme manualmente los ocho puntos:

1. Login con la cuenta existente.
2. La aplicación SSR reconoce `super_admin`.
3. `/app` redirige a `/app/admin`.
4. `/app/admin` está permitido.
5. `/app/store` está denegado sin membresía activa.
6. `/app/customer` está denegado sin membresía activa.
7. F5 conserva la sesión y la autorización.
8. Logout funciona; rutas privadas sin sesión redirigen a `/login`.

Super Admin no adquiere Store Admin ni Customer sin membresía activa y establecimiento activo seleccionados.

La implementación SSR lee perfil, rol y membresías con la sesión verificada; no usa `localStorage` ni `user_metadata` como permisos. Los datos remotos reales de tienda y clientes todavía no se han probado.

## Plan aislado de pruebas de roles restantes

### Continuación de Prompt 007 Final

La verificación de entorno confirmó Docker Engine 28.3.2 activo y sin contenedores. `supabase status` no encontró `supabase_db_local Supabase project`. Docker aún reporta `DOCKER_INSECURE_NO_IPTABLES_RAW`; existen antecedentes de puertos locales publicados en `0.0.0.0` y una incidencia de Vector. Por este riesgo documentado, no se inició Supabase ni se cambiaron ajustes globales de Docker. Las 3 regresiones ACL y la suite pgTAP requieren un entorno local seguro disponible.

La prueba web nueva cubre decisiones SSR para URL directa a rutas admin/store/customer, membresías múltiples, rol cruzado, error de autorización y selección válida. La prueba real con sesión Super Admin sigue pendiente junto con bootstrap remoto manual. No se conectó a Supabase ni se asignaron roles.

No crear fixtures en el remoto compartido `your Supabase project`. Para Store Admin A/B, Customer A/B, usuario sin rol, usuario inactivo y establecimiento inactivo, usar un proyecto Supabase local desechable aislado de red o un proyecto de pruebas dedicado aprobado. Crear identidades, dos tiendas y membresías sintéticas solo en ese entorno; probar SSR y PostgREST con sesión individual de cada usuario y confirmar denegaciones cruzadas. Aplicar pgTAP también en PostgreSQL local. Al terminar, detener y eliminar el entorno aislado completo; no ejecutar limpieza destructiva sobre un proyecto compartido. Los resultados locales y remotos deben registrarse por separado.

## Consultas previas

No muestran correos, nombres ni identificadores de personas.

### Nombres de tablas objetivo

~~~sql
select target.name, to_regclass('public.' || target.name) as public_object
from unnest(array['profiles', 'stores', 'platform_roles', 'store_memberships']) as target(name)
order by target.name;
~~~

Esperado: cuatro filas con public_object NULL. Si existe una tabla, no adoptar ni sobrescribirla sin revisar.

### Tablas de negocio previas

~~~sql
select table_name
from information_schema.tables
where table_schema = 'public'
  and table_type = 'BASE TABLE'
  and table_name = any (array[
    'customers', 'products', 'sales', 'installments', 'payments',
    'credit_conditions', 'store_memberships', 'platform_roles'
  ])
order by table_name;
~~~

Esperado: ninguna fila. Cualquier resultado requiere revisión.

### Funciones con nombres que usará la migración

~~~sql
select n.nspname as schema_name,
       p.proname as function_name,
       pg_get_function_identity_arguments(p.oid) as arguments,
       p.prosecdef as security_definer,
       p.proconfig as settings
from pg_proc as p
join pg_namespace as n on n.oid = p.pronamespace
where p.proname = any (array[
  'set_updated_at', 'create_profile_for_auth_user',
  'is_super_admin', 'has_store_role', 'is_active_member',
  'create_store', 'update_store', 'set_store_membership'
])
order by n.nspname, p.proname, arguments;
~~~

Esperado: sin colisiones en public/private.

### Triggers de Auth y tablas objetivo

~~~sql
select n.nspname as schema_name,
       c.relname as table_name,
       t.tgname as trigger_name,
       p.proname as function_name
from pg_trigger as t
join pg_class as c on c.oid = t.tgrelid
join pg_namespace as n on n.oid = c.relnamespace
join pg_proc as p on p.oid = t.tgfoid
where not t.tgisinternal
  and (
    (n.nspname = 'auth' and c.relname = 'users')
    or c.relname = any (array['profiles', 'stores', 'platform_roles', 'store_memberships'])
  )
order by n.nspname, c.relname, t.tgname;
~~~

Auth puede tener triggers propios de Supabase. No debe existir el trigger on_auth_user_created_create_profile ni triggers *_set_updated_at de esta migración.

### Usuarios y extensiones

~~~sql
select count(*) as auth_user_count from auth.users;

select extname, extversion
from pg_extension
where extname = any (array['pgcrypto', 'pgtap'])
order by extname;
~~~

La primera consulta solo devuelve cantidad. La migración no necesita extensión para gen_random_uuid() en Supabase Postgres. pgTAP solo aplica a pruebas locales; no instalarlo remotamente para esta fase.

## Consultas posteriores

Solo después de autorización y aplicación completa.

### RLS habilitado

~~~sql
select namespace.nspname as schema_name,
       relation.relname as table_name,
       relation.relrowsecurity as rls_enabled,
       relation.relforcerowsecurity as force_rls
from pg_class as relation
join pg_namespace as namespace on namespace.oid = relation.relnamespace
where namespace.nspname = 'public'
  and relation.relname = any (array['profiles', 'stores', 'platform_roles', 'store_memberships'])
  and relation.relkind = 'r'
order by relation.relname;
~~~

Esperado: cuatro filas, rls_enabled = true.

### Políticas instaladas

~~~sql
select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
  and tablename = any (array['profiles', 'stores', 'platform_roles', 'store_memberships'])
order by tablename, policyname;
~~~

Esperado: profiles_select_authorized, profiles_update_self_name, stores_select_authorized, platform_roles_select_self_or_super_admin y memberships_select_authorized. Sin políticas INSERT/DELETE ni USING (true).

### Funciones y permisos EXECUTE

~~~sql
select n.nspname as schema_name,
       p.proname as function_name,
       p.prosecdef as security_definer,
       p.proconfig as settings,
       has_function_privilege('anon', p.oid, 'EXECUTE') as anon_execute,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_execute
from pg_proc as p
join pg_namespace as n on n.oid = p.pronamespace
where p.proname = any (array[
  'create_profile_for_auth_user', 'is_super_admin', 'has_store_role', 'is_active_member',
  'create_store', 'update_store', 'set_store_membership'
])
order by n.nspname, p.proname;
~~~

Esperado: helpers/RPC con search_path vacío y SECURITY DEFINER; anon_execute false. Helpers y RPC: authenticated_execute true. Trigger function no debe estar expuesta a ejecución directa. En Dashboard → Project Settings → API → Exposed schemas, confirmar que private no esté expuesto.

### Perfil, privilegios y membresías iniciales

~~~sql
select count(*) as auth_users_without_profile
from auth.users as auth_user
left join public.profiles as profile on profile.id = auth_user.id
where profile.id is null;

select count(*) as platform_roles
from public.platform_roles;

select count(*) as memberships from public.store_memberships;
~~~

Esperado: cero cuentas sin perfil; cero roles de plataforma; cero membresías. Si hay valores inesperados, no continuar.

### Grants y protección de columnas

~~~sql
select target.table_name,
  has_table_privilege('anon', 'public.' || target.table_name, 'SELECT') as anon_select,
  has_table_privilege('authenticated', 'public.' || target.table_name, 'SELECT') as auth_select,
  has_table_privilege('authenticated', 'public.' || target.table_name, 'INSERT') as auth_insert,
  has_table_privilege('authenticated', 'public.' || target.table_name, 'DELETE') as auth_delete
from (values ('profiles'), ('stores'), ('platform_roles'), ('store_memberships')) as target(table_name)
order by target.table_name;

select
  has_column_privilege('authenticated', 'public.profiles', 'full_name', 'UPDATE') as auth_update_full_name,
  has_column_privilege('authenticated', 'public.profiles', 'status', 'UPDATE') as auth_update_status;
~~~

Esperado primera consulta por tabla: false, true, false, false. Segunda: true, false. Las demás mutaciones directas son revocadas; operaciones administrativas usan RPC protegidas.

## Login existente

Después de los chequeos SQL, abrir localmente http://localhost:4321/login. Iniciar sesión con la cuenta existente; confirmar redirección a /app y persistencia tras recargar. Sin rol, /app mostrará cuenta pendiente. Si falla lectura del esquema, rutas privadas deniegan acceso. No compartir contraseña, token ni capturas con datos personales.

## Fases 08–09 — migración de clientes y catálogo

Migración nueva: `supabase/migrations/20261125061311_business_management.sql`. No modifica `20261125034737`; no se ejecutó local ni remotamente en esta actividad. Garantiza que la extensión relocatable `pgcrypto` quede en `extensions`, porque el código usa explícitamente `extensions.gen_random_bytes` y `extensions.digest`. El auxiliar `supabase/manual/apply_business_management_remote.sql` contiene la migración completa, con `BEGIN;` y `COMMIT;`. Es archivo de aplicación manual, no una segunda migración. El bloque central se comparó byte a byte tras normalizar únicamente los saltos exteriores; coincide con el SQL fuente. Las sentencias son compatibles con una transacción PostgreSQL.

`supabase/manual/verify_business_management_remote.sql` solo contiene consultas de lectura. Devuelve conteos de tablas, restricciones, índices, políticas, triggers, funciones, grants y filas agregadas; no lista UUID, correo ni nombres. Resultado previsto: 4 tablas nuevas; RLS en las 4; 47 restricciones; 13 índices; 7 políticas de tabla y 3 de Storage; 2 triggers; 3 funciones de negocio (dos RPC públicas y helper privado); las dos RPC con `SECURITY DEFINER`; bucket privado correcto. Conteos de filas empiezan en cero si no se crean datos de prueba.

Procedimiento manual, solo tras aprobar la revisión de fase:

1. Confirmar en Supabase Dashboard el proyecto `your Supabase project` y que la migración `20261125061311` no se haya aplicado ya. Si alguna tabla/función/bucket ya existe o el estado no coincide, detenerse.
2. En SQL Editor, abrir una consulta nueva y pegar íntegro `apply_business_management_remote.sql`. Ejecutar una vez, como una sola transacción.
3. Ante error, no volver a ejecutar ni dividir el archivo. Copiar el error sin datos personales; transacción abortada debe revertir el bloque. Antes de reintentar, ejecutar la verificación de solo lectura y revisar las tablas/bucket/funciones.
4. Solo tras mensaje de éxito, ejecutar íntegro `verify_business_management_remote.sql`. Confirmar 4 tablas, RLS, privilegios esperados, funciones seguras y conteos de inicio. No compartir la salida con datos personales; esta consulta no debe devolverlos.
5. La ejecución en SQL Editor no sincroniza `supabase_migrations.schema_migrations`. No usar `db push`, `migration repair` ni `supabase link` en este procedimiento. Tras confirmación del estado y autorización posterior, decidir el registro de historial con la CLI, sin volver a ejecutar el contenido SQL.

El archivo `supabase/tests/business_management_test.sql` prepara 12 pruebas pgTAP en transacción con fixtures sintéticos. No se ejecutó porque Supabase local requiere Docker y persiste la advertencia de seguridad ya documentada. No apuntar estas pruebas al remoto compartido.

## Fases 10–12 — preparación manual pendiente

Las convenciones financieras vigentes se documentan en `docs/FINANCIAL_ENGINE.md`.

Migraciones pendientes en orden: `20261125061311_business_management.sql`, después `20261125090000_financial_operations.sql`. Auxiliar consolidado: `supabase/manual/apply_pending_business_financial_remote.sql`; bloque íntegro de ambos archivos canónicos con una transacción. No es una migración adicional ni se copia a `supabase/migrations/`.

Procedimiento futuro, no ejecutado:

1. Revisar y confirmar manualmente el proyecto de Supabase destino en Dashboard.
2. Comprobar que la migración 08–09 todavía no está aplicada. Si existe parcial o totalmente, detenerse; no repetir el SQL.
3. Abrir SQL Editor. Pegar el auxiliar completo y ejecutarlo como una sola consulta. Envuelve ambas migraciones en una transacción; cualquier error debe revertir el bloque.
4. Ante error, no reintentar. Guardar mensaje y consultar catálogos de solo lectura antes de decidir corrección.
5. Tras éxito, ejecutar `supabase/manual/verify_business_financial_remote.sql`; comparar: 6 tablas financieras; RLS en las 6; 6 políticas de lectura; `authenticated` solo SELECT, sin escrituras; cuatro funciones `SECURITY DEFINER` con `search_path` vacío; ejecución solo `service_role`; conteos financieros iniciales en cero; columnas `credit_used` y `moratory_capitalization_frequency` presentes; `authenticated_customer_update=false`.
6. Verificar Data API en Supabase Dashboard. Desde abril de 2026, tablas nuevas no necesariamente se exponen automáticamente. Exponer solo `public` requerido y conservar grants/RLS mínimos. SQL Editor y SSR con API verificada no sustituyen esa comprobación.
7. Solo después de verificar y recibir autorización específica para sincronizar historial, usar CLI con referencia del proyecto ya confirmada. No hacer `supabase link` ni `db push`. Registrar las dos versiones como aplicadas, sin reejecutar SQL:

~~~powershell
npm exec --no -- supabase migration repair 20261125061311 20261125090000 --status applied --remote=PROJECT_REF
npm exec --no -- supabase migration list --remote=PROJECT_REF
~~~

No se consultó ni modificó Supabase remoto; no se ejecutó `repair`, `db push`, bootstrap ni Docker. pgTAP `supabase/tests/financial_operations_test.sql` prepara 48 comprobaciones de RLS/grants, idempotencia, límite, moneda, baja, pago completo y rechazo de cobros cuando la tienda está inactiva. No se ejecutó por alerta Docker documentada. Las escrituras de ventas/clientes requieren `SUPABASE_SERVICE_ROLE_KEY` local en `.env`, solo servidor Astro; nunca usar esa clave en navegador.

## Fases 08–14 — integración manual consolidada pendiente

### Migraciones en orden

El auxiliar `supabase/manual/apply_phases_08_14_remote.sql` contiene íntegramente, en orden, `20261125061311_business_management.sql`, `20261125090000_financial_operations.sql` y `20261125100000_platform_analytics.sql`. Está envuelto en una transacción explícita y no incluye `20261125034737`, que el usuario reportó aplicada. No es una cuarta migración. Las tres fuentes se mantienen en `supabase/migrations/` y son el origen canónico. No se incluyen bootstrap, asignaciones de rol, UUID, credenciales, datos de demo ni operaciones destructivas.

### Procedimiento para el usuario, aún no ejecutado

1. En Supabase Dashboard, confirmar **antes de abrir SQL Editor** proyecto `your Supabase project`, Reference ID `PROJECT_REF`, y que `20261125034737` sigue aplicada. No ejecutar bootstrap.
2. Ejecutar `supabase/manual/preflight_phases_08_14_remote.sql`. Detenerse si falta cualquiera de las cuatro tablas base, falta Storage, hay conflictos de nombre en objetos objetivo o políticas, o si el bucket `nexocredit-catalog` existe con configuración distinta de privada/5 MiB/JPEG-PNG-WebP. Conteo Super Admin es informativo; no asignar ni duplicar roles.
3. Confirmar que las diez tablas nuevas y `get_platform_analytics()` no existan. Si ya existen o el preflight muestra estado parcial, no aplicar ni reparar; revisar catálogos.
4. Abrir `supabase/manual/apply_phases_08_14_remote.sql`, copiar el archivo íntegro y ejecutarlo una sola vez como una consulta. Es atómico por `BEGIN/COMMIT`; no dividir ni ejecutar las fuentes por separado.
5. Ante error, detenerse y no repetir. Guardar el mensaje sin PII; ejecutar únicamente el verificador de solo lectura. No correr `db push` ni volver a aplicar migraciones.
6. Tras éxito, ejecutar `supabase/manual/verify_phases_08_14_remote.sql`. Esperar: 10 tablas existentes, RLS en las 10; 13 políticas en tablas públicas, 3 políticas Storage; 2 triggers `set_updated_at`; 8 funciones en total, incluida la función auxiliar privada; `search_path` vacío en `SECURITY DEFINER`; `get_platform_analytics()` requiere autenticación y guardia Super Admin; bucket privado válido. Si el preflight confirmó ausencia, conteos de tablas nuevas empiezan en cero. Revisar grants por función/tabla, restricciones/índices y que `anon` no acceda a datos. El verificador no devuelve UUID, correo, nombre ni metadatos personales.
7. Confirmar en Dashboard → API que `public` esté expuesto a Data API si el proyecto requiere exposición explícita. No ampliar grants para sortear RLS.
8. CLI v3.4.0: autenticar interactivamente con `npm exec --no -- supabase login` si hace falta. No pegar tokens/contraseñas en chat. Primero listar estado:

~~~powershell
npm exec --no -- supabase migration list --remote=PROJECT_REF
~~~

Detenerse si las versiones `20261125061311`, `20261125090000`, `20261125100000` figuran en estado inesperado o aparecen versiones desconocidas. Solo tras verificar SQL completo y obtener aprobación específica para sincronizar historial, registrar versiones sin ejecutar SQL:

~~~powershell
npm exec --no -- supabase migration repair 20261125061311 20261125090000 20261125100000 --status applied --remote=PROJECT_REF
npm exec --no -- supabase migration list --remote=PROJECT_REF
~~~

La sintaxis se comprobó con ayuda de Supabase CLI 3.4.0; los comandos no se ejecutaron. `migration repair` cambia historial y solo procede después de comprobar la aplicación completa. No usar `supabase link`, `db push`, `migration repair` ni SQL remoto automáticamente.

### Pruebas de base pendientes

`supabase/tests/platform_analytics_test.sql` prepara nueve aserciones; `business_management_test.sql`, 12; `financial_operations_test.sql`, 48. No se ejecutaron porque Docker no se inició por los riesgos documentados. No utilizar el proyecto remoto compartido como sustituto de PostgreSQL aislado. La verificación de catálogos no demuestra autorización funcional, SSR ni concurrencia.

Para nuevos despliegues usar `SUPABASE_SECRET_KEY` en el proceso servidor Astro. Se mantiene temporalmente lectura de la variable local legacy `SUPABASE_SERVICE_ROLE_KEY` para no invalidar entornos existentes; nunca exponerla al navegador.

## Continuación 016.2–016.3 — condiciones y trazabilidad

Estado actualizado por Prompt 016.4: el usuario reporta las cinco migraciones hasta `20261125110000` aplicadas y sincronizadas, Super Admin operativo, 10/10 tablas con RLS, Storage privado, siete triggers de auditoría y cero fichas históricas incompletas. No se consultó el proyecto para corroborarlo.

La migración `supabase/migrations/20261125110000_credit_terms_and_audit_log.sql` no modifica las migraciones previas ni rellena fichas históricas. Añade validación de términos completos para nuevas fichas y cambios financieros, control de máximo de cuotas en snapshots y el log append-only `operation_audit_log`. Las RPC de condiciones quedan explícitamente ejecutables solo por `service_role`; las acciones Astro autentican y autorizan al operador antes de invocarlas. Los pasos manuales siguientes son referencia histórica; **no volver a aplicar ni reparar esta migración** si el estado reportado se mantiene.

### Aplicación futura, manual y con aprobación

1. No ejecutar hasta revisar y aprobar el contenido. Confirmar en Dashboard el proyecto `your Supabase project` (`PROJECT_REF`) y que `20261125110000` no figure aplicada.
2. En SQL Editor, ejecutar primero `supabase/manual/preflight_credit_terms_audit_remote.sql`. Confirmar tablas requeridas presentes, `operation_audit_log` ausente y revisar el conteo agregado de fichas históricas incompletas. La consulta no cambia filas ni muestra PII.
3. En una consulta nueva, ejecutar completo `supabase/manual/apply_credit_terms_audit_remote.sql`, una vez. Contiene íntegra la migración entre `BEGIN` y `COMMIT`; es un auxiliar, no una segunda migración.
4. Si falla, detenerse; no dividir ni repetir. Guardar el error sin datos personales y usar solo el verificador de lectura para revisar estado antes de decidir.
5. Tras resultado exitoso, ejecutar `supabase/manual/verify_credit_terms_audit_remote.sql`. Esperar: tabla de auditoría existente con RLS; dos guardias de condiciones, una guardia de snapshot, siete triggers de auditoría; `anon` y `authenticated` sin EXECUTE en RPC de condiciones; `service_role` con EXECUTE. Fichas históricas incompletas se conservan, sin backfill.
6. Solo después de confirmar el resultado y recibir autorización específica para modificar historial, revisar primero:

   ```powershell
   npm exec --no -- supabase migration list --remote=PROJECT_REF
   ```

   Detenerse ante migraciones inesperadas. Solo si `20261125110000` no figura aplicada, registrar el SQL ya ejecutado sin volver a ejecutarlo:

   ```powershell
   npm exec --no -- supabase migration repair 20261125110000 --status applied --remote=PROJECT_REF
   npm exec --no -- supabase migration list --remote=PROJECT_REF
   ```

   Si falta sesión, usar el flujo interactivo oficial de Supabase CLI; nunca pegar tokens en chat. No usar `db push` ni `supabase link` para esta sincronización manual.

Las 11 aserciones de `supabase/tests/credit_terms_audit_test.sql` están preparadas, no ejecutadas. Docker no se inició por el riesgo documentado. Las suites web/Python sí se ejecutaron localmente; la matriz distingue resultados de integración pendientes.

## Centro de notificaciones — esquema remoto completado

La migración `20261126010000_notifications_center.sql` crea `user_notifications`, RLS, seis triggers de eventos y `refresh_my_due_notifications()`. El auxiliar `supabase/manual/apply_notifications_center_remote.sql` contiene la migración íntegra entre `BEGIN` y `COMMIT`; es un archivo de ejecución, no una segunda migración. La consulta `supabase/manual/verify_notifications_center_remote.sql` es de solo lectura y no devuelve identificadores ni datos personales.

**Estado remoto confirmado por el propietario:** `20261126010000_notifications_center.sql` aplicada, verificada y sincronizada. No volver a aplicar ni reparar esta migración. La campana autenticada y sus acciones siguen pendientes de comprobación funcional desde la interfaz; ver `docs/INTEGRATION_TEST_MATRIX.md`.

El resultado remoto fue confirmado por el propietario; no se hizo una conexión remota independiente desde este agente.

## Notification Center 2.0 — 2026-11-26

La aplicación local amplía el centro existente con eventos de perfil, clientes y catálogo, membresías y establecimientos. Campana: conteo autorizado inicial, badge `1–9/+9`, invalidación tras mutaciones y al retomar foco; bandeja diferida, sin polling. La animación CSS de campana respeta movimiento reducido.

**Cierre remoto reportado por el propietario:** en `your Supabase project`, preflight 12/12 true, aplicación transaccional exitosa, verificación estructural 15/15 true, `migration repair 20261126050000` exitoso y `migration list` 11/11 Local/Remote. Registrar `20261126050000_notification_center_2.sql` como aplicada, verificada estructuralmente y sincronizada. No repetir SQL, `migration repair` ni `db push` para esta migración.

Siguen pendientes las 17 aserciones de `supabase/tests/notification_center_2_test.sql` y la validación funcional en navegador autenticado. Los resultados remotos son evidencia reportada por el propietario; no se repitieron desde este agente.

## Estado consolidado de infraestructura — 2026-11-27

El propietario confirma proyecto `your Supabase project` (`PROJECT_REF`), verificaciones agrupadas de Storage/Mi Perfil 9/9, aplicación correcta, Notification Center 2.0 con preflight 12/12 y verificación 15/15, y 11/11 migraciones sincronizadas Local/Remote. La migración base de notificaciones ya estaba aplicada y sincronizada. No ejecutar otra aplicación, `migration repair`, `db push` ni conectar de nuevo por motivo de esta fase.

Estos resultados son confirmaciones del propietario, no verificación remota realizada aquí. Las pruebas pgTAP continúan preparadas y no ejecutadas en PostgreSQL local: 9 archivos, 195 aserciones planificadas. La matriz [`INTEGRATION_TEST_MATRIX.md`](INTEGRATION_TEST_MATRIX.md) detalla qué validan y qué no.
