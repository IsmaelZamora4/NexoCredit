# Arquitectura propuesta

## Objetivo

Separar interfaz, autenticación y autorización, persistencia, archivos y cálculos financieros. Mantener el aislamiento multi-tenant en los límites de servidor y base de datos.

## Componentes

### Metodología de desarrollo

Cada fase autorizada completa implementación, pruebas y documentación; luego se revisa y corrige lo necesario. La aprobación del usuario precede a todo commit. Se busca cerrar cada fase normalmente en uno a tres prompts, sin reducir sus criterios de seguridad o aceptación. `AGENTS.md` conserva estas reglas junto a las restricciones permanentes.

### Frontend Astro SSR

- Astro renderiza páginas y layouts del servidor.
- La aplicación inicial está en `apps/web`, usa Astro `7.4.13`, salida `server` y `@astrojs/node` `11.1.14` en modo `standalone` para SSR local.
- React Islands se reservan para interacciones que lo necesitan; contenido estático permanece en Astro.
- React `19.3.1` se habilita mediante `@astrojs/react`; Tailwind CSS `4.3.5` usa el plugin oficial de Vite. shadcn/ui queda configurado para Astro con el CLI y componentes copiados al proyecto.
- TypeScript se configura en modo estricto.
- Tailwind CSS implementa tokens y estilos; shadcn/ui y Lucide Icons aportan primitivos reutilizables.
- Recharts se usa para gráficos con resumen y alternativa accesible.
- Render aloja Astro SSR y FastAPI en servicios separados para la demostración; Supabase aloja Auth, PostgreSQL y Storage. No se desplegó. Revisar costo/límites vigentes antes de habilitar servicios.

El adaptador Node ofrece ejecución local independiente; también se conserva en Render.

#### Interfaz de autenticación — fase 05

- Astro SSR sirve las seis rutas de interfaz de acceso. `AuthLayout.astro` compone identidad, selector de tema y panel informativo; formularios React se hidratan cuando necesitan validación y estados locales.
- Zod valida entradas en cliente como ayuda de experiencia. Estas validaciones no sustituyen validación ni autorización del servidor.
- La solicitud comercial sigue siendo demostrativa. Login, recuperación y activación usan acciones de servidor desde la fase 06.
- Orbes usan `ambient.css`, compartido con la landing; el mismo archivo aplica pausa global y `prefers-reduced-motion`.
- Identidad, membresías y permisos se obtienen del contexto autenticado verificado en servidor. El navegador no es fuente de autorización.

#### Supabase Auth SSR — fase 06

