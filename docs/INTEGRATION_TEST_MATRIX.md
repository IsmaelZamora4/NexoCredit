# Matriz de integración y aceptación

`PASS` identifica comprobación realmente ejecutada; `Pendiente` requiere entorno/identidades integradas. Las pruebas unitarias no sustituyen PostgreSQL, RLS o navegador SSR autenticado.

> **Estado consolidado 2026-11-27:** las tablas históricas reflejan el momento de cada actividad. Para el estado actual, prevalece el cierre 016.5 de abajo. La fase 017.1 no repitió suites, pruebas remotas ni operaciones de aplicación.

| Flujo | Prueba | Estado |
| --- | --- | --- |
| Cálculos, periodos, gracia, mora, pago completo y TIR | Pytest | PASS: suite completa previa 18/18; fase 016.4 repitió 9 pruebas financieras dirigidas |
| Caso sintético A, fórmulas independientes | Script `Decimal` separado del motor | PASS: gracia PEN 3.47, pagos PEN 340.86/340.86/340.85, saldo 0.00; coincide con la referencia financiera documentada y la prueba de referencia |
| Caso sintético B, conversión nominal y mora | Script `Decimal` separado del motor | PASS: TEA 0.126825030131969720…, mora PEN 0.85, pago PEN 1,018.85 |
| Dinero exacto, filtros, CSV, proyección de cobranzas y notificaciones | Vitest | PASS reportado por el propietario: 68/68; no repetido en esta ejecución |
| TypeScript/Astro | `npm run check` | PASS en cierre 016.5: 122 archivos, 0 errores, 0 warnings y 4 hints por `FormEvent` de React obsoleto en Perfil |
| Compilación SSR | `npm run build` | PASS: compilación Astro SSR Node en cierre 016.5 |
| Sintaxis/estructura Blueprint Render | YAML parse con dependencia ya instalada | PASS: dos servicios Free y grupo interno reconocidos; no despliega |
| FastAPI | TestClient, token ausente/inválido/válido y salud pública | PASS |
| Registro, acceso Super Admin/Store Admin y vínculo Customer | Demostración por interfaz reportada por el propietario | Super Admin/Store Admin reportados como demostrados; vínculo Customer y resumen del portal de demostración reportados como correctos; el resto de vistas Customer sigue pendiente |
| Carga de imagen del catálogo | Interfaz y Storage remoto | Operativa, reportado por el propietario; sin captura versionada |
| Panel Super Admin e historial remoto | Interfaz y Supabase CLI | Confirmado por el propietario: 11/11 versiones iguales en Local y Remote |
| Login, roles y sesiones SSR de los tres roles | Cuentas sintéticas en entorno Supabase | Parcial: Super Admin y Store Admin demostrados; la validación end-to-end Customer requiere una sesión de prueba activa |
| Alta de establecimiento y vínculo de administrador | Super Admin real | Pendiente |
| Alta de clientes y catálogo de demostración | Store Admin en `/app/store/customers` y `/app/store/catalog` | PASS por UI en Bodega existente: 2 fichas y 2 productos sintéticos registrados; listado volvió a cargarse desde SSR. No se crearon usuarios Customer. |
| Venta y cronograma A | Detalle de venta SSR autenticado | PASS: venta persistida el 2026-11-26; capital usado PEN 1,003.47; tres obligaciones pendientes 2027-01-07/02-07/03-07, con intereses PEN 9.52/6.38/3.20; total PEN 1,022.57. |
| Venta y cronograma B | Detalle de venta SSR autenticado | PASS: venta persistida el 2026-11-26; capital PEN 1,000; obligación pendiente 2026-12-07, interés PEN 3.66; total PEN 1,003.66. |
| Sistema francés, gracia y snapshots | Comparar cronograma persistido | PASS para A: gracia capitalizada PEN 3.47 y método francés, cronograma persistido; corte no generado porque el próximo corte es 2026-11-30. |
| Caso A exacto desde formulario UI (compra 15-sep-2026) | Venta → vista previa | Bloqueado por la interfaz actual: `CreditSaleForm` no expone fecha de compra; el servidor usa fecha/hora actual. No se backdateó ni se alteró el sistema |
| Caso A adaptado a fecha actual | Venta guardada y detalle con cronograma | PASS: compra 2026-11-26, corte previsto 2026-11-30, gracia 11 días; cuotas 2027-01-07/02-07/03-07: PEN 340.86/340.86/340.85; gracia PEN 3.47; total PEN 1,022.57. Persistencia confirmada desde UI. Los registros de cálculo académicos se conservan en el proyecto privado. |
| Caso B adaptado a fecha actual | Venta guardada y detalle con obligación | PASS: 12% nominal anual/m=12 → TEA 0.126825030131969720661201…; corte previsto 2026-11-30, vencimiento 2026-12-07, interés PEN 3.66 y total PEN 1,003.66. Persistencia confirmada desde UI. Los registros de cálculo académicos se conservan en el proyecto privado. |
| Mora de un día, prelación y rechazo de importes parciales/excedidos | Pruebas financieras controladas de Pytest | PASS reportado previamente dentro de Pytest 18/18; no repetido. Ejemplo controlado: mora PEN 0.85 y total PEN 1,018.85 |
| Exceso de límite y moneda | RPC financiera con transacción concurrente | Pendiente |
| Cobro completo, mora e idempotencia | Dos solicitudes concurrentes y reintento | Pendiente |
| Cuenta corriente y obligaciones | `/app/store/accounts` Store Admin Bodega | PASS: A crédito usado PEN 1,003.47, disponible PEN 996.53, tres pendientes e interés PEN 19.10; B crédito usado PEN 1,000, disponible PEN 1,000, una pendiente e interés PEN 3.66; 0 vencidas. |
| Cortes de cuenta | Controles de corte por ficha activa | No generado: siguiente fecha aplicable 2026-11-30. Se dejó sin fijar antes del día de corte para no congelar un snapshot prematuro. |
| Cobro completo y mora integrada | `/app/store/payments` a fecha 2026-11-26 | No disponible aún: ambas ventas están guardadas, no hay cobros registrados y ninguna obligación ha vencido. B vence 2026-12-07; A vence desde 2027-01-07. Mora/prelación/rechazo parcial siguen cubiertos solo por pruebas financieras controladas reportadas previamente. |
| Cuenta Customer y portal | Vinculación y sesión Customer | Parcial: el propietario reportó métricas correctas en el portal de demostración. La validación end-to-end de compras, cuotas, estado de cuenta, pagos y aislamiento Customer sigue pendiente. |
| Acceso Customer a rutas administrativas | Sesión Customer y navegación directa | Pendiente: no se comprobó la denegación de rutas administrativas en navegador durante esta continuación. No se restableció ni modificó Auth. |
| Aislamiento entre tenants | Store Admin Bodega vs. Taller y Customer Demo B vs. A | PASS parcial por UI anterior: Bodega muestra A/B; Taller muestra 0 clientes, ventas, cuentas u obligaciones. El aislamiento de Customer frente a Cliente Demo A no se verificó en navegador. |
| Migraciones nuevas y políticas | pgTAP local en PostgreSQL aislado | PgTAP sigue pendiente: Docker no iniciado por riesgos documentados. Separado de la verificación remota de Storage/Mi Perfil (9/9), ya confirmada |
| Vista de estado de cuenta y responsive | Navegador autenticado con datos sintéticos | Pendiente |
| Condiciones completas, conservación de fichas históricas y permisos de auditoría | `supabase/tests/credit_terms_audit_test.sql` | Preparada: 11 aserciones; no ejecutada, requiere PostgreSQL aislado |
| Presentación de avisos y enlaces por rol | Vitest `src/lib/notifications.test.ts` | PASS focalizado en esta ejecución: Super Admin, Store Admin, Customer y perfiles; 37 pruebas focalizadas totales aprobadas. |
| Destinatarios, aislamiento, permisos de lectura, eventos y deduplicación | `supabase/tests/notification_center_test.sql` | Preparada: 33 aserciones; no ejecutada, requiere PostgreSQL aislado |
| Storage de catálogo y Mi Perfil | Preflight/aplicación/verificador agrupados | PASS confirmado por el propietario: preflight 9/9, aplicación exitosa, verificación 9/9; tres políticas de catálogo y requisitos RLS de avatares |
| Cuatro migraciones de Storage y Mi Perfil | `migration repair` + `migration list` | PASS confirmado: repair de `20261125233056`, `20261125233849`, `20261125234950`, `20261126031343`; historial actual 11/11 Local/Remote |
| Migración base de notificaciones `20261126010000` | Preflight, verificación e historial remoto | Aplicada, verificada y sincronizada previamente, confirmado por el propietario |
| Migración Notification Center 2.0 `20261126050000` | SQL Editor: preflight, aplicación transaccional, verificación y migration repair | PASS reportado por el propietario: 12/12, aplicación exitosa, 15/15 y repair; `migration list` 11/11 Local/Remote |
| Triggers, no-op, fallos, deduplicación y aislamiento 2.0 | `supabase/tests/notification_center_2_test.sql` | Pendiente: 17 aserciones pgTAP preparadas, no ejecutadas |
| Campana SSR autenticada, contador y acciones de lectura | Navegador con Supabase remoto | Parcial: feed visible con sesión Store Admin; el marcado como leído conserva el flujo existente. No se generó ni clickeó aviso de asignación para validar el recorrido en vivo. |
| Mi Perfil | Navegador autenticado con cuenta de prueba | Pendiente: datos mostrados, guardar nombre, previsualizar/subir foto y confirmar persistencia; correo/contraseña con cuenta controlada |

