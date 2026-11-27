import { useRef, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, BadgeCheck, Bell, CreditCard, Plus, Search } from 'lucide-react';
import { ThemeToggle } from './theme-toggle';
import { BrandLogo, CreditLimitProgress, CurrencyDisplay, FinancialTable, MetricCard, StatusBadge } from './fintech';
import { Alert, Avatar, EmptyState, ErrorState, LoadingState, Skeleton } from './states';
import { Checkbox, DropdownMenu, IconButton, Input, Label, RadioGroup, Select, Switch, Textarea, Tooltip } from '@/components/ui/catalog-controls';
import { Button } from '@/components/ui/button';

const sections = [
  ['brand', 'Identidad de marca'], ['typography', 'Tipografía'], ['colors', 'Paleta de color'],
  ['buttons', 'Botones'], ['forms', 'Controles de formulario'], ['statuses', 'Estados de crédito'],
  ['financial', 'Tarjetas financieras'], ['tables', 'Tablas'], ['feedback', 'Diálogos y avisos'],
  ['states', 'Estados vacíos y carga'], ['themes', 'Temas'],
] as const;

export function DesignSystemCatalog() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const sheetRef = useRef<HTMLDialogElement>(null);
  const [notice, setNotice] = useState(false);

  return <div className="catalog-shell">
    <aside className="catalog-sidebar border-r border-border" aria-label="Navegación del catálogo">
      <div className="catalog-brandline mb-8"><BrandLogo /></div>
      <p className="mb-2 px-2 text-sm text-muted-foreground">Design System</p>
      <nav className="catalog-nav flex flex-col gap-1" aria-label="Secciones">
        {sections.map(([id, label], index) => <a key={id} href={`#${id}`}><span className="mr-2 text-xs tabular-nums text-muted-foreground">{String(index + 1).padStart(2, '0')}</span>{label}</a>)}
      </nav>
      <a href="/" className="mt-auto px-2 py-3 text-sm text-muted-foreground hover:text-foreground">Volver al inicio</a>
    </aside>

    <main className="catalog-main">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-6">
        <div><p className="text-sm text-muted-foreground">NexoCredit · Sistema de diseño</p><h1 className="mt-2 font-heading text-3xl font-semibold tracking-tight">Componentes de producto</h1><p className="mt-2 max-w-2xl text-sm text-muted-foreground">Fundamentos accesibles para gestionar crédito comercial con claridad.</p></div>
        <ThemeToggle />
      </header>

      <section id="brand" className="catalog-section">
        <Heading title="Identidad de marca" description="Conectamos negocios. Impulsamos confianza." />
        <div className="catalog-panel flex flex-wrap items-center justify-between gap-8">
          <BrandLogo />
          <div className="flex flex-wrap items-center gap-3"><div className="brand-sample-light"><img src="/brand/nexocredit-horizontal-light.svg" width="164" height="40" alt="Logotipo NexoCredit para fondos claros" /></div><div className="brand-sample-dark"><img src="/brand/nexocredit-horizontal-dark.svg" width="164" height="40" alt="Logotipo NexoCredit para fondos oscuros" /></div></div>
          <div className="flex items-center gap-3 text-sm text-muted-foreground"><img src="/brand/nexocredit-mark.svg" width="40" height="40" alt="Isotipo NexoCredit" />Isotipo geométrico · favicon SVG</div>
        </div>
      </section>

      <section id="typography" className="catalog-section">
        <Heading title="Tipografía" description="Plus Jakarta Sans para títulos, Inter para interfaz y JetBrains Mono para cifras." />
        <div className="catalog-panel grid gap-6 md:grid-cols-2">
          <div><p className="text-sm text-muted-foreground">Títulos · Plus Jakarta Sans</p><p className="mt-2 font-heading text-3xl font-semibold tracking-tight">Crédito claro, negocios fuertes</p></div>
          <div><p className="text-sm text-muted-foreground">Interfaz · Inter</p><p className="mt-2 text-base leading-7">Cada operación merece información legible, consistente y fácil de revisar.</p></div>
          <div><p className="text-sm text-muted-foreground">Cifras · JetBrains Mono</p><p className="financial-number mt-2 text-xl tabular-nums">S/ 12,450.80</p></div>
          <p className="self-end text-sm text-muted-foreground">Importes con dos decimales y cifras tabulares.</p>
        </div>
      </section>

      <section id="colors" className="catalog-section">
        <Heading title="Paleta de color" description="Tokens semánticos compartidos por CSS, Tailwind y shadcn/ui." />
        <div className="catalog-panel grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <Swatch label="Fondo" token="background" /><Swatch label="Superficie" token="card" /><Swatch label="Texto" token="foreground" /><Swatch label="Borde" token="border" /><Swatch label="Primario AA" token="primary" />
          <Swatch label="Marca #059669" token="brand-primary" /><Swatch label="Éxito" token="success" /><Swatch label="Advertencia" token="warning" /><Swatch label="Error" token="destructive" /><Swatch label="Información" token="info" />
        </div>
      </section>

      <section id="buttons" className="catalog-section">
        <Heading title="Botones" description="Variantes por importancia y acciones con nombre accesible." />
        <div className="catalog-panel flex flex-wrap items-center gap-3">
          <Button className="h-10 rounded-lg px-4">Acción shadcn/ui</Button>
          <button className="catalog-button catalog-button-primary"><Plus size={16} aria-hidden="true" />Nueva operación</button>
          <button className="catalog-button catalog-button-secondary">Secundario</button>
          <button className="catalog-button catalog-button-outline">Con borde</button>
          <button className="catalog-button catalog-button-ghost">Discreto</button>
          <button className="catalog-button catalog-button-primary" disabled>Deshabilitado</button>
          <IconButton label="Buscar"><Search size={17} aria-hidden="true" /></IconButton>
          <DropdownMenu />
          <Tooltip label="Los datos son de demostración">Ayuda contextual</Tooltip>
        </div>
      </section>

      <section id="forms" className="catalog-section">
        <Heading title="Controles de formulario" description="Etiquetas, foco visible, estados nativos y ayuda asociada." />
        <div className="catalog-panel grid gap-5 md:grid-cols-2">
          <div><Label htmlFor="business-name">Nombre del negocio</Label><Input id="business-name" placeholder="Ej. Bodega San Martín" className="mt-2" /></div>
          <div><Label htmlFor="credit-type">Tipo de operación</Label><Select id="credit-type" defaultValue="comercial" className="mt-2"><option value="comercial">Crédito comercial</option><option value="cuenta">Cuenta corriente</option></Select></div>
          <div><Label htmlFor="notes">Nota</Label><Textarea id="notes" placeholder="Información adicional" className="mt-2" /></div>
          <div className="flex flex-col justify-center gap-5"><Checkbox label="Confirmo que revisé los datos" /><RadioGroup legend="Frecuencia de aviso"><label className="inline-flex items-center gap-2 text-sm"><input type="radio" name="frequency" defaultChecked className="accent-primary" />Semanal</label><label className="inline-flex items-center gap-2 text-sm"><input type="radio" name="frequency" className="accent-primary" />Mensual</label></RadioGroup><Switch label="Avisos de vencimiento" defaultChecked /></div>
        </div>
      </section>

      <section id="statuses" className="catalog-section">
        <Heading title="Estados de crédito" description="El texto y el icono acompañan al color." />
        <div className="catalog-panel flex flex-wrap items-center gap-3"><StatusBadge status="Pagado" /><StatusBadge status="Pendiente" /><StatusBadge status="Vencido" /><StatusBadge status="Activo" /><StatusBadge status="Inactivo" /><Avatar initials="MR" label="María Rojas" /></div>
      </section>

      <section id="financial" className="catalog-section">
        <Heading title="Tarjetas financieras" description="Indicadores de presentación, sin cálculos financieros ni datos conectados." />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <MetricCard label="Crédito disponible" value={<CurrencyDisplay amount={8450} />} detail="Cuenta de demostración" />
          <MetricCard label="Próximo vencimiento" value={<span className="text-xl">28 nov 2026</span>} detail="Obligación de demostración" />
          <section className="catalog-panel"><p className="text-sm text-muted-foreground">Límite de crédito</p><div className="mt-4"><CreditLimitProgress used={3550} limit={12000} /></div></section>
        </div>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <div className="catalog-panel flex items-center gap-3"><ArrowUpRight className="text-success" size={19} aria-hidden="true" /><div><p className="text-sm text-muted-foreground">Pago registrado</p><p className="financial-number mt-1"><CurrencyDisplay amount={1200} /></p></div><BadgeCheck className="ml-auto text-success" size={18} aria-label="Confirmado" /></div>
          <div className="catalog-panel flex items-center gap-3"><ArrowDownRight className="text-muted-foreground" size={19} aria-hidden="true" /><div><p className="text-sm text-muted-foreground">Saldo de demostración</p><p className="financial-number mt-1"><CurrencyDisplay amount={3550} /></p></div><CreditCard className="ml-auto text-muted-foreground" size={18} aria-hidden="true" /></div>
        </div>
      </section>

      <section id="tables" className="catalog-section">
        <Heading title="Tablas" description="Importes alineados a la derecha, filas diferenciadas por espacio y borde." />
        <div className="catalog-panel"><FinancialTable caption="Movimientos de crédito de demostración">
          <thead><tr><th scope="col">Movimiento</th><th scope="col">Fecha</th><th scope="col">Estado</th><th className="numeric" scope="col">Importe</th></tr></thead>
          <tbody><tr><td>Compra de mercadería</td><td>18 nov 2026</td><td><StatusBadge status="Pendiente" /></td><td className="numeric financial-number"><CurrencyDisplay amount={850} /></td></tr><tr><td>Abono a cuenta</td><td>20 nov 2026</td><td><StatusBadge status="Pagado" /></td><td className="numeric financial-number"><CurrencyDisplay amount={400} /></td></tr><tr><td>Compra de insumos</td><td>22 nov 2026</td><td><StatusBadge status="Vencido" /></td><td className="numeric financial-number"><CurrencyDisplay amount={1250.5} /></td></tr></tbody>
        </FinancialTable></div>
      </section>

      <section id="feedback" className="catalog-section">
        <Heading title="Diálogos y avisos" description="Confirmación, panel móvil y mensajes anunciados." />
        <div className="catalog-panel space-y-4">
          <div className="flex flex-wrap gap-3"><button className="catalog-button catalog-button-primary" onClick={() => dialogRef.current?.showModal()}>Abrir diálogo</button><button className="catalog-button catalog-button-outline" onClick={() => sheetRef.current?.showModal()}>Abrir panel</button><button className="catalog-button catalog-button-secondary" onClick={() => { setNotice(true); window.setTimeout(() => setNotice(false), 3200); }}><Bell size={16} aria-hidden="true" />Probar aviso</button></div>
          <dialog ref={dialogRef} className="catalog-modal"><h3 className="font-heading text-lg font-semibold">Confirmar acción</h3><p className="mt-2 text-sm text-muted-foreground">Este diálogo de demostración no registra ninguna operación.</p><form method="dialog" className="mt-6 flex justify-end gap-2"><button className="catalog-button catalog-button-outline">Cerrar</button><button className="catalog-button catalog-button-primary">Entendido</button></form></dialog>
          <dialog ref={sheetRef} className="catalog-modal catalog-sheet"><div className="flex items-center justify-between"><h3 className="font-heading text-lg font-semibold">Panel de información</h3><form method="dialog"><button className="catalog-button catalog-button-ghost">Cerrar</button></form></div><p className="mt-3 text-sm text-muted-foreground">Panel adaptable basado en diálogo nativo accesible.</p></dialog>
          {notice && <div className="toast-demo" role="status" aria-live="polite">Preferencia guardada para esta demostración.</div>}
          <div className="grid gap-3 md:grid-cols-2"><Alert variant="success" title="Pago confirmado">El movimiento de demostración se registró correctamente.</Alert><Alert variant="warning" title="Revisión requerida">Verifica la fecha de vencimiento antes de continuar.</Alert></div>
        </div>
      </section>

      <section id="states" className="catalog-section">
        <Heading title="Estados vacíos y carga" description="Mensajes accionables; nunca confundir ausencia de datos con error." />
        <div className="grid gap-3 md:grid-cols-2"><div className="catalog-panel"><EmptyState title="Aún no hay movimientos" description="Cuando se registre una operación, aparecerá en esta lista." action={<button className="catalog-button catalog-button-outline">Ver ejemplo</button>} /></div><div className="catalog-panel space-y-4"><LoadingState /><ErrorState title="No se pudo cargar la información" description="Intenta nuevamente en unos minutos." /><div className="space-y-2" aria-label="Carga de ejemplo"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-4 w-full" /><Skeleton className="h-9 w-28" /></div></div></div>
      </section>

      <section id="themes" className="catalog-section">
        <Heading title="Temas" description="Claro, oscuro y preferencia del sistema. La selección persiste en este navegador." />
        <div className="catalog-panel flex flex-wrap items-center justify-between gap-6"><div><p className="font-medium">Preferencia de apariencia</p><p className="mt-1 text-sm text-muted-foreground">Prueba cada opción; recarga la página para comprobar persistencia.</p></div><ThemeToggle /><MetricCard label="Vista previa" value={<CurrencyDisplay amount={2480.75} />} detail="Cifras tabulares · PEN" /></div>
      </section>

      <footer className="mt-16 border-t border-border pt-6 text-sm text-muted-foreground">NexoCredit · Catálogo interno de desarrollo</footer>
    </main>
  </div>;
}

function Heading({ title, description }: { title: string; description: string }) {
  return <div className="mb-4"><h2>{title}</h2><p className="mt-1 text-sm text-muted-foreground">{description}</p></div>;
}

function Swatch({ label, token }: { label: string; token: string }) {
  return <div className="overflow-hidden rounded-md border border-border"><div className="h-14" style={{ backgroundColor: `var(--${token})` }} /><p className="px-2 py-2 text-xs">{label}</p></div>;
}