- `src/middleware.ts` crea un cliente `@supabase/ssr` por petición con `@supabase/supabase-js`, flujo PKCE y clave publicable. No existe cliente de navegador ni almacenamiento de sesión en `localStorage`.
- El adaptador de cookies lee todas las cookies entrantes y conserva cada escritura/renovación en la respuesta Astro. Cookies `HttpOnly`, `SameSite=Lax`, `Secure` en producción y ruta `/`; respuestas SSR sin caché compartida.
- Middleware llama `auth.getUser()`; `/app` y sus rutas hijas redirigen a `/login` si falta identidad verificada. `getSession()` no autoriza acceso. Login de usuario autenticado redirige a `/app`.
- Astro Actions procesan login, logout, recuperación, cambio de contraseña y activación. Esquemas Zod se validan en servidor. La protección de origen POST nativa de Astro Actions aplica a mutaciones; callbacks de correo usan GET y tokens verificados por Supabase.
- Middleware rechaza toda mutación sin `Origin` válido del mismo origen, incluidos hosts externos. No se aceptan solicitudes mutables sin cabecera `Origin`.
- `/auth/callback` intercambia únicamente `code` PKCE y redirige a destinos fijos. `/auth/confirm` solo acepta `type=recovery` o `type=invite`, consume `token_hash` con `verifyOtp` y emite una cookie `HttpOnly` de intención, corta y ligada al ID verificado. Cambio de contraseña y activación vuelven a verificar identidad y cookie antes de `updateUser`.
- `/register` llama `auth.signUp` desde Astro Action con nombre completo, correo y contraseña; solo guarda `full_name` en `user_metadata`. El trigger existente crea el perfil activo, sin membresías ni roles. Email confirmado entrega sesión inmediata; si la configuración exige confirmación, la interfaz indica el paso pendiente. `/request-access` redirige a `/register`.
- El registro no autoriza módulos. `/app` explica cómo obtener una vinculación: Super Admin busca una cuenta registrada por correo y la asigna como Store Admin; comerciante comparte el código actual de un uso para que un cliente registrado reclame su propia ficha. La RPC y RLS actuales mantienen el límite del establecimiento.
- `/app` y sus rutas derivan la identidad de `auth.getUser()`. La autorización por membresía se incorporó en Prompt 007 y depende del esquema Supabase aplicado.
- Recuperación e invitación requieren personalizar las plantillas de correo para entregar `token_hash` a `/auth/confirm`; instrucciones concretas en README. La entrega de correo depende de Supabase y no se confirma desde la app.
- `PUBLIC_APP_URL` fija el origen permitido para correos: localhost en desarrollo y origen HTTPS explícito en producción. Redirecciones externas no se aceptan.
- Se retiró “Recordarme en este dispositivo”: Supabase SSR controla la vigencia de la sesión; la interfaz no promete una duración distinta ni guarda tokens localmente.

#### Multi-tenant y autorización — Prompt 007

- El esquema versionado define `profiles` 1:1 con `auth.users`, `stores`, `platform_roles` globales y `store_memberships` N:M entre usuarios y establecimientos. Una membresía por usuario y establecimiento evita roles contradictorios dentro del mismo tenant.
- `private.is_super_admin()`, `private.has_store_role(uuid,text)` y `private.is_active_member(uuid)` consultan tablas actuales; no usan `user_metadata` ni claims de rol desactualizables. Las funciones `SECURITY DEFINER` fijan `search_path = ''`, califican objetos y reciben `auth.uid()` como identidad efectiva.
- `public.create_store`, `public.update_store` y `public.set_store_membership` son RPC restringidas a `authenticated`. Validan actor activo y alcance; el UPSERT vuelve a comprobar el rol vigente para cerrar una carrera en cambios simultáneos. No hay RPC pública para asignar `super_admin`; el primer rol se asigna manualmente con SQL Editor y UUID comprobado.
- Todas las tablas públicas tienen RLS y grants mínimos. No hay `INSERT`, `DELETE` ni cambios directos de rol/status concedidos a usuarios. El perfil solo permite editar `full_name`; los cambios de estado y membresía pasan por operaciones autorizadas.
- `apps/web/src/lib/auth/context.ts` carga perfil, privilegios y membresías con el cliente SSR ligado a la sesión. Errores o tablas ausentes producen estado `unavailable`; las rutas restringidas se deniegan. La selección `?store=<uuid>` se intersecta con membresías activas obtenidas por RLS, nunca concede acceso por sí misma.
- `/app/admin`, `/app/store` y `/app/customer` son pantallas temporales protegidas en middleware. `/app` redirige a `/app/admin` si el contexto SSR confirma `super_admin`; otras cuentas conservan el selector de espacios. No es dashboard.
- El usuario reportó migración aplicada, auditoría 192/192 y sincronización del historial en `your Supabase project` (`PROJECT_REF`): `20261125034737` figura en Local y Remote. No se volvió a conectar al proyecto ni a ejecutar `repair`.
- El bootstrap manual exige UUID y frase exactos, rechaza frase/UUID nulos, perfil ausente/inactivo y cualquier rol `super_admin` previo, incluso inactivo. Un advisory transaction lock serializa ejecuciones del bloque; una sola sentencia DO mantiene atomicidad. No modifica políticas RLS ni crea membresías/establecimientos/endpoints. Preflight y verificación posterior reportan conteos/booleanos sin PII.
- Pruebas locales: pgTAP 43/43, PostgREST aisló tiendas y una prueba concurrente rechazó la mutación protegida. La matriz SSR cubre Super Admin activo/inactivo, perfil ausente/inactivo, membresías y establecimientos inactivos, selección no autorizada y denegación cruzada de roles. Las pruebas de roles en remoto siguen pendientes.