### Responsive web — cierre 016.5

| Superficie | Viewports / comprobación | Estado |
| --- | --- | --- |
| Landing, login y registro | 320, 375, 390, 430, 768, 820, 1024, 1280, 1440 y 1920 px; ancho total del documento | PASS: 30 combinaciones sin overflow horizontal |
| Recuperación, activación y restablecimiento | 320, 390, 768 y 1280 px; ancho total del documento | PASS: 12 combinaciones sin overflow horizontal |
| Diálogo y panel del Design System | 320×568 y 568×320 px; límites del diálogo y scroll interno | PASS: sin overflow de página; el panel cabe en orientación horizontal y mantiene scroll interno |
| Workspace autenticado (dashboards, tablas, gráficos, forms, menú móvil, perfil y notificaciones) | Sesión Store Admin disponible; comprobaciones funcionales enfocadas de esta fase | Persistencia y módulos financieros se comprobaron; no se repitió la matriz responsive ni se probaron Perfil/Customer |
| Acceso visual de tema | Login a 375 px, claro y oscuro/sistema | PASS: modo claro y modo del sistema renderizan sin overflow horizontal |

El propietario confirmó: Storage/Mi Perfil 9/9; `20261126050000` preflight 12/12, aplicación exitosa, verificación 15/15 y repair; `migration list` 11/11 Local/Remote. Son resultados reportados por el propietario; no se repitieron consultas remotas. No reaplicar ni reparar las migraciones confirmadas.

