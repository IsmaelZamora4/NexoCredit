# Despliegue de NexoCredit

## Estado de producción — D06 (2026-11-27)

El propietario confirmó el despliegue y completó una validación manual enfocada en producción.

- **Web:** [https://nexocredit.vercel.app](https://nexocredit.vercel.app)
- **API:** [https://nexo-credit-api.vercel.app](https://nexo-credit-api.vercel.app)
- **Repositorio:** [github.com/IsmaelZamora4/NexoCredit](https://github.com/IsmaelZamora4/NexoCredit)

Flujos observados por el propietario: landing pública, inicio y cierre de sesión, Super Admin, Store Admin, ventas A y B, simulación financiera mediante FastAPI y portal Customer con saldo PEN 1,003.66 y vencimiento 07/12/2026. No se repitieron pruebas ni auditorías para este registro.

Este cierre acredita ese smoke check manual. No representa una certificación integral de seguridad ni demuestra pruebas exhaustivas de RLS, aislamiento directo entre tenants, concurrencia, recovery/invitaciones por correo, health endpoints en producción o suites pgTAP.

## Preparación D01 (registro histórico)

Preparación local para GitHub y dos proyectos Vercel conectados al mismo repositorio, conservando Supabase `your Supabase project` como base remota. D01 no crea repositorio remoto, no publica cambios, no despliega ni ejecuta migraciones. Render queda como alternativa solo si una incompatibilidad real impide usar Vercel.

## Compatibilidad confirmada

- **Web:** Astro `7.4.13`, SSR (`output: 'server'`) y adaptador oficial `@astrojs/vercel` `11.0.22` (peer `astro: ^7.0.0`). El adaptador Vercel se selecciona en el entorno de Vercel; el desarrollo y el servidor standalone local conservan `@astrojs/node`.
- **Middleware y autenticación:** middleware Astro en runtime Node/Functions, cookies mediante `@supabase/ssr`, callbacks y acciones SSR. No se habilita Edge Middleware ni el API de sesiones de Astro; las sesiones Supabase se mantienen en cookies.
- **Secreto Supabase:** `SUPABASE_SECRET_KEY` se declara como `server`/`secret` en `astro:env/server` y se lee con `getSecret()`. El adaptador puede leerla durante SSR sin exponerla a bundles de navegador. Se acepta el prefijo actual `sb_secret_`; `SUPABASE_SERVICE_ROLE_KEY` permanece como compatibilidad legacy local y no se debe configurar como variable nueva en Vercel.
- **API:** `apps/api/app/main.py` exporta `app = FastAPI(...)`; Vercel reconoce `app/main.py` como entrypoint. `apps/api/requirements.txt` declara las dependencias y `apps/api/.python-version` fija Python `3.12`, disponible en Vercel.
- **Ejecución del API:** no depende de un proceso residente, base de datos local ni escritura persistente en disco. `GET /health` es público y devuelve versión/estado. Los demás endpoints exigen `x-internal-token`; comparación constante y respuesta `401` si no coincide, `503` si falta el secreto.
- **Estado:** la aplicación persiste datos en Supabase; el API solo calcula dentro de cada solicitud. Vercel FastAPI se ejecuta como Function, por lo que no se depende de estado en memoria entre solicitudes.

Fuentes oficiales: [Astro en Vercel](https://docs.astro.build/en/guides/integrations-guide/vercel/), [variables secretas de Astro](https://docs.astro.build/en/reference/modules/astro-env/), [FastAPI en Vercel](https://vercel.com/docs/frameworks/backend/fastapi), [runtime Python de Vercel](https://vercel.com/docs/functions/runtimes/python), [versiones de Node.js en Vercel](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions).

## Configuración de los proyectos Vercel

Crear los proyectos después de publicar el repositorio y conectar ambos al mismo repositorio GitHub. En cada uno, seleccionar su directorio raíz; no usar la raíz del monorepo.

| Ajuste | Proyecto Web | Proyecto API |
| --- | --- | --- |
| Root Directory | `apps/web` | `apps/api` |
| Framework Preset | `Astro` | `FastAPI` |
| Install Command | `npm ci` | Automático desde `requirements.txt` |
| Build Command | `npm run build` | Automático; dejar vacío |
| Output Directory | Dejar vacío / valor predeterminado | No aplica |
| Runtime | Node.js `24.x` | Python `3.12` desde `.python-version` |

No se requiere `vercel.json`, comando de inicio ni entrypoint personalizado. Mantener Fluid Compute habilitado para FastAPI si el panel lo presenta como opción predeterminada. La URL del API será pública, pero el token interno protege sus endpoints de cálculo.

## Variables de entorno

Configurar valores reales solo en **Vercel → Project → Settings → Environment Variables**. No pegarlos en el repositorio, capturas, comandos compartidos ni chat. Las variables `PUBLIC_*` se incorporan al cliente por diseño; únicamente deben contener el endpoint Supabase y la clave publicable. `SUPABASE_SECRET_KEY` y `FINANCIAL_API_TOKEN` son secretos de servidor.

| Variable | Web | API | Uso |
| --- | :---: | :---: | --- |
| `PUBLIC_SUPABASE_URL` | Sí | No | URL del proyecto Supabase existente. |
| `PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Sí | No | Clave publicable `sb_publishable_` del mismo proyecto. |
| `PUBLIC_APP_URL` | Sí | No | Origen HTTPS de producción de la Web, sin rutas. |
| `SUPABASE_SECRET_KEY` | Sí, secreta | No | Clave `sb_secret_`; solo la usa SSR para acciones administrativas autorizadas. Requerida para ese flujo en producción aunque el schema local permite omitirla durante el build. |
| `FINANCIAL_API_URL` | Sí | No | Origen HTTPS del proyecto API, por ejemplo `https://<dominio-api>/`. Se usa desde Astro SSR. |
| `FINANCIAL_API_TOKEN` | Sí, secreta | Sí, secreta | El mismo valor aleatorio en ambos proyectos; el API valida `x-internal-token`. |

Asignar los secretos a Production y, si se van a usar previews con funciones financieras o administrativas, también a Preview. `PUBLIC_APP_URL` debe ser el origen de Web permitido para ese entorno. Los previews de Vercel tienen dominios variables; no agregar comodines de redirect a Supabase. Si no se configura un origen de preview estable y permitido, probar autenticación solo en Production.

Los ejemplos locales están en `apps/web/.env.example` y `apps/api/.env.example`. Los `.env` reales son ignorados por Git; esta preparación solo confirmó presencia de las variables requeridas, sin leer ni revelar valores.

## Secuencia de despliegue prevista en D01 (registro histórico)

1. Publicar el commit aprobado en GitHub y crear ambos proyectos Vercel conectados al mismo repositorio, configurando sus respectivos Root Directory y comandos.
2. Configurar las variables de Supabase y generar un único `FINANCIAL_API_TOKEN` aleatorio. Registrar el mismo valor como secreto en API y Web; no reutilizar la clave Supabase.
3. Desplegar primero `apps/api`, copiar su dominio HTTPS a `FINANCIAL_API_URL` en Web y comprobar `GET /health`.
4. Desplegar Web con `PUBLIC_APP_URL` configurada al dominio HTTPS final y verificar `GET /healthz`, login, callbacks y una llamada financiera SSR.
5. En el proyecto Supabase `your Supabase project`, abrir **Authentication → URL Configuration** y configurar:
   - **Site URL:** `https://<dominio-web>`.
   - **Redirect URLs:** `https://<dominio-web>/auth/callback` y `https://<dominio-web>/auth/confirm`.
   - Conservar localhost solo para desarrollo. No usar dominios inventados ni patrones wildcard.
6. Verificar las plantillas de invitación y recuperación para que usen `/auth/confirm?token_hash={{ .TokenHash }}&type=invite` y `type=recovery`, respectivamente. No se cambia configuración Supabase durante D01.

## Cobertura de comprobación posterior a publicación

La validación manual D06 confirmó login/logout, acceso de Super Admin y Store Admin, ventas A/B y una simulación financiera mediante FastAPI. No se registraron comprobaciones independientes de:

1. `GET https://nexo-credit-api.vercel.app/health` ni `GET https://nexocredit.vercel.app/healthz` en producción.
2. Respuesta `401` de una ruta financiera sin `x-internal-token`.
3. Recuperación/invitación por correo, redirects Auth y revisión de cookies.
4. Autorización/RLS exhaustiva, acceso cruzado entre tenants, concurrencia y pruebas pgTAP.
5. Revisión de logs productivos para errores, secretos, cabeceras de token o datos personales.

No ejecutar migraciones desde Vercel. El proyecto Supabase, sus datos, políticas y roles permanecen sin cambios.

## Alternativa Render

Se conserva `render.yaml` como alternativa disponible. No es necesaria por compatibilidad: Vercel admite tanto el adaptador Astro como FastAPI con el entrypoint actual. Usar Render solo si el build enfocado o una prueba real de Vercel demuestra una incompatibilidad que no se puede corregir de forma localizada.

## Resultado D01 — preparación previa al despliegue

**D01 — READY FOR GITHUB & VERCEL.** Astro SSR compiló con el adaptador Vercel y con el adaptador Node local. Pasaron siete pruebas enfocadas en cliente administrativo SSR y rutas de autenticación/redirección (2 archivos); la prueba local del API para `/health` y el token interno pasó (1/1). El entrypoint y `requirements.txt` del API coinciden con el runtime FastAPI/Python oficial de Vercel. Las URLs de producción y su comportamiento se registraron después, en D06.

La instalación reproducible `npm ci` y las compilaciones no ejecutaron ningún despliegue. `npm audit --omit=dev` encontró cero vulnerabilidades en dependencias de producción. El análisis completo aún reporta cuatro avisos moderados en herramientas de desarrollo (`shadcn` → `ts-morph` → `minimatch`); no se aplicó una actualización forzada fuera del alcance D01. El adaptador traía `path-to-regexp@6.1.0` con severidad alta; se fijó solo esa dependencia transitiva a `6.3.0`, y la auditoría de producción quedó limpia.

El escaneo de patrones de claves, JWT y tokens no encontró hallazgos en 263 archivos actuales ni en 712 objetos Git alcanzables. Los `.env` reales están ignorados; se comprobó su configuración por nombre y presencia sin registrar valores. Los valores de `SUPABASE_SECRET_KEY` y `FINANCIAL_API_TOKEN` no aparecieron en los assets generados ni de navegador. Las evidencias documentales no mostraron patrones de credenciales, correos ni teléfonos; la captura Customer contiene únicamente el cliente demo y sus importes de demostración.

Los checks `git diff --check` y `git diff --cached --check` pasaron en D01. `apps/web/.vercel/` está ignorado para evitar que el build local se suba por accidente. En D01 todavía no existían dominios Vercel definitivos; D06 registra los dominios de producción confirmados por el propietario.