#### Gestión comercial y dashboards — fases 08–09

- El shell de `WorkspaceLayout.astro` adapta navegación por rol, conserva contexto de tienda en cada ruta, permite colapsar sidebar y ofrece menú móvil, breadcrumbs, tema y logout.
- `/app/profile` presenta datos personales y de cuenta. `profiles.full_name` y `avatar_path` se leen/escriben con la sesión SSR y RLS; correo y contraseña usan Supabase Auth. `nexocredit-avatars` es privado, limita JPG/PNG/WebP a 5 MB y autoriza Storage por carpeta del usuario. SSR firma URLs temporales; el formulario valida cabeceras de imagen antes de asociar el archivo. Migración `20261126031343_profile_settings.sql`; cambios remotos pendientes de aplicación y verificación manual.
- `/app/admin` y `/app/admin/stores` muestran conteos y administran tiendas/membresías mediante RPC existentes, sin invitar usuarios ni conceder roles globales. Se vinculan cuentas Auth existentes por UUID verificado.
- `/app/store` deriva conteos desde PostgreSQL. `/app/store/customers` y `/app/store/catalog` leen bajo SSR y RLS; acciones vuelven a comprobar identidad, rol y `store_id`, y mutaciones quedan limitadas con filtros de tenant.
- `customers` conserva ficha comercial separada de Auth: datos de identidad/contacto, moneda, importes y tasas `numeric`, parámetros pactados y fechas. No ejecuta fórmulas ni transforma tasas.
- `customer_auth_links` separa la ficha de la identidad; el cliente reclama un código aleatorio de un uso, guardado como hash y con vigencia de 24 horas. La entrega/verificación de identidad ocurre fuera de la app. La RPC crea únicamente la membresía customer autorizada, de forma atómica.
- `catalog_items` almacena productos/servicios y precios exactos. Bucket Storage privado restringe formato/tamaño en la configuración, valida cabecera de imagen en servidor y autoriza por carpeta `store_id`; SSR entrega URLs firmadas temporales. La migración asegura `pgcrypto` en `extensions` para que `digest` y `gen_random_bytes` no dependan de la ubicación previa.
- `supabase/manual/apply_business_management_remote.sql` envuelve íntegra la migración nueva en `BEGIN/COMMIT`; no es otra migración. `verify_business_management_remote.sql` es de solo lectura. Ninguno se ha ejecutado en remoto.
- La migración crea funciones `SECURITY DEFINER` con `search_path = ''`, RLS en cuatro tablas, grants mínimos y políticas Storage por tienda. `business_management_test.sql` prepara pruebas pgTAP de aislamiento y reclamo; no ejecutada porque Docker no se inició.
- `/app/customer` y sus rutas hijas cargan compras, cuotas, pagos y estados de cuenta mediante el vínculo Auth↔ficha y RLS. El SSR filtra por establecimiento/cliente y no ofrece mutaciones financieras al cliente.
- La provisión de administradores de tienda usa Supabase Auth Admin desde el servidor para generar un enlace de activación y la RPC de membresía. El cliente recibe enlace temporal y código de un uso para reclamar su ficha. La interfaz devuelve ambos al operador para entrega privada; no afirma que SMTP haya enviado correo.
- Las condiciones financieras completas se validan en formularios/Zod, acciones Astro, modelos FastAPI y guardias de PostgreSQL para ventas. No se completan automáticamente fichas históricas. La migración incremental `20261125110000_credit_terms_and_audit_log.sql` contiene esas guardias, el límite contractual en el snapshot y el log append-only.
- `operation_audit_log` registra actor, tenant, acción, entidad, identificador e instante. Triggers cubren alta/actualización de tiendas, membresías, clientes y catálogo, y alta de ventas, pagos y cortes. El log omite payloads con datos personales o financieros. El usuario reporta que su migración, RLS y siete triggers ya están aplicados en remoto; no se reconectó para verificarlo.
- `user_notifications` es un feed separado del log de auditoría. Triggers transaccionales emiten eventos para Super Admin, Store Admin y clientes vinculados; RLS exige destinatario, rol vigente y tenant. Una RPC sin parámetros refresca recordatorios para el usuario autenticado: 3 días antes, en la fecha de vencimiento y en mora, usando `America/Lima`; claves únicas evitan duplicados y vencimientos liquidados se resuelven. Astro Actions cargan, marcan lectura y limitan resultados; la interfaz usa enlaces existentes. No requiere cron, email, SMS ni Realtime. Migración local `20261126010000_notifications_center.sql`, todavía sin aplicar en remoto.

