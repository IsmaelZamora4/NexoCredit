# Design System

## Identidad

- Marca: NexoCredit.
- Eslogan: “Conectamos negocios. Impulsamos confianza.”
- Isotipo: N geométrica de trazos conectados, con nodos de inicio y cierre.
- Dirección: ledger acromático; superficies planas, contraste alto y esmeralda reservada para marca, acciones y estados.
- Archivos originales: `apps/web/public/brand/nexocredit-mark.svg`, `nexocredit-horizontal-light.svg`, `nexocredit-horizontal-dark.svg` y `favicon.svg`.
- Tipografías locales: Plus Jakarta Sans Variable para títulos, Inter Variable para interfaz y JetBrains Mono para cifras alineadas. Paquetes Fontsource con licencia OFL-1.1; sin solicitudes externas.
- Instrument Serif Italic local para frases editoriales de marketing; paquete Fontsource, licencia OFL-1.1. No se solicita desde Google Fonts.

## Tokens

Centralizados en `apps/web/src/styles/globals.css`, integrados mediante `@theme inline` de Tailwind CSS 4 y variables compatibles con shadcn/ui.

| Token | Claro | Oscuro |
| --- | --- | --- |
| Fondo | `#F8FAFC` | `#0B1210` |
| Superficie | `#FFFFFF` | `#111C18` |
| Texto | `#0F172A` | `#F1F5F9` |
| Borde | `#E2E8F0` | `#24352E` |
| Primario accesible | `#047857` | `#34D399` |
| Texto sobre primario | `#FFFFFF` | `#052E26` |

Colores de marca: `#059669`, `#10B981`, `#34D399`, `#052E26`. El primario de controles usa una variante con contraste AA para texto normal: el `#059669` original no alcanza 4.5:1 sobre blanco. Estados semánticos: éxito, advertencia, destructivo e información; cada estado se comunica también mediante texto o icono. El token de advertencia claro se fijó en `#92400E` para superar 4.5:1 en su fondo tenue. Variables adicionales cubren superficies shadcn, sidebar, cinco colores de gráfico, espaciado de 4–64 px, radios 4–16 px, sombra flotante, movimiento y fuentes.

Temas CSS usan `data-theme="light|dark"`. La elección “Sistema” se resuelve con `prefers-color-scheme`; un script mínimo en el `<head>` aplica tema antes del primer render visual. La preferencia `light|dark|system` persiste bajo la clave `nexocredit-theme`. Una media-query actualiza el tema si cambia la preferencia del sistema. `prefers-reduced-motion` reduce animaciones y transiciones.

## Componentes implementados

Ruta de catálogo solo durante desarrollo: `/design-system`. Tiene navegación por secciones y variantes para tema. Su endpoint SSR devuelve `404` fuera de desarrollo.

- Acciones: Button shadcn/ui, IconButton, DropdownMenu nativo con `<details>`.
- Formularios: Input, Label, Textarea, Select, Checkbox, RadioGroup y Switch; controles nativos y etiquetas asociadas.
- Presentación: Card, Badge, Avatar, Separator, Skeleton, Table, Tooltip.
- Feedback: Alert, Dialog y Sheet con `<dialog>` nativo, Toast con región viva, EmptyState, LoadingState y ErrorState.
- Fintech: CurrencyDisplay, MetricCard, StatusBadge, PageHeader, SectionHeader, CreditLimitProgress, FinancialTable, ThemeToggle y BrandLogo.

`CurrencyDisplay` usa `Intl.NumberFormat('es-PE')`, PEN predeterminado y dos decimales. `StatusBadge` ofrece Pagado, Pendiente, Vencido, Activo e Inactivo. `CreditLimitProgress` solo representa valores que recibe; no calcula reglas o disponibilidad de crédito. Datos del catálogo son ficticios y están marcados como demostración.

## Dependencias nuevas

| Paquete | Versión | Motivo |
| --- | --- | --- |
| `@fontsource-variable/plus-jakarta-sans` | 5.3.0 | Fuente local para títulos |
| `@fontsource-variable/inter` | 5.3.0 | Fuente local para texto e interfaz |
| `@fontsource/jetbrains-mono` | 5.3.0 | Fuente local para cifras tabulares |
| `@fontsource/instrument-serif` | 5.3.0 | Serif cursiva local para destacados editoriales de la landing |

React, Lucide, Radix UI, Tailwind y shadcn existentes cubren las demás necesidades. Auditoría npm actual: 4 vulnerabilidades moderadas en la cadena de desarrollo shadcn/ts-morph/minimatch, conocidas desde Astro Setup; no se ejecutó `npm audit fix --force`. La auditoría de dependencias de producción quedó sin incidencias en la revisión anterior.

## Dirección artística — Landing Page (Prompt 004)

Referencia: imagen compartida por el usuario, solo como inspiración artística. Crear una identidad propia de NexoCredit; no reproducir FluxPay, su marca, textos ni interfaz.