Últimos resultados reportados por el propietario: Vitest 68/68 y Pytest 18/18. No se repitieron. En la ejecución previa: 37 pruebas focalizadas Vitest aprobadas; Astro Check sobre 142 archivos con 0 errores, 0 warnings y 4 hints existentes; health Astro/FastAPI HTTP 200. En esta continuación no se repitieron. Los resultados y persistencia de A/B se comprobaron en UI SSR, con cuentas y proyección; no se registraron cobros ni cortes.

En esta continuación se ejecutaron solo pruebas relacionadas con fechas: 3 archivos y 8 pruebas Vitest aprobadas. Causa TIR: `purchase_at` es timestamp UTC; `slice(0, 10)` tomaba 27/11 en UTC en vez del día comercial 26/11 en America/Lima. Causa de vencimiento Customer: `due_date` es `DATE` civil; `new Date('2026-12-07')` aplicado a Lima presentaba el 06/12. Se añadió el helper compartido `limaCalendarDate`/`formatLimaDate`; no se cambiaron registros ni cálculos. Prueba focalizada espera compra 26/11/2026 y mantiene vencimiento 07/12/2026. Falta confirmación visual autenticada.

Al 2026-11-27, el siguiente corte y vencimiento de la demostración aún eran futuros; no se generó un corte prematuro ni un cobro con fecha futura. Cobros reales y mora integrada dependen de las fechas permitidas por el sistema; mora, prelación y rechazo de pagos parciales siguen cubiertos por pruebas financieras controladas reportadas previamente.