### Supabase

- PostgreSQL almacena usuarios, establecimientos y operaciones de negocio.
- Supabase Auth gestiona identidades; roles y permisos de negocio requieren autorización del lado servidor y datos asociados confiables.
- Supabase Storage almacena imágenes de catálogo mediante políticas de acceso vinculadas al establecimiento.
- RLS protege filas por establecimiento y por identidad de cliente. Cada política se prueba con identidades de diferentes roles y tenants.
- El propietario reporta 10/10 tablas comerciales/financieras con RLS, bucket privado y RPC de analítica disponibles en `your Supabase project`; no hubo conexión en esta actividad. La migración 016.2 de condiciones/auditoría todavía requiere aplicación y verificación manual.

#### Arquitectura de red y confianza

```mermaid
flowchart LR
  Browser[Browser: Astro pages + React islands] -->|HTTPS, sesión cookie HttpOnly| Astro[Astro SSR / Actions]
  Astro -->|Publishable key + sesión verificada| Auth[Supabase Auth]
  Astro -->|Sesión SSR y lecturas RLS por tenant| Data[Supabase Data API / PostgreSQL]
  Astro -->|Secret key, solo servidor| Admin[Supabase Auth Admin / RPC privilegiadas]
  Astro -->|HTTPS + token interno, sin PII| API[FastAPI financiero]
  Storage[Supabase Storage privado] -->|Signed URL temporal| Browser
  Astro -->|autorización previa y URL firmada| Storage
```

El navegador nunca recibe `SUPABASE_SECRET_KEY` ni `FINANCIAL_API_TOKEN`. Lecturas usan sesión verificada y RLS; operaciones que requieren privilegio usan clave del servidor solo después de autorizar perfil, rol y establecimiento en Astro. FastAPI recibe entradas financieras sin PII. URLs de Storage son temporales y el bucket mantiene acceso privado.

### Motor financiero

- Python 3.12 y FastAPI alojan cálculos financieros en un límite independiente.
- Entradas validadas, salidas tipadas y reglas financieras versionadas y documentadas.
- Usar decimal de precisión adecuada; nunca `float` binario para importes críticos.
- FastAPI ejecuta cálculos puros y no recibe PII. Todas las rutas salvo `/health` exigen `x-internal-token`; Astro lee el token de `process.env` en runtime. El secreto se compara en tiempo constante y no se serializa al cliente.
- Astro autoriza el usuario y tienda bajo sesión SSR antes de llamar al motor. Las escrituras financieras vuelven a validar actor, estado, tenant, límites y montos en RPC transaccionales.
- Las convenciones ejecutables están en `FINANCIAL_ENGINE.md`, identificadas como decisiones propias cuando el enunciado no fija el detalle. Ejercicios sintéticos prueban el motor; contrastar con el curso antes de afirmar equivalencia con ejercicios oficiales.
- `apps/web` llama a FastAPI solo desde Astro Actions en el servidor; el endpoint de cálculo no recibe PII. Las acciones recargan precios/condiciones del tenant bajo sesión autenticada.
- Escrituras de ventas y pagos pasan por RPC transaccionales restringidas a `service_role`; Astro obtiene usuario y rol con el cliente de sesión, y luego usa la clave privilegiada solo servidor. Cada RPC vuelve a validar perfil, membresía, tenant, cliente, modalidad, precios, límite e idempotencia. La clave se guarda únicamente en `.env` ignorado, nunca en `PUBLIC_*` ni en una isla React.
- La disponibilidad requiere migraciones de fases 08–09 y 10–12 aplicadas. El código local compila con esquema no aplicado, pero operaciones financieras fallarán hasta configurar el backend y la base.