- Fondo verde bosque oscuro con luces ambientales verdes y lima; orbes luminosos difuminados y cuadrícula decorativa de baja opacidad.
- Hero centrado, tipografía premium y combinación de sans-serif con serif cursiva.
- Vista previa original del dashboard de NexoCredit dentro del hero.
- Acento comercial `Electric Lime #CAFA62`, reservado para la landing. El sistema de gestión conserva esmeralda como color principal.
- Orbes con animaciones verticales lentas de 24–32 s, bucle infinito, suave y alternado. Implementar con CSS optimizado y sin bloquear contenido ni interacción. Este rango de Prompt 004 reemplaza el rango preliminar de la adenda anterior.
- Respetar `prefers-reduced-motion`: eliminar o reducir desplazamientos continuos y transiciones no esenciales.
- Verificar contraste y legibilidad; lima como acento, no como texto pequeño sobre el fondo oscuro.

Prompt 004 autoriza implementar esta dirección en la landing; no altera el color principal esmeralda del sistema de gestión.

## Landing Page — Prompt 004

La portada reemplaza la verificación temporal de `/`. Se organiza en componentes Astro estáticos y una isla React para anuncio, menú móvil y pausa de luces. El catálogo `/design-system` se conserva solo durante desarrollo.

- Hero forest oscuro, cuadrícula enmascarada, cuadrados tenues, acento Electric Lime y preview construido en HTML/SVG con datos ficticios PEN, marcado como demostración.
- Features bento, pasos, capacidades financieras previstas, arquitectura de seguridad prevista, FAQ nativo con `<details>`, CTA final y footer con atribución a Ismael Zamora, enlace a LinkedIn y perfil de GitHub.
- Dos luces laterales y una superior usan `transform`, `filter` estático y keyframes alternados de 24, 27 y 31 segundos. Control de pausa disponible; `prefers-reduced-motion` elimina el movimiento. En móvil se reducen intensidad y tamaño.
- CTA de acceso navega a las pantallas de login y solicitud comercial de la fase 05. Las pantallas no autentican usuarios ni envían solicitudes; no hay conexión de Supabase ni cálculos.
- Hero y cierre mantienen fondo oscuro; secciones de contenido usan los temas del sistema.
- SEO incluye título, descripción, Open Graph, Twitter Card, favicon existente e idioma `es-PE`.

### Transiciones visuales — Prompt 004.1

- El Hero se desvanece gradualmente hacia `var(--background)` y las luces ambientales comparten una máscara de salida.
- FAQ se fusiona con el CTA verde bosque usando `var(--background)` y `var(--landing-forest-deep)`.
- Las demás secciones de contenido comparten el fondo semántico del tema; CTA y footer comparten el verde bosque.
- Zona de transición: `clamp(100px, 10vw, 160px)` en escritorio y `clamp(60px, 18vw, 100px)` en móvil.

## Verificación y alcance

- Verificaciones de Design System anteriores: `npm run check` sin errores, warnings ni hints; 7 pruebas Vitest; build SSR exitoso. Comprobaciones anteriores corresponden a la fase 03.
- Verificación de Prompt 004: `npm run check` aprobó 23 archivos, 0 errores, 0 warnings y 0 hints; `npm test` aprobó 7 pruebas en 2 archivos; `npm run build` generó SSR Node correctamente.
- Navegador real: menú móvil, diálogo de acceso, FAQ y pausa/reanudación de luces operativos; Escape cierra menú y diálogo, y devuelve el foco al botón del menú. Claro, oscuro y sistema comprobados; preferencia Sistema restaurada. Anchors internos resuelven; 0 enlaces internos rotos. Sin errores ni warnings de consola.
- Responsive: 390, 768, 1024, 1440 y 1920 px; sin scroll horizontal. Hero y preview visibles en el primer viewport de escritorio. Capturas del hero, página completa y móvil presentadas en la conversación.
- Reduced motion está implementado mediante `prefers-reduced-motion` en CSS; no se emuló el ajuste del sistema operativo durante la revisión del navegador.
- El preview es una representación de producto, no dashboard operativo. Esta fase no implementa login, Supabase, migraciones ni reglas financieras.

La landing y el refinamiento visual Prompt 004.1 fueron aprobados por el usuario. El objetivo WCAG 2.2 AA requiere auditoría completa de componentes y tecnologías de asistencia.

## Authentication UI — Prompt 005

- Las rutas `/login`, `/forgot-password`, `/reset-password`, `/activate-account`, `/request-access` y `/unauthorized` comparten `AuthLayout.astro`, primitivos de formulario, logo y selector de tema existentes.
- En escritorio, la pantalla usa panel dividido: formulario sobre tokens de tema a la izquierda; panel editorial verde bosque a la derecha, con serif cursiva lima, cuadrícula, orbes ambientales y una representación financiera ficticia rotulada como demostración. En anchos de 820 px o menos, el panel decorativo se oculta y se prioriza el formulario.
- El selector existente ofrece claro, oscuro y sistema. El selector de pausa reutiliza `ambient.css`; animaciones CSS duran 24–31 s y respetan pausa y `prefers-reduced-motion`.
- Mensajes, metadatos por página, foco, etiquetas y errores asociados a campos forman parte de la UI. Las validaciones locales usan Zod.
- Las pantallas no autentican ni autorizan usuarios, no crean cuentas, no verifican invitaciones, no envían correos ni guardan solicitudes. Datos de acceso y formularios permanecen en el navegador durante su edición y se limpian tras una validación local aceptada; no se persisten.
- La landing enlaza login a `/login` y las solicitudes comerciales a `/request-access`; “Explorar plataforma” conserva su destino de demostración.

Fase 05 ofrece interfaces demostrativas únicamente. No hay sesión ni permisos de roles; una futura integración deberá verificar identidad y autorización en servidor.