## Cierre de desarrollo y transición 017

| Área | Evidencia actual | Pendiente real |
| --- | --- | --- |
| Autenticación | Registro, Super Admin, Store Admin y vínculo de administrador demostrados por el propietario; vínculo Customer de B reportado | Reingreso Customer y recorrido completo SSR después de recuperar acceso |
| Catálogo y Storage | Carga de imágenes, preflight 9/9, verificación 9/9, reparación e historial 11/11 confirmados | Recorrido de catálogo autenticado y captura |
| Mi Perfil | Requisitos remotos aplicados/verificados; migración sincronizada | Probar lectura/edición de nombre, foto, correo y contraseña en UI con cuenta controlada |
| Notificaciones | Migraciones base y 2.0 aplicadas, verificadas estructuralmente y sincronizadas según el propietario | Ejecutar 17 pgTAP y probar campana, contador, cierre y lectura con sesión autenticada |
| Motor financiero | Pytest 18/18 reportado; ventas A/B confirmadas y cronogramas persistidos en UI | Cuenta/cobro, portal y corte permanecen condicionados por vencimiento y vinculación Customer |
| Cuenta corriente, portal y cobros | A/B se muestran con saldos y obligaciones; portal B vinculado y métricas reportadas por el propietario | Revalidar vistas Customer tras recuperar acceso; corte el 30/11; cobro completo cuando sea exigible por el sistema |
| Aislamiento multi-tenant | Admin Bodega ve sus dos ventas; Admin Taller ve cero ventas, clientes y obligaciones | Filtro por Customer frente a Demo A y denegación de rutas administrativas; pgTAP pendiente |
| Git | Rama `main`, HEAD `044f378`, cambios locales consolidados para revisión | Commit técnico preparado; esperar autorización para ejecutarlo |

### Ejecución local de cierre 016.5

| Verificación | Resultado | Alcance |
| --- | --- | --- |
| `GET http://localhost:4321/healthz` | HTTP 200 | Salud local Astro; no prueba ruta autenticada |
| `GET http://localhost:8000/health` | HTTP 200 | Salud local FastAPI; no prueba persistencia |
| Caso A adaptado | PASS integrado en UI | Venta y cronograma persistidos: gracia PEN 3.47; 3 cuotas PEN 340.86/340.86/340.85; total PEN 1,022.57 |
| Caso B adaptado | PASS integrado en UI | Venta y obligación persistidas: TEA 0.126825030131969720661201…, interés PEN 3.66, total PEN 1,003.66, vence 2026-12-07 |
| Docker/PostgreSQL local | No iniciado | No había contenedores ni configuración local Supabase; se conservan advertencias históricas de exposición de puertos e iptables |
| Navegador autenticado | Store Admin y Customer de demostración | A/B, cronogramas y aislamiento de administradores verificados previamente. No se generaron cobros ni cortes antes de las fechas permitidas. |

### Actualización final Customer y notificaciones — 2026-11-27