## Flujo de una operación financiera

1. La persona autenticada envía una operación al servidor Astro.
2. El servidor verifica identidad, rol, establecimiento activo y autorización.
3. Las políticas RLS aplican una segunda barrera para lecturas y escrituras en Supabase.
4. El servidor solicita un cálculo al motor financiero con entradas validadas y contexto autorizado.
5. La operación persiste de forma consistente junto a sus importes, condiciones y cronograma resultante.
6. La respuesta muestra el resultado guardado y permite consultar su historial.

Las escrituras se coordinan así: FastAPI calcula; la acción SSR reconstruye entradas desde Supabase; RPC transaccional inserta todo el snapshot y vuelve a validar integridad y crédito. La clave privilegiada de Supabase solo vive en el servidor. Evitar confirmar una obligación sin cronograma.

#### Operaciones comerciales — fases 10–12

- FastAPI calcula simulaciones, cronogramas, mora, liquidación completa y fechas de corte. El cálculo monetario permanece en Python `Decimal`.
- La escritura de venta vuelve a consultar artículos y condiciones en SSR. La transacción Postgres bloquea la ficha, valida precios/modos, revisa `customers.credit_used`, inserta venta, líneas y obligaciones, actualiza el saldo y usa idempotencia.
- El pago vuelve a liquidar obligaciones completas desde el servidor. La RPC bloquea cliente y obligaciones, exige suma exacta, registra recibo/aplicaciones y marca obligaciones pagadas en una transacción.
- Los estados de cuenta son snapshots únicos por tenant, cliente y fecha. Incluyen ventas ordenadas, artículos, obligaciones y mora calculada.
- No se habilitan INSERT/UPDATE directos a `authenticated` en tablas financieras. Grants/RLS y aislamiento requieren pgTAP local antes de aplicación remota.

## Seguridad

- Denegar por defecto; mínimo privilegio por rol.
- Derivar tenant e identidad del contexto autenticado, nunca confiar en IDs enviados por el cliente.
- Aplicar RLS a todas las tablas multi-tenant y comprobar políticas contra acceso cruzado.
- Mantener claves privilegiadas solo en el servidor y fuera del control de versiones.
- La publishable key es de uso público. Astro obtiene `SUPABASE_SECRET_KEY` desde `globalThis.process.env` en runtime para RPC de escritura autorizadas; solo hay compatibilidad local con el nombre legacy `SUPABASE_SERVICE_ROLE_KEY`. Ninguna clave secreta llega a browser bundles. `.env` permanece fuera de Git.
- Validar, limitar y normalizar entradas en el servidor; validar tipos y rangos financieros en ambos límites.
- Proteger carga y lectura de archivos por tenant; validar tipo, tamaño y permisos.
- Registrar operaciones críticas sin almacenar credenciales ni datos secretos.
- Definir mitigación de abuso, sesiones, retención, copias de seguridad y respuesta a incidentes antes de producción.

## Analytics y reportes — fases 13–14

