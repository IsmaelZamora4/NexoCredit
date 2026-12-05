import { Area, Bar, BarChart, CartesianGrid, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import './FinanceCharts.css';

type Trend = { month: string; sales: number; payments: number };
type ChartValue = { name: string; value: number };
type Due = { date: string; amount: number };

export default function FinanceCharts({ currency, trend, portfolio, upcoming, composition }: {
  currency: string; trend: Trend[]; portfolio: ChartValue[]; upcoming: Due[]; composition: ChartValue[];
}) {
  const format = (value: number) => `${currency} ${value.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const colors = ['var(--chart-1)', 'var(--chart-3)', 'var(--chart-4)'];
  const coloredPortfolio = portfolio.map((entry, index) => ({ ...entry, fill: colors[index % colors.length] }));
  const hasTrend = trend.some((row) => row.sales !== 0 || row.payments !== 0);
  const hasPortfolio = portfolio.some((row) => row.value > 0);
  const hasComposition = composition.some((row) => row.value > 0);
  const chartId = currency.toLowerCase().replace(/[^a-z0-9_-]/g, '');
  const tooltipStyle = { backgroundColor: 'var(--popover)', border: '1px solid var(--border)', borderRadius: '1rem', color: 'var(--popover-foreground)', boxShadow: 'var(--shadow-float)' };

  return <div className="finance-chart-grid">
    <section className="finance-chart-card finance-chart-wide">
      <header className="finance-chart-heading"><div><p className="finance-chart-eyebrow">Tendencia · {currency}</p><h3>Ventas y cobros</h3></div><span className="finance-chart-period">Últimos seis meses</span></header>
      <p className="finance-chart-description">Capital financiado y dinero efectivamente recibido, por separado.</p>
      {hasTrend ? <div className="finance-chart-canvas" role="img" aria-label={`Evolución de ventas y cobros en ${currency}`}><ResponsiveContainer width="100%" height="100%"><LineChart data={trend} margin={{ top: 12, right: 16, left: 4, bottom: 2 }}>
        <defs><linearGradient id={`finance-sales-${chartId}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.3} /><stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0.015} /></linearGradient></defs>
        <CartesianGrid strokeDasharray="3 5" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: '.6875rem' }} />
        <YAxis axisLine={false} tickLine={false} width={78} tickFormatter={(value: number) => `${currency} ${value.toLocaleString('es-PE')}`} tick={{ fill: 'var(--muted-foreground)', fontSize: '.625rem' }} />
        <Tooltip formatter={(value) => format(Number(value))} contentStyle={tooltipStyle} labelStyle={{ color: 'var(--muted-foreground)', fontSize: '.6875rem' }} />
        <Legend iconType="circle" wrapperStyle={{ fontSize: '.6875rem', color: 'var(--muted-foreground)' }} />
        <Area type="monotone" dataKey="sales" name="Capital financiado" stroke="var(--chart-1)" strokeWidth={2.5} fill={`url(#finance-sales-${chartId})`} dot={false} activeDot={{ r: 4, strokeWidth: 0 }} />
        <Line type="monotone" dataKey="payments" name="Cobros recibidos" stroke="var(--chart-2)" strokeWidth={2.5} dot={false} activeDot={{ r: 4, strokeWidth: 0 }} />
      </LineChart></ResponsiveContainer></div> : <div className="finance-chart-empty">Aún no hay ventas ni cobros para mostrar en este período.</div>}
    </section>

    <section className="finance-chart-card">
      <header className="finance-chart-heading"><div><p className="finance-chart-eyebrow">Saldo abierto</p><h3>Cartera por estado</h3></div></header>
      <p className="finance-chart-description">Obligaciones vigentes y vencidas, según moneda.</p>
      {hasPortfolio ? <div className="finance-chart-canvas finance-chart-center" role="img" aria-label={`Distribución de cartera en ${currency}`}><ResponsiveContainer width="100%" height="100%"><PieChart>
        <Pie data={coloredPortfolio} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="82%" paddingAngle={3} stroke="none" />
        <Tooltip formatter={(value) => format(Number(value))} contentStyle={tooltipStyle} />
        <Legend iconType="circle" wrapperStyle={{ fontSize: '.625rem', color: 'var(--muted-foreground)' }} />
      </PieChart></ResponsiveContainer></div> : <div className="finance-chart-empty">No hay obligaciones pendientes.</div>}
    </section>

    <section className="finance-chart-card">
      <header className="finance-chart-heading"><div><p className="finance-chart-eyebrow">Calendario</p><h3>Próximos vencimientos</h3></div></header>
      <p className="finance-chart-description">Importes por fecha, dentro de los próximos 30 días.</p>
      {upcoming.length ? <div className="finance-chart-canvas" role="img" aria-label={`Próximos vencimientos en ${currency}`}><ResponsiveContainer width="100%" height="100%"><BarChart data={upcoming} margin={{ top: 12, right: 8, left: 4, bottom: 2 }}>
        <defs><linearGradient id={`finance-due-${chartId}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.95} /><stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0.38} /></linearGradient></defs>
        <CartesianGrid strokeDasharray="3 5" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: '.625rem' }} />
        <YAxis axisLine={false} tickLine={false} width={78} tickFormatter={(value: number) => `${currency} ${value.toLocaleString('es-PE')}`} tick={{ fill: 'var(--muted-foreground)', fontSize: '.625rem' }} />
        <Tooltip formatter={(value) => format(Number(value))} contentStyle={tooltipStyle} />
        <Bar dataKey="amount" name="Importe por vencer" fill={`url(#finance-due-${chartId})`} radius={[12, 12, 2, 2]} maxBarSize={36} />
      </BarChart></ResponsiveContainer></div> : <div className="finance-chart-empty">No hay vencimientos próximos.</div>}
    </section>

    <section className="finance-chart-card finance-chart-wide">
      <header className="finance-chart-heading"><div><p className="finance-chart-eyebrow">Importes cobrados</p><h3>Composición de pagos</h3></div></header>
      <p className="finance-chart-description">Capital, interés y mora aplicados a pagos recibidos.</p>
      {hasComposition ? <div className="finance-chart-canvas" role="img" aria-label={`Composición de pagos en ${currency}`}><ResponsiveContainer width="100%" height="100%"><BarChart data={composition} layout="vertical" margin={{ top: 12, right: 10, left: 2, bottom: 2 }}>
        <defs><linearGradient id={`finance-composition-${chartId}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.42} /><stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0.95} /></linearGradient></defs>
        <CartesianGrid strokeDasharray="3 5" stroke="var(--border)" horizontal={false} />
        <XAxis type="number" axisLine={false} tickLine={false} tickFormatter={(value: number) => `${currency} ${value.toLocaleString('es-PE')}`} tick={{ fill: 'var(--muted-foreground)', fontSize: '.625rem' }} />
        <YAxis type="category" dataKey="name" width={90} axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: '.6875rem' }} />
        <Tooltip formatter={(value) => format(Number(value))} contentStyle={tooltipStyle} />
        <Bar dataKey="value" name="Cobrado" fill={`url(#finance-composition-${chartId})`} radius={[2, 12, 12, 2]} maxBarSize={24} />
      </BarChart></ResponsiveContainer></div> : <div className="finance-chart-empty">Aún no hay pagos registrados.</div>}
    </section>
  </div>;
}