| Flujo | Prueba | Estado |
| --- | --- | --- |
| Portal Customer B | `/app/customer`, compras, cuotas, pagos y estado de cuenta autenticados | PASS: límite PEN 2,000.00; usado PEN 1,000.00; disponible PEN 1,000.00; uso 50%; pendiente PEN 1,003.66; vencido PEN 0.00. Compras muestra la venta B del 26/11; una obligación vence 07/12/2026 con interés PEN 3.66 y mora PEN 0.00. |
| Historial de pagos Customer | `/app/customer/payments` | PASS: sin pagos registrados; no se adelantó el vencimiento ni se creó una operación de cobro. |
| Fecha civil de vencimiento | `/app/customer/installments` y `/app/customer/account` | PASS visual: 7 dic. 2026. TIR 26/11/2026 no revalidada en pantalla por falta de sesión Store Admin; corrección y pruebas focalizadas previas siguen documentadas. |
| Aislamiento Customer | Lista de compras y cuenta vinculada a Cliente Demo B | PARCIAL: solo aparece la venta B. No se hizo consulta directa por ID de la venta A; esto no sustituye un test RLS de cruce entre clientes. Aislamiento administrativo Bodega/Taller permanece PASS previamente observado. |
| Restricción de rutas administrativas | Navegación Customer a `/app/admin/stores` y destino Store de notificación antes del hotfix | PASS: middleware devolvió `unauthorized?reason=admin` y `unauthorized?reason=store`. |
| Destino de aviso `customer_linked` | Vitest dirigido y clic en bandeja Customer | PASS: caso reproducido; después del fix, ruta visible y navegada `/app/customer?store=…`. Store Admin conserva la ruta de detalle. No se cambió RLS ni se concedió acceso. |
| Regresión de notificaciones | `pnpm exec vitest run src/lib/notifications.test.ts` | PASS: 1 archivo, 10/10 pruebas. |
| Tipos Astro/React | `pnpm exec astro check` | PASS: 144 archivos, 0 errores, 0 warnings, 4 hints existentes por `FormEvent` obsoleto en `ProfileSettings.tsx`. |
| Corte y cobro reales | Corte 30/11 y vencimiento 07/12 de B | Pendiente por fecha efectiva. No crear snapshot prematuro ni simular cobro o mora. Pruebas financieras controladas existentes cubren mora, prelación y rechazo de pagos parciales/excedidos. |
| Evidencia visual | Captura del dashboard Customer entregada en esta sesión | Guardada como `docs/evidence/016.5-customer-portal-2026-11-27.png`; no contiene códigos ni credenciales. |

## Matriz canónica de cierre 016.5 — actualización 2026-11-27

| Requisito | Resultado actual | Tipo de evidencia | Pendiente/alcance |
| --- | --- | --- | --- |
| Venta A y cronograma francés persistidos | PASS: 26/11/2026; capital base PEN 1,000.00; gracia PEN 3.47; principal ajustado PEN 1,003.47; cuotas PEN 340.86, 340.86 y 340.85; total PEN 1,022.57 | Confirmación Store Admin del propietario, con evidencia estructurada reservada al proyecto académico privado | Captura gráfica del detalle no archivada |
| Venta B y obligación de fin de mes persistidas | PASS: compra 26/11/2026; TEA 12.682503013196972…%; interés PEN 3.66; total PEN 1,003.66; vence 07/12/2026 | Confirmación Store Admin del propietario y registro estructurado | Captura gráfica del detalle no archivada |
| Cuenta corriente y reporte | PASS reportado desde UI: capital PEN 2,000.00; cartera pendiente PEN 2,026.23; cobros PEN 0.00; vencido PEN 0.00; cuatro obligaciones proyectadas | Observación registrada en JSON | Vista TIR corregida en código y pruebas focalizadas, pero sin confirmación visual de Store Admin |
| Customer B, compras, cuotas, estado e historial | PASS visual: compra B; obligación PEN 1,003.66 (capital 1,000.00 + interés 3.66); pago vacío; vencido 0; vence 07/12/2026 | [`016.5-customer-portal-2026-11-27.png`](evidence/016.5-customer-portal-2026-11-27.png) más observación de cierre | No hubo cobro porque la fecha efectiva es futura al 27/11 |
| Notificación `customer_linked` | PASS dirigido 10/10 y clic real por Customer; abre portal autorizado según rol SSR | Vitest dirigido y observación navegador consignados en cierre | No acredita el conjunto completo de campana/estados |
| Rutas administrativas para Customer | PASS: middleware denegó rutas Admin/Store con `unauthorized?reason=admin` y `unauthorized?reason=store` | Observación navegador registrada | No eliminar barreras ni usar URL como autorización |
| Aislamiento entre Store Admin Bodega/Taller | PASS parcial por UI: Bodega tenía A/B; Taller mostró 0 clientes/ventas/cuentas/obligaciones | Registro de cierre | No es prueba de políticas PostgreSQL ni acceso Customer por ID |
| Aislamiento Customer B contra venta A | La interfaz de B solo mostró la compra B | Observación de lista Customer | Pendiente consulta directa por ID de A o prueba RLS dedicada; no afirmar bloqueo directo comprobado |
| Corte | No ejecutado | Fecha efectiva futura 30/11/2026 | Generar solo tras cerrar la fecha de corte; no retrofechar |
| Cobro/mora integrado | No ejecutado por fecha efectiva | B vence 07/12/2026; A inicia 07/01/2027 | Mora, prelación y rechazo parcial/excedente constan solo en pruebas financieras controladas previamente reportadas |
| Pruebas PostgreSQL/pgTAP | 9 archivos, 195 aserciones planificadas; preparadas, no ejecutadas | `supabase/tests/`: ACL 3, negocio 12, auditoría 11, finanzas 48, tenant/RLS 43, Notification Center 2.0 17, notificaciones base 33, analytics 9 y perfil 19 | No se ejecutaron en este cierre; no extrapolar resultado |
| Infraestructura remota | 11/11 migraciones e informes de verificación confirmados por propietario | Confirmación del propietario; no se incluye identificador del proyecto | No nueva conexión en 017.1 |
| Responsive consolidado del producto | Validación pública anterior cubre rutas/anchos documentados en historial | Registro 016.5 de `ROADMAP.md` | Incompleta para todas las rutas autenticadas; no se repitió en 017.1 |

