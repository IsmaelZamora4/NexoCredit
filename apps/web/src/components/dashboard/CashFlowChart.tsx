import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { cents } from '@/lib/money';
import type { CashFlowEntry } from '@/lib/store-cashflow';
import './FinanceCharts.css';

export default function CashFlowChart({ entries, currency }: { entries: CashFlowEntry[]; currency: string }) {
  const grouped = new Map<string, { period: string; real: bigint; projected: bigint; overdue: bigint }>();
  for (const entry of entries) {
    const period = entry.date.slice(0, 7);
    const row = grouped.get(period) ?? { period, real: 0n, projected: 0n, overdue: 0n };
    if (entry.kind === 'real') row.real += cents(entry.total);
    if (entry.kind === 'programada') row.projected += cents(entry.total);
    if (entry.kind === 'vencida') row.overdue += cents(entry.total);
    grouped.set(period, row);
  }
  const chart = [...grouped.values()].map((row) => ({
    period: row.period, real: Number(row.real) / 100, projected: Number(row.projected) / 100, overdue: Number(row.overdue) / 100,
  }));
  const chartId = currency.toLowerCase().replace(/[^a-z0-9_-]/g, '');
  const format = (value: number) => `${currency} ${value.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const style = { backgroundColor: 'var(--popover)', border: '1px solid var(--border)', borderRadius: '1rem', color: 'var(--popover-foreground)', boxShadow: 'var(--shadow-float)' };
  return <section className="finance-chart-card" aria-labelledby="cashflow-chart-title">
    <header className="finance-chart-heading"><div><p className="finance-chart-eyebrow">Cobranzas · {currency}</p><h3 id="cashflow-chart-title">Real, programado y vencido</h3></div></header>
    <p className="finance-chart-description">Montos por mes. Las barras son cobranzas registradas, cuotas abiertas y saldos vencidos.</p>
    {chart.length ? <div className="finance-chart-canvas" role="img" aria-label={`Cobranzas reales, programadas y vencidas en ${currency}`}><ResponsiveContainer width="100%" height="100%"><BarChart data={chart} margin={{ top: 12, right: 8, left: 4, bottom: 2 }}>
      <defs>
        <linearGradient id={`cashflow-real-${chartId}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--chart-2)" stopOpacity={0.9} /><stop offset="100%" stopColor="var(--chart-2)" stopOpacity={0.5} /></linearGradient>
        <linearGradient id={`cashflow-projected-${chartId}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.95} /><stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0.4} /></linearGradient>
        <linearGradient id={`cashflow-overdue-${chartId}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--chart-4)" stopOpacity={0.9} /><stop offset="100%" stopColor="var(--chart-4)" stopOpacity={0.48} /></linearGradient>
      </defs>
      <CartesianGrid strokeDasharray="3 5" stroke="var(--border)" vertical={false} />
      <XAxis dataKey="period" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: '.625rem' }} />
      <YAxis axisLine={false} tickLine={false} width={80} tickFormatter={(value: number) => `${currency} ${value.toLocaleString('es-PE')}`} tick={{ fill: 'var(--muted-foreground)', fontSize: '.625rem' }} />
      <Tooltip formatter={(value) => format(Number(value))} contentStyle={style} />
      <Legend iconType="circle" wrapperStyle={{ fontSize: '.625rem', color: 'var(--muted-foreground)' }} />
      <Bar dataKey="real" name="Real recibido" stackId="cobro" fill={`url(#cashflow-real-${chartId})`} radius={[12, 12, 0, 0]} maxBarSize={42} />
      <Bar dataKey="projected" name="Programado" stackId="cobro" fill={`url(#cashflow-projected-${chartId})`} radius={[12, 12, 0, 0]} maxBarSize={42} />
      <Bar dataKey="overdue" name="Vencido" stackId="cobro" fill={`url(#cashflow-overdue-${chartId})`} radius={[12, 12, 0, 0]} maxBarSize={42} />
    </BarChart></ResponsiveContainer></div> : <div className="finance-chart-empty">No hay cobros ni obligaciones para este filtro.</div>}
  </section>;
}
