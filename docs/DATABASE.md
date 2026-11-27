# Modelo de datos y autorización

## Alcance implementado en Prompt 007

Migración inicial auditada en Prompt 007.1 y aplicada en Supabase local durante Prompt 007.1.1. El usuario reportó aplicación posterior en remoto. Define únicamente identidad, establecimientos y membresías. No crea entidades financieras ni reglas del motor.

- Migración: `supabase/migrations/20261125034737_multi_tenant_roles_foundation.sql`
- Prueba pgTAP: `supabase/tests/multi_tenant_rls_test.sql`
- Bootstrap separado: `supabase/bootstrap/assign_first_super_admin.sql`
- Proyecto Supabase remoto: aplicación reportada por el usuario; no se conectó para corroborarla.
- PostgreSQL local: migración aplicada; pgTAP 43/43 y PostgREST local aprobados.
- Integración remota: el usuario reportó aplicación de la migración, 4/4 tablas con RLS y 8/8 verificaciones manuales. No se conectó al proyecto para corroborar esos resultados.
- Auditoría remota de catálogo Prompt 007.2.1: el usuario reportó 192 filas sin privilegios inesperados: 96 tablas, 60 columnas, 24 funciones y 12 schemas. Informó 8/8 `search_path` seguros, 7 funciones `SECURITY DEFINER`, una `SECURITY INVOKER`, 3 RPC solo `authenticated`, cero `GRANT OPTION` efectivo, PUBLIC/anon sin permisos en las tablas objetivo, SELECT para authenticated y UPDATE solo en `profiles.full_name`. No equivale a prueba funcional de RLS/SSR.
- Historial remoto: el usuario reportó `20261125034737` como aplicada en Local y Remote tras `migration repair`; no se volvió a ejecutar. Aún no se asignó Super Admin.

La primera auditoría falló con `ERROR 22023: ACL arrays must be one-dimensional`. La consulta actual normaliza arrays ACL nulos/vacíos antes de `aclexplode`, conserva `acldefault` para tablas, funciones y schemas, e incluye grants de tabla heredados al evaluar columnas de PUBLIC. Los helpers `has_*_privilege` reciben OID. La corrección remota y sus 192 resultados fueron reportados por el usuario; no se reprodujeron desde este entorno.

`supabase/tests/acl_array_guard_test.sql` prepara 3 casos pgTAP para ACL nula, vacía y fallback `acldefault`. Pendiente ejecutar en PostgreSQL local; Docker no se inició.

### Estado de cierre de fase 07

La migración local original conserva el SHA-256 aprobado. El usuario reportó el historial remoto sincronizado y la auditoría de 192 privilegios; son evidencias reportadas, no verificadas de nuevo. La matriz pgTAP base (43/43), PostgREST y concurrencia tienen resultados locales previos. Esta ejecución no repitió esas pruebas ni conectó al remoto. La regresión ACL sigue pendiente: el CLI no encontró contenedor `supabase_db_local Supabase project`; el engine Docker emite una alerta por `DOCKER_INSECURE_NO_IPTABLES_RAW`, y existen antecedentes de puertos enlazados a `0.0.0.0`. No se inició el stack.

La matriz SSR de contexto cubre rol ausente, perfil/rol/membresía/establecimiento inactivos, errores de consultas, múltiples membresías y selección de tenant no autorizado. Se añadieron pruebas unitarias de decisión de ruta: acceso administrativo, denegación cruzada de roles, selección de tienda y fallo cerrado. Falta evidencia manual con una sesión Super Admin real; no se asignó rol en esta actividad.