### Inventario de evidencia 016.5

La captura gráfica Customer es la única PNG de operación integrada versionada. Los tres JSON relacionados distinguen preview no persistido, cálculos controlados y resultados de UI. El catálogo, dashboards, ventas/detalles, cuentas, cobros, reportes, login y Super Admin requieren capturas antes de integrar el informe, si se dispone de sesiones autorizadas. Inventario y alcance: [`evidence/README.md`](evidence/README.md).

## Evidencia preliminar de rendimiento de navegación

| Ruta | Antes · DCL / Load / Finish | Después · DCL / Load / Finish | Tráfico observado |
| --- | ---: | ---: | ---: |
| Cobros | 3,31 / 3,32 / 6,14 s | 3,03 / 3,05 / 3,62 s | ~13,9 MB |
| Reportes | 6,27 / 6,28 / 10,22 s | 3,71 / 3,72 / 4,56 s | ~13,9 MB |

Mediciones individuales en Brave, escritorio, localhost, servidor Astro/Vite de desarrollo y sin throttling. Baselines y mediciones posteriores no constituyen una prueba controlada: caché y calentamiento del servidor pueden variar. No atribuir toda la diferencia a los cambios ni trasladar estos tiempos a producción. Tras el cambio, Network no registró `listNotifications` al cargar Cobros; al abrir manualmente la campana, apareció la solicitud y respondió 500 en 1,52 s.

El tráfico de 13,9 MB corresponde al perfil de desarrollo y sus módulos JavaScript Vite, incluidos React/React DOM, el barril de Radix UI, runtime de Astro Actions y módulos de la aplicación, además de CSS/fuentes. En el build SSR Node local, `apps/web/dist/client/_astro` contiene 75 artefactos por 1,49 MiB sin compresión: 0,93 MiB JS, 0,17 MiB CSS y 0,39 MiB fuentes. Es el conjunto emitido para todas las rutas, no la transferencia de una ruta concreta; no se midió compresión HTTP ni despliegue. Por eso, los 13,9 MB no representan el tráfico de producción observado.

| Centro de notificaciones 2.0 | Estado | Evidencia |
| --- | --- | --- |
| Eventos de perfil, clientes, catálogo, tienda, membresía y finanzas | Implementado; migración aplicada y sincronizada según el propietario | Triggers incrementales; mutaciones fallidas/no-op cubiertas por pgTAP aún pendiente |
| RLS y claves idempotentes | Aplicación/verificación estructural reportadas por el propietario | Preflight 12/12 y verificación 15/15; no son prueba funcional de aislamiento |
| Contador, bandeja diferida y campana | Implementado localmente | Vitest 68/68; check y build aprobados; navegador autenticado no verificado |
| Integración PostgreSQL | Pendiente | 17 aserciones preparadas en `supabase/tests/notification_center_2_test.sql`; no ejecutadas |
| Supabase remoto | Aplicada/verificada/sincronizada según el propietario | Historial 11/11 Local/Remote; no repetir operaciones remotas |