- El portal del cliente expone sus compras, snapshots, cronogramas, pagos, aplicaciones y cortes guardados mediante RLS. La mora vigente se calcula en FastAPI; el cliente no modifica condiciones ni registra cobros.
- `loadStoreAnalytics` autoriza la tienda, filtra cada lectura por `store_id`, agrega dinero en centavos enteros y agrupa monedas sin conversión. Los gráficos convierten a `number` solo para dibujo; tablas y CSV conservan decimales exactos.
- `public.get_platform_analytics()` devuelve conteos globales mínimos y solo se ejecuta para `super_admin`; no incluye nombres, UUID ni correos. Requiere migración `20261125100000_platform_analytics.sql`.
- Los reportes CSV comprueban rol/tenant en SSR, validan filtros, escapan comillas y neutralizan fórmulas CSV. La impresión oculta navegación y controles.

## Límites y decisiones abiertas

- Configuración de dominios/Auth y validación integrada de SSR/RLS/pgTAP; migraciones 11/11 aplicadas y sincronizadas según el propietario.
- La disponibilidad/latencia de planes gratuitos y la decisión económica de pasar a servicio siempre activo.
- Retención, borrado y recuperación de auditoría.

Las operaciones de venta/pago ya tienen RPC transaccionales e idempotencia; pgTAP integrado sigue pendiente. El propietario confirmó posteriormente 11/11 migraciones remotas sincronizadas; no se reconectó en Fase 017.1.

## Arquitectura consolidada para entrega — 2026-11-27

El diagrama editable y exportable está en [`diagrams/arquitectura.mmd`](diagrams/arquitectura.mmd). Resume los límites reales; no representa una URL pública desplegada.

| Capa | Responsabilidad comprobada | Implementación / fuente |
| --- | --- | --- |
| Navegador | Presenta SSR e hidrata únicamente islas interactivas; mantiene sesión en cookies | `apps/web/src/middleware.ts`, `apps/web/src/components/`, `apps/web/package.json` |
| Web SSR | Astro Node procesa rutas, acciones, autenticación y autorización; usa Zod/TypeScript | `apps/web/astro.config.mjs`, `apps/web/src/middleware.ts`, `apps/web/src/actions/`, `apps/web/src/lib/` |
| Motor | FastAPI/Pydantic recibe cálculos sin PII; `Decimal` resuelve tasas, cronogramas y mora | `apps/api/app/main.py`, `apps/api/app/models.py`, `apps/api/app/financial.py` |
| Datos e identidad | Supabase Auth identifica; PostgreSQL/RLS almacena y limita datos por usuario/establecimiento; RPC acotan escrituras financieras | `supabase/migrations/`, `apps/web/src/lib/supabase/`, `apps/web/src/lib/financial-actions.ts` |
| Archivos | Storage privado conserva imágenes; permisos se comprueban con políticas y carpetas de usuario/tenant | Migraciones de negocio, Storage y Mi Perfil; `apps/web/src/lib/profile.ts` |

### Entorno y estado

- **Local verificado/reportado:** servicios Astro y FastAPI respondieron HTTP 200 en sus health checks durante 016.5; ventas y Customer B se observaron desde sesión autenticada local.
- **Remoto:** el propietario confirmó proyecto Supabase `your Supabase project`, 11/11 migraciones sincronizadas y verificaciones agrupadas. Esta fase no se reconectó al proyecto.
- **Despliegue preparado, no ejecutado:** `render.yaml` declara dos servicios web Free (Node/Astro y Python/FastAPI), más grupo de variable interna. No hay despliegue público confirmado; no afirmar disponibilidad, costo real ni SLA.
- **Seguridad:** secreto Supabase y token financiero viven en servidor. Astro verifica usuario/rol/tenant; RLS protege lecturas; escrituras financieras llaman RPC transaccionales con validación e idempotencia. El motor no recibe PII.

Las referencias de ruta identifican los componentes para informe. Versiones exactas se encuentran en `apps/web/package.json` y `apps/api/requirements.txt`; no duplicar esa lista al mantener dependencias.