## Diagrama entidad-relación

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "identidad"
    AUTH_USERS ||--o{ PLATFORM_ROLES : "privilegios globales"
    AUTH_USERS ||--o{ STORE_MEMBERSHIPS : "pertenece"
    STORES ||--o{ STORE_MEMBERSHIPS : "incluye"
    AUTH_USERS {
        uuid id PK
    }
    PROFILES {
        uuid id PK, FK
        text full_name
        text status
        timestamptz created_at
        timestamptz updated_at
    }
    STORES {
        uuid id PK
        text name
        text slug UK
        text legal_name
        text tax_id
        text status
        timestamptz created_at
        timestamptz updated_at
    }
    PLATFORM_ROLES {
        uuid user_id PK, FK
        text role PK
        text status
        timestamptz created_at
        timestamptz updated_at
    }
    STORE_MEMBERSHIPS {
        uuid id PK
        uuid store_id FK
        uuid user_id FK
        text role
        text status
        timestamptz created_at
        timestamptz updated_at
    }
```

Un usuario puede tener membresías en varios establecimientos y distintos roles entre ellos. Restricción única `(store_id, user_id)` asegura como máximo una membresía por establecimiento y evita estados contradictorios. `platform_roles` es independiente; hoy solo admite `super_admin`.

## Diccionario y restricciones

| Tabla | Campos y propósito | Integridad |
| --- | --- | --- |
| `profiles` | `id` enlazado 1:1 a `auth.users`; `full_name` opcional; `status`; timestamps | PK/FK; nombre opcional de 1–160 caracteres; estado `active/inactive` |
| `stores` | `id`, `name`, `slug`, `legal_name`, `tax_id`, `status`, timestamps | UUID; slug único canónico en minúscula; nombre 1–160; razón social 1–200; tax_id 1–32; estado `active/inactive` |
| `platform_roles` | `user_id`, `role`, `status`, timestamps | PK compuesta; rol permitido: `super_admin`; estado `active/inactive` |
| `store_memberships` | `id`, `store_id`, `user_id`, `role`, `status`, timestamps | PK UUID; FKs; unique `(store_id,user_id)`; rol `store_admin/customer`; estado `active/inactive` |

Todos los timestamps usan `timestamptz`, UUIDs usan `gen_random_uuid()` donde corresponde. Índices cubren consultas por usuario/estado/establecimiento y establecimiento/rol/estado. Claves foráneas usan `ON DELETE RESTRICT`: Auth users y establecimientos no se borran si hay referencias. Tablas no conceden DELETE; baja lógica usa `status='inactive'`. No se borra Auth ni el historial por cascada. Proceso de purga/retención queda pendiente.

Perfil se crea con trigger `AFTER INSERT` en `auth.users` y backfill `ON CONFLICT DO NOTHING` para cuentas existentes. No modifica `auth.users`. Nombre puede inicializarse desde metadata de usuario, solo como dato descriptivo; nunca se usa para autorización.

## Matriz de permisos

| Operación | Anónimo | Sin rol | super_admin activo | store_admin activo | customer activo |
| --- | --- | --- | --- | --- | --- |
| Leer perfil | No | Propio | Propio y usuarios asociados | Propio y perfiles de clientes vinculados a su tienda | Propio |
| Editar nombre propio | No | Sí, solo `full_name` | Sí, solo `full_name` | Sí, solo `full_name` | Sí, solo `full_name` |
| Leer establecimientos | No | Ninguno | Todos, activos e inactivos | Propio activo | Vinculados activos |
| Crear/editar/baja lógica de establecimiento | No | No | Sí, RPC validada | No | No |
| Leer membresías | No | Propias (si existen) | Todas | Propias y clientes de su tienda | Propias |
| Crear/modificar membresía de tienda | No | No | Sí, RPC validada | Solo rol `customer` de su tienda; sin autorreferencia ni edición de admins | No |
| Asignar `super_admin` | No | No | No desde la app | No | No |
| DELETE de filas | No | No | No por API | No | No |

Una cuenta puede tener rol de cliente en una tienda y administradora en otra. Las páginas autorizan según rol de la membresía seleccionada; una URL con `store=<uuid>` solo selecciona entre membresías que el servidor ya leyó por RLS.

## RLS, grants y funciones

RLS habilitada en las cuatro tablas. Anónimo carece de grants. Usuarios autenticados tienen SELECT mínimo; perfiles permiten UPDATE solo de `full_name`. No hay INSERT o DELETE directos, ni UPDATE de roles/estado. Cada lectura usa política separada; no existen políticas generales `TO authenticated USING (true)`.

- Perfil: usuario ve/edita el suyo; super_admin ve perfiles para administrar plataforma; store_admin ve perfiles activos de clientes vinculados a su tienda. status no es editable por usuarios.
- Establecimientos: super_admin o membresía activa del usuario; miembros solo ven establecimientos activos.
- Membresías: propias; super_admin ve todas; store_admin ve filas de rol customer de sus tiendas.
- Roles globales: propios; super_admin puede revisar todos.
- RPC `create_store`, `update_store`, `set_store_membership`: solo authenticated, validan `auth.uid()`, estado y rol. No hay RPC que conceda privilegio global.
- Helpers `private.is_super_admin()`, `private.has_store_role(uuid,text)`, `private.is_active_member(uuid)`: `SECURITY DEFINER` por consultas RLS sin recursión; `search_path = ''`, nombres calificados y ejecución revocada a PUBLIC/anon. Ejecución otorgada a authenticated para evaluar políticas.
- El actor se identifica exclusivamente con `auth.uid()`; jamás con `user_metadata`, `store_id` sin comprobar o roles enviados por el navegador.

Las escrituras de membresía por RPC son atómicas y respetan la unicidad. El UPSERT comprueba de nuevo el rol vigente al actualizar, para impedir que una mutación concurrente permita a store_admin degradar otro administrador. La tabla no tiene borrado lógico por eliminación de filas; revocación cambia estado a inactivo. Desactivar tienda bloquea la lectura de membresías/tienda por los miembros, sin borrar sus referencias.

## Bootstrap del superadministrador

La plantilla no contiene correo ni UUID real. Después de aplicar y revisar la migración:

La plantilla requiere UUID explícito y la frase `ASIGNAR_SUPER_ADMIN_A_LA_CUENTA_VERIFICADA`; `IS DISTINCT FROM` rechaza también una frase NULL. Comprueba Auth, perfil activo y ausencia de cualquier fila `super_admin`; obtiene un advisory transaction lock antes de verificar y asignar para serializar ejecuciones del bootstrap. Falla si ya existe un rol `super_admin`, incluso inactivo; no lo reactiva ni crea otro. El bloque DO es una sentencia atómica. Solo inserta ese rol, no crea tiendas ni membresías, no modifica `auth.users`, RLS ni políticas, y no crea una RPC pública. Ejecutarlo únicamente con aprobación explícita, desde SQL Editor.

El preflight de solo lectura es `supabase/manual/verify_first_super_admin_preflight_remote.sql`; el SQL posterior es `supabase/manual/verify_first_super_admin_remote.sql`. Ambos usan un UUID placeholder sustituido localmente, pero no muestran identificadores ni datos personales. Preflight esperado: 1 usuario Auth, 1 perfil, 1 perfil activo, 0 roles, 0 Super Admin, 0 establecimientos, 0 membresías; cuenta objetivo existente y perfil objetivo activo. Posterior esperado: 1 Super Admin activo, asociado a la cuenta objetivo, 1 perfil activo asociado, 1 fila de rol, 0 membresías y 0 establecimientos.

El advisory lock serializa ejecuciones de este bootstrap; no impide que un operador privilegiado inserte roles por otra vía que no tome el mismo lock. La migración no tiene una restricción global de fila única para `super_admin`; las escrituras manuales deben seguir el procedimiento controlado.

No ejecutar este archivo como migración ni con una clave de cliente.

## Orden y aplicación manual

1. El usuario aplicó la migración por SQL Editor; confirmó 8/8 verificaciones en Prompt 007.1.2. Verificar su estado actual y los privilegios con los SQL de `supabase/manual/` antes de continuar.
2. Sincronizar el historial únicamente después de comprobar aplicación efectiva y estado remoto ausente. Instrucciones actuales en `docs/SUPABASE_SETUP.md`; Prompt 007.2 no ejecutó `repair`.
3. No ejecutar bootstrap hasta aprobación explícita; después, verificar el rol con consulta de solo lectura.
4. pgTAP y PostgREST se probaron en Supabase local con usuarios ficticios. No usar el remoto compartido para repetir la matriz.
5. Antes de habilitar operaciones, completar verificación de rutas SSR con identidades de los roles en entorno aislado.

La migración no contiene `BEGIN`/`COMMIT`: las migraciones de Supabase se ejecutan en una transacción administrada por el migrator; límites embebidos pueden dejar objetos aplicados sin registrar la versión. Todas las sentencias de este archivo admiten transacción. En SQL Editor, ejecutar el archivo completo como una sola consulta; si ocurre un error, detenerse y revisar el estado antes de volver a ejecutar.

La ejecución manual desde SQL Editor no actualiza automáticamente el historial local del CLI. Prompt 007.1.1 aplicó la migración en `local Supabase project`; el usuario reportó después aplicación remota y reparación exitosa del historial en `your Supabase project`. La verificación `migration list` reportada muestra la versión en Local y Remote.

## Matriz pgTAP preparada

`supabase/tests/multi_tenant_rls_test.sql` contiene 43 aserciones y crea identidades/datos sintéticos dentro de una transacción que termina con ROLLBACK. Ejecuta las consultas como `anon` o `authenticated` con `request.jwt.claim.sub`; el setup corre como rol de migración. Cubre usuario sin rol, super_admin, store_admin A/B, customer A/B, perfiles/membresías inactivos, tienda inactiva, lectura cruzada, elevación, revocación, RPC y columnas sensibles. Ejecutada en Supabase local con resultado **43/43 PASS**.

También se probaron sesiones Auth locales vía publishable key y PostgREST: cada store_admin leyó su tienda; consultas cruzadas retornaron cero filas; RPC de otro tenant denegada (403); anon denegado (401). Una prueba de concurrencia en dos transacciones independientes confirmó rechazo `42501` y preservó el rol `store_admin:active`.

El aislamiento pasó las pruebas en la instancia **local**. Pendientes: repetir verificación API y navegación SSR después de una aplicación remota autorizada; probar revocación durante sesiones vigentes y completar el flujo de entornos. Ninguna de estas pruebas locales modifica ni certifica el proyecto remoto.

## Clientes y catálogo — fases 08–09

Migración nueva: `supabase/migrations/20261125061311_business_management.sql`. No modifica la migración 007 ni se ha aplicado remotamente. Tablas nuevas:

| Tabla | Propósito | Aislamiento |
| --- | --- | --- |
| `customers` | Ficha comercial, contacto, moneda, condiciones pactadas y estado | `store_id`; store_admin del tenant y cliente con identidad vinculada |
| `catalog_items` | Productos/servicios, descripción, modalidad, imagen y precios | `store_id`; store_admin del tenant |
| `customer_auth_links` | Enlace entre ficha comercial y `auth.users` | Cliente vinculado y store_admin del tenant |
| `customer_link_claims` | Hash, vencimiento y estado de códigos de reclamo | Sin acceso directo por API; funciones controladas |

Importes `numeric(14,2)`; tasas `numeric(18,9)`. La app las trata como cadenas decimales y no realiza cálculos financieros. El tipo de tasa, periodicidades, parámetros de mora, corte y pago se almacenan tal como fueron acordados; no se interpretan ni se infieren reglas.

`create_customer_link_token(uuid)` verifica store_admin, crea código aleatorio de 256 bits, guarda SHA-256 y vence a las 24 horas; la RPC invalida códigos anteriores no reclamados del mismo cliente. `claim_customer_link(text)` verifica perfil/ficha/establecimiento activos, bloquea el token para uso único y atómicamente crea relación Auth↔cliente más membresía `customer`. No crea administradores ni permite reclamar más fichas a través del mismo token. El intercambio requiere validar identidad fuera de la app.

Storage: bucket `nexocredit-catalog` privado, 5 MiB, JPG/PNG/WebP; políticas de lectura/carga/borrado limitadas a carpetas cuyo primer segmento coincide con tienda autorizada. SSR emite URL firmada por cinco minutos. Astro Actions comprueban firma del encabezado, tipo/tamaño, rol y prefijo de ruta. La migración garantiza `pgcrypto` en `extensions` para usar `gen_random_bytes` y `digest`, incluso si ya existía en otro esquema. Las imágenes no se hacen públicas.

RLS está habilitada en las cuatro tablas. `customers` tiene SELECT store_admin y cliente vinculado activo, INSERT/UPDATE store_admin; `catalog_items` permite SELECT/INSERT/UPDATE store_admin; `customer_auth_links` expone solo vínculo propio o al administrador del tenant; `customer_link_claims` no tiene grants ni políticas de acceso directo. Sin DELETE de filas. Las acciones combinan autorización SSR con aislamiento RLS y filtros explícitos `store_id`.

Auxiliares para revisión manual: `supabase/manual/apply_business_management_remote.sql` envuelve el contenido íntegro de migración en `BEGIN/COMMIT`; no es migración aparte. `supabase/manual/verify_business_management_remote.sql` solo lee catálogos, grants, RLS y conteos agregados. Ambos pendientes de ejecución. Ver detalle de instrucción en `docs/SUPABASE_SETUP.md`.

`supabase/tests/business_management_test.sql` prepara 12 casos pgTAP para aislamiento de tienda, mutación cruzada, reclamo de un uso, membresía customer y acceso anónimo. No ejecutado. Requiere Supabase local seguro; no se inició Docker por la advertencia vigente. Las decisiones matemáticas se mantienen en `docs/FINANCIAL_ENGINE.md` sin cambios.

## Operaciones financieras — fases 10–12

Migración nueva: `supabase/migrations/20261125090000_financial_operations.sql`. Pendiente, no aplicar remotamente. Añade seis tablas con importes numeric de dos decimales, foreign keys compuestas de `store_id`, índices, `RESTRICT`, RLS y solo SELECT autenticado:

| Tabla | Propósito | Escritura |
| --- | --- | --- |
| `credit_sales` | Venta y snapshots de condiciones, totales y reglas | RPC `create_credit_sale` |
| `credit_sale_items` | Cantidades y precios unitarios/totales congelados | RPC de venta |
| `credit_obligations` | Capital/interés inicial y saldo por vencimiento | RPC de venta y pago |
| `account_cuts` | Snapshot único por tenant/cliente/fecha | Acción SSR autorizada; clave privada solo servidor |
| `credit_payments` | Recibo de pago completo e idempotente | RPC `record_credit_payment` |
| `credit_payment_allocations` | Mora, interés, capital y días aplicados | RPC de pago |

Las políticas de SELECT dejan leer a `store_admin` de su tenant y al usuario Auth enlazado al cliente. La escritura directa de `authenticated`, `anon` y `PUBLIC` está revocada para tablas financieras y actualización de clientes. Cuatro RPC (`create_credit_sale`, `record_credit_payment`, `update_customer_credit_terms`, `set_customer_credit_status`) usan `SECURITY DEFINER`, `search_path=''`, ejecutables únicamente por `service_role`. SSR autentica y autoriza al actor; RPC valida perfil, membresía, tienda, ficha, moneda, catálogo, precios, modalidad, límite bajo `FOR UPDATE`, idempotencia y montos. Venta/pago insertan filas y saldos en una transacción. FastAPI calcula en el servidor; el navegador no es fuente de importes.

`customers.credit_used` es el saldo de capital protegido; la venta lo incrementa y el pago completo lo reduce bajo el bloqueo de la ficha, serializando ventas concurrentes. Incluye gracia capitalizada; interés y mora no consumen límite. El límite no puede bajarse debajo del saldo ni cambiar moneda/desactivar mientras haya crédito usado. Cada obligación seleccionada se cubre completa. Corte usa restricción única para no duplicar snapshots. Cambios posteriores de catálogo o condición no alteran filas históricas.

Pendientes: ejecutar pgTAP local cuando Docker sea seguro; revisar SQL/grants con PostgreSQL; verificar idempotencia y concurrencia; aplicar migraciones manualmente con aprobación separada; habilitar exposición de tablas al Data API en Dashboard si el proyecto no las expone por defecto; sincronizar luego historial con `migration repair --status applied`, solo después de verificar aplicación. No se ejecutó `db push`, `migration repair`, Docker ni acceso remoto.

## Portal, agregados y reportes — fases 13–14

El portal utiliza las tablas financieras existentes. Las páginas `/app/customer`, `/purchases`, `/installments`, `/payments`, `/payments/[id]` y `/account` recuperan solo la ficha enlazada a `auth.uid()`, con filtro de `store_id` y `customer_id`; RLS vuelve a limitar cada lectura. Estado de cuenta histórico usa `account_cuts.statement_snapshot`; saldo actual se compone de obligaciones abiertas y mora calculada por FastAPI. No hay permiso de escritura para el cliente.

El dashboard Store Admin deriva indicadores de ventas, asignaciones de pagos y obligaciones desde PostgreSQL autenticado, agrupados por moneda y acumulados en centavos exactos. Interés de cronograma se identifica como saldo proyectado; cobros se basan en pagos/aplicaciones persistidos. Las gráficas usan puntos de conversión numérica solo para render.

La nueva `20261125100000_platform_analytics.sql` añade la RPC `public.get_platform_analytics()`: devuelve conteos agregados de establecimientos, administradores activos y clientes; comprueba `private.is_super_admin()` en cada llamada. No expone datos personales. Revoca EXECUTE a `PUBLIC`/`anon` y lo concede a `authenticated`; la propia función deniega roles sin Super Admin.

Los reportes descargables validan tipo, fechas, moneda, cliente y permiso de tienda en Astro SSR. CSV neutraliza celdas que comienzan con operadores de fórmula. Reportes no suman monedas y no escriben en tablas.

El usuario reporta que la migración de analytics está aplicada remotamente. `supabase/tests/platform_analytics_test.sql` prepara 9 aserciones pgTAP, no ejecutadas en esta actividad; requieren PostgreSQL/Supabase local aislado. No ejecutar pgTAP en el proyecto remoto compartido. Evidencia de compilación y suites de software se registra en `docs/INTEGRATION_TEST_MATRIX.md`; esto no prueba RLS real ni aislamiento SSR integrado.

## Modelo ERD completo y estado actual

La descripción anterior correspondía al corte documental de fases 07–12 y no incluía módulos posteriores. El estado vigente y el reporte remoto del propietario se documentan en “Modelo vigente, migraciones y límites” abajo; no se realizó una conexión remota durante 017.1.

El diagrama histórico siguiente excluye tablas añadidas después de la fase 07. El ERD vigente con perfil, notificaciones, auditoría y operaciones está en [`diagrams/modelo-entidad-relacion.mmd`](diagrams/modelo-entidad-relacion.mmd). Los dos archivos son fuentes Mermaid editables; las migraciones listadas junto a cada entidad son autoridad de columnas y restricciones.

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : perfil
  AUTH_USERS ||--o{ PLATFORM_ROLES : rol_global
  AUTH_USERS ||--o{ STORE_MEMBERSHIPS : membresia
  STORES ||--o{ STORE_MEMBERSHIPS : contiene
  STORES ||--o{ CUSTOMERS : registra
  STORES ||--o{ CATALOG_ITEMS : ofrece
  CUSTOMERS ||--o| CUSTOMER_AUTH_LINKS : cuenta
  AUTH_USERS ||--o{ CUSTOMER_AUTH_LINKS : identidad
  CUSTOMERS ||--o{ CUSTOMER_LINK_CLAIMS : token
  AUTH_USERS ||--o{ CUSTOMER_LINK_CLAIMS : emite
  STORES ||--o{ CREDIT_SALES : registra
  CUSTOMERS ||--o{ CREDIT_SALES : compra
  AUTH_USERS ||--o{ CREDIT_SALES : operador
  CREDIT_SALES ||--|{ CREDIT_SALE_ITEMS : lineas
  CATALOG_ITEMS o|--o{ CREDIT_SALE_ITEMS : referencia
  CREDIT_SALES ||--|{ CREDIT_OBLIGATIONS : genera
  CUSTOMERS ||--o{ CREDIT_OBLIGATIONS : debe
  STORES ||--o{ ACCOUNT_CUTS : emite
  CUSTOMERS ||--o{ ACCOUNT_CUTS : estado
  STORES ||--o{ CREDIT_PAYMENTS : recibe
  CUSTOMERS ||--o{ CREDIT_PAYMENTS : paga
  AUTH_USERS ||--o{ CREDIT_PAYMENTS : cajero
  CREDIT_PAYMENTS ||--|{ CREDIT_PAYMENT_ALLOCATIONS : aplica
  CREDIT_OBLIGATIONS ||--o| CREDIT_PAYMENT_ALLOCATIONS : liquida
  STORES ||--o{ OPERATION_AUDIT_LOG : delimita
  AUTH_USERS ||--o{ OPERATION_AUDIT_LOG : actor
  AUTH_USERS ||--o{ USER_NOTIFICATIONS : destinatario
  STORES o|--o{ USER_NOTIFICATIONS : contexto
  CUSTOMERS o|--o{ USER_NOTIFICATIONS : contexto
  CREDIT_SALES }o--|| STORES : store_id
  CREDIT_OBLIGATIONS }o--|| STORES : store_id
  ACCOUNT_CUTS }o--|| STORES : store_id
  CREDIT_PAYMENTS }o--|| STORES : store_id
```

### Modelo vigente, migraciones y límites

El modelo comprende identidad (`profiles`, `platform_roles`), tenant (`stores`, `store_memberships`), gestión (`customers`, `catalog_items`, `customer_auth_links`, `customer_link_claims`), finanzas (`credit_sales`, `credit_sale_items`, `credit_obligations`, `account_cuts`, `credit_payments`, `credit_payment_allocations`), auditoría (`operation_audit_log`) y avisos (`user_notifications`). `profiles.avatar_path` se agregó en `20261126031343_profile_settings.sql`; cambios de `user_notifications` continúan en `20261126050000_notification_center_2.sql`. Auth/Storage son esquemas de Supabase, no entidades públicas dibujadas en este ERD.

- **Claves y tenant:** las filas financieras guardan `store_id`; FK compuestas `(store_id, id/customer_id/sale_id/payment_id)` exigen que relaciones pertenezcan al mismo establecimiento. Unicidades por tienda impiden duplicar identidad comercial, vínculos e idempotencia; cortes únicos por `(store_id, customer_id, cutoff_date)`.
- **Cardinalidad:** una tienda registra clientes/productos y membresías; una venta tiene una o más líneas y genera obligaciones; un pago tiene aplicaciones a obligaciones; cliente↔cuenta Customer se vincula como máximo una vez por tienda.
- **RLS:** las tablas expuestas multi-tenant habilitan Row Level Security; acceso de Super Admin, Store Admin y Customer se determina mediante helpers de `private`, membresía activa y/o vínculo Auth, no por `store_id` suministrado. La consulta SSR agrega filtro de tenant y Customer ligado. Los conteos de verificadores remotos fueron confirmados por el propietario; esta fase no hizo nueva inspección remota.
- **Integridad transaccional:** `create_credit_sale` y `record_credit_payment` son RPC `SECURITY DEFINER`, reservadas a `service_role` y llamadas después de autorización SSR. Ventas bloquean ficha/validan límite e idempotencia; pagos bloquean ficha/obligaciones, exigen pago completo y escriben recibo/asignaciones de forma transaccional. Consultar `20261125090000_financial_operations.sql`.
- **Auditoría:** `operation_audit_log` append-only para usuarios normales; triggers guardan tenant, actor, entidad/ID, acción e instante, no payload PII/financiero. `user_notifications` es feed separado con lectura por destinatario/rol/tenant y estado de lectura limitado.
- **Tipos financieros:** dinero en `numeric(14,2)` y cantidad `numeric(12,3)`; tasa `numeric(18,9)`; condiciones y snapshots JSON conservan pacto y cálculo. Revisar migraciones, no inferir esquema solo del diagrama.

### Restricciones principales por entidad

| Entidad | Claves / restricciones verificadas en migraciones |
| --- | --- |
| `profiles` | PK/FK `id → auth.users`; estado activo/inactivo; nombre 1–160; avatar limitado y carpeta vinculada al usuario |
| `stores` | PK `id`; `slug` único con formato kebab-case; nombre y estado acotados |
| `platform_roles` | PK compuesta `(user_id, role)`; único rol admitido `super_admin`; FK Auth |
| `store_memberships` | FK tienda/Auth; rol `store_admin` o `customer`; `unique(store_id,user_id)` evita rol contradictorio por tenant |
| `customers` | `unique(store_id, identity_document_type, identity_document_number)`; moneda ISO de 3 letras; tasas/límite no negativos; tasas nominal/efectiva; días de corte/pago 1–31; `unique(store_id,id)` para FKs compuestas |
| `catalog_items` | Tipo producto/servicio; precios no negativos; debe habilitar al menos una modalidad; `unique(store_id,id)` |
| `customer_auth_links` | PK `(store_id,customer_id)`; `unique(store_id,auth_user_id)`; FK compuesta a la ficha y FK Auth |
| `customer_link_claims` | Hash hexadecimal SHA-256 único de 64 caracteres; vence después de emitir; FK compuesta a ficha; hash, no token claro |
| `credit_sales` | `mode` acotado; moneda ISO; capital positivo; `credit_basis >= credit_principal`; hash de solicitud de 64 hex; claves únicas `(store_id,id)` y `(store_id,idempotency_key)` |
| `credit_sale_items` | Cantidad positiva; precios/totales no negativos; FKs compuestas a venta y artículo del mismo tenant |
| `credit_obligations` | Secuencia positiva; saldos no negativos; FK compuesta a venta y cliente; `unique(sale_id,sequence)` |
| `account_cuts` | Totales no negativos; FK compuesta a cliente; `unique(store_id,customer_id,cutoff_date)` |
| `credit_payments` | Importe estrictamente positivo; moneda ISO; hash de 64 hex; claves únicas por tienda para ID e idempotencia |
| `credit_payment_allocations` | Componentes no negativos y días de mora >= 0; FKs compuestas a pago/obligación; `unique(payment_id,obligation_id)` |
| `operation_audit_log` | Acción y entidad en listas cerradas; actor/tenant requeridos; `entity_id` polimórfico, sin FK porque referencia entidades distintas |
| `user_notifications` | Rol/evento en listas cerradas; clave única `(recipient_id,notification_key)`; FKs a destinatario y contexto opcional; perfil exige store/cliente nulos; destinatario/RLS gobiernan lectura |

Los detalles de cada campo `CHECK`, `NOT NULL`, índice parcial, `ON DELETE` y grant permanecen en las migraciones, que son la fuente normativa del esquema; este cuadro no las reemplaza.

Migraciones fuente (11): `20261125034737_multi_tenant_roles_foundation.sql`, `20261125061311_business_management.sql`, `20261125090000_financial_operations.sql`, `20261125100000_platform_analytics.sql`, `20261125110000_credit_terms_and_audit_log.sql`, tres correcciones Storage de 20261125, `20261126010000_notifications_center.sql`, `20261126031343_profile_settings.sql` y `20261126050000_notification_center_2.sql`. La aplicación y sincronización remotas 11/11 son reporte confirmado por el propietario; no se ejecutó operación remota en 017.1.

Las tablas de operación usan claves foráneas compuestas con `store_id` para preservar pertenencia tenant. `credit_sales.terms_snapshot`, `calculation_snapshot`, las líneas y obligaciones conservan datos pactados al momento de vender; `account_cuts.statement_snapshot` conserva la vista emitida. Un cambio actual de precio o ficha no reescribe esos documentos históricos.

### Diccionario extendido

| Tabla | Campos relevantes | Integridad/alcance |
| --- | --- | --- |
| `customers` | Identidad/contacto, moneda, límite/utilización, tipos/valores/períodos de tasas, capitalización, máximo de cuotas, corte/pago, estado | Importes `numeric(14,2)`, tasas `numeric(18,9)`, tenant `store_id`; condiciones históricas nulas preservadas hasta regularizar |
| `catalog_items` | Producto/servicio, proveedor/marca, unidad, precios contado/crédito, imagen privada, modalidades y estado | Tenant; imagen no pública; no maneja stock |
| `customer_auth_links` | `store_id`, `customer_id`, `auth_user_id`, fecha | Una ficha por usuario en tienda; FKs tenant; reclamo con código de un uso |
| `customer_link_claims` | Hash SHA-256, creador, emisión/vencimiento y reclamación/invalidez | Token en claro no persiste; sin acceso API directo |
| `credit_sales` | Actor, idempotencia/hash, modalidad, moneda, instante, totales y snapshots | Tenant y cliente, clave idempotente por tienda; importes a centavos |
| `credit_sale_items` | ID de catálogo, nombre/unidad/precios/cantidad/totales congelados | FK compuesta tienda/venta; snapshot inmutable en operaciones normales |
| `credit_obligations` | Secuencia, vencimiento, capital/interés iniciales, saldos, mora pagada, estado | Tenant, venta y ficha; saldos monetarios a 2 decimales |
| `account_cuts` | Cliente, fecha de corte/pago, moneda, totales, snapshot, actor/instante | Unique `(store_id, customer_id, cutoff_date)` |
| `credit_payments` | Actor, idempotencia/hash, fecha, moneda, monto, recibo snapshot | Tenant y ficha; liquidación de obligaciones completas |
| `credit_payment_allocations` | Obligación, mora/interés/capital aplicados y días de mora | Tenant y recibo; importes reconcilian pago |
| `operation_audit_log` | `store_id`, `actor_id`, acción, entidad, UUID entidad e instante | Migración 016.3; el usuario reporta RLS y siete triggers habilitados; sin INSERT/UPDATE/DELETE a usuarios normales ni payload PII |

### Condiciones obligatorias

La migración incremental agrega guardias de inserción/edición para no permitir crear o cambiar condiciones incompletas. No hace backfill ni inventa valores históricos. Las fichas incompletas existentes pueden recibir cambios no financieros y se mantienen en BD, pero la app excluye dichas fichas de venta. La venta tiene una segunda guardia DB sobre máximo pactado y snapshots de condiciones.

### Registro de auditoría

`operation_audit_log` es append-only para roles ordinarios. Triggers registran INSERT/UPDATE de establecimientos, membresías, clientes, catálogo, ventas, pagos y cortes, guardando solo actor, tenant, acción, entidad/ID e instante. `update_customer_credit_terms` y `set_customer_credit_status` fijan actor transaccionalmente antes de guardar. Ambas RPC revocan ejecución a `PUBLIC`, `anon` y `authenticated`, y la reservan a `service_role`; las acciones Astro autentican y autorizan al operador antes de llamarlas. No se guardan nombres, correos, documentos, tasas, montos, claves, tokens ni snapshots en el log. Una operación de mantenimiento de base sin actor Auth no genera evento de usuario. El test pgTAP `supabase/tests/credit_terms_audit_test.sql` prepara 11 aserciones de guardias, conservación legacy, permisos, RLS y prohibición de modificación; no se ejecutó.

### SQL manual para nueva migración

- `supabase/manual/preflight_credit_terms_audit_remote.sql`: solo lectura. Reporta existencia de tablas/funciones, conteo agregado de fichas históricas incompletas y estado de RLS.
- `supabase/manual/apply_credit_terms_audit_remote.sql`: copia transaccional completa de la migración; auxiliar de ejecución, **no es segunda migración**.
- `supabase/manual/verify_credit_terms_audit_remote.sql`: solo lectura; comprueba guardias, siete triggers de auditoría, grants/RLS, permisos efectivos de las RPC, conteos y fichas legacy incompletas.
- No aplicar remotamente desde este agente. Después de aplicar con aprobación en SQL Editor y comprobar el resultado, sincronizar historial con `supabase migration repair 20261125110000 --status applied --remote=PROJECT_REF`; verificar `migration list` y detenerse ante diferencias.
