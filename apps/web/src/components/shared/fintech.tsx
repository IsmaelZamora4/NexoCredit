import type { ReactNode } from 'react';
import { Check, CircleAlert, CircleCheck, Clock3, XCircle } from 'lucide-react';

export function CurrencyDisplay({ amount, currency = 'PEN', className = '' }: { amount: number; currency?: string; className?: string }) {
  const formatted = new Intl.NumberFormat('es-PE', {
    style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2,
  }).format(amount);
  return <span className={`financial-number tabular-nums ${className}`}>{formatted}</span>;
}

export function MetricCard({ label, value, detail }: { label: string; value: ReactNode; detail?: string }) {
  return <section className="catalog-panel min-w-0" aria-label={label}>
    <p className="text-sm text-muted-foreground">{label}</p>
    <p className="mt-2 break-words text-2xl font-semibold tracking-tight">{value}</p>
    {detail && <p className="mt-1 text-sm text-muted-foreground">{detail}</p>}
  </section>;
}

const statusMeta = {
  Pagado: { className: 'status-success', Icon: CircleCheck },
  Pendiente: { className: 'status-warning', Icon: Clock3 },
  Vencido: { className: 'status-danger', Icon: CircleAlert },
  Activo: { className: 'status-info', Icon: Check },
  Inactivo: { className: 'status-neutral', Icon: XCircle },
} as const;

export type CreditStatus = keyof typeof statusMeta;

export function StatusBadge({ status }: { status: CreditStatus }) {
  const { className, Icon } = statusMeta[status];
  return <span className={`status-badge ${className}`}>
    <Icon size={14} aria-hidden="true" />{status}
  </span>;
}

export function PageHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return <header className="flex flex-wrap items-start justify-between gap-4">
    <div><h1 className="font-heading text-2xl font-semibold tracking-tight">{title}</h1>{description && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>}</div>
    {action}
  </header>;
}

export function SectionHeader({ title, description }: { title: string; description?: string }) {
  return <div className="mb-4"><h2>{title}</h2>{description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}</div>;
}

export function CreditLimitProgress({ used, limit }: { used: number; limit: number }) {
  const safeLimit = Math.max(0, limit);
  const percentage = safeLimit === 0 ? 0 : Math.min(100, Math.max(0, (used / safeLimit) * 100));
  return <div>
    <div className="mb-2 flex justify-between gap-4 text-sm"><span>Crédito utilizado</span><span className="financial-number">{percentage.toFixed(0)}%</span></div>
    <progress className="credit-progress" value={Math.min(Math.max(used, 0), safeLimit)} max={safeLimit || 1} aria-label="Crédito utilizado" />
    <div className="mt-2 flex justify-between gap-4 text-sm text-muted-foreground"><CurrencyDisplay amount={used} /><span>de <CurrencyDisplay amount={limit} /></span></div>
  </div>;
}

export function FinancialTable({ children, caption }: { children: ReactNode; caption: string }) {
  return <div className="catalog-table-wrap"><table className="catalog-table"><caption className="sr-only">{caption}</caption>{children}</table></div>;
}

export function BrandLogo({ variant = 'inline', href = '/' }: { variant?: 'inline' | 'light' | 'dark'; href?: string }) {
  const source = variant === 'light' ? '/brand/nexocredit-horizontal-light.svg' : variant === 'dark' ? '/brand/nexocredit-horizontal-dark.svg' : null;
  return <a href={href} className="inline-flex items-center gap-2 font-heading font-semibold tracking-tight" aria-label="NexoCredit, inicio">
    {source ? <img src={source} width="164" height="40" alt="NexoCredit" /> : <>
      <img src="/brand/nexocredit-mark.svg" width="32" height="32" alt="" />
      <span>Nexo<span className="font-normal">Credit</span></span>
    </>}
  </a>;
}
