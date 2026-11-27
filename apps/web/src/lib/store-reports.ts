import { cents, moneyText } from './money';
import type { AnalyticsCustomer, StoreAnalyticsData } from './store-analytics';
import { buildCashFlowCsv, buildCashFlowProjection } from './store-cashflow';
import { limaCalendarDate } from './date-time';

export type StoreReportType = 'sales' | 'customers' | 'accounts' | 'overdue' | 'payments' | 'statement' | 'schedule' | 'cashflow';
export interface ReportFilters { from?: string; to?: string; currency?: string; customerId?: string }
type CsvRow = (string | number)[];

function insidePeriod(value: string, filters: ReportFilters): boolean {
  const day = limaCalendarDate(value);
  return (!filters.from || day >= filters.from) && (!filters.to || day <= filters.to);
}

function customerMatches(customerId: string, filters: ReportFilters): boolean {
  return !filters.customerId || customerId === filters.customerId;
}

function safeCell(value: string | number): string {
  const raw = String(value);
  const safe = /^[\s\u0000-\u001f]*[=+@\-]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

function csv(headers: string[], rows: CsvRow[]): string {
  return `\uFEFF${[headers, ...rows].map((row) => row.map(safeCell).join(',')).join('\r\n')}\r\n`;
}

function labelCustomer(customer: AnalyticsCustomer | undefined): string {
  return customer ? `${customer.given_names} ${customer.family_names}` : 'Cliente';
}

function paymentAllocations(data: StoreAnalyticsData, paymentId: string): string {
  return data.allocations.filter((row) => row.payment_id === paymentId)
    .map((row) => `Capital ${row.principal}; interés ${row.compensatory}; mora ${row.moratory}`)
    .join(' | ');
}

export function buildStoreReportCsv(
  data: StoreAnalyticsData,
  type: StoreReportType,
  filters: ReportFilters = {},
): string {
  if (type === 'cashflow') return buildCashFlowCsv(buildCashFlowProjection(data, filters));
  const customers = new Map(data.customers.map((row) => [row.id, row]));
  const sales = new Map(data.sales.map((row) => [row.id, row]));
  const matchesCurrency = (currency: string) => !filters.currency || filters.currency === currency;
  if (type === 'customers') {
    const rows = data.customers.filter((row) => matchesCurrency(row.credit_currency) && customerMatches(row.id, filters))
      .map((row) => [labelCustomer(row), row.credit_currency, row.credit_limit, row.status === 'active' ? 'Activo' : 'Inactivo']);
    return csv(['Cliente', 'Moneda', 'Límite', 'Estado'], rows);
  }
  if (type === 'sales') {
    const rows = data.sales.filter((row) => row.status === 'active' && customerMatches(row.customer_id, filters)
      && matchesCurrency(row.currency) && insidePeriod(row.purchase_at, filters))
      .map((row) => [row.purchase_at, labelCustomer(customers.get(row.customer_id)), row.mode === 'month_end' ? 'Fin de mes' : 'Cuotas', row.currency, row.credit_principal, row.annual_effective_irr ?? 'No disponible']);
    return csv(['Fecha', 'Cliente', 'Modalidad', 'Moneda', 'Capital financiado', 'TIR efectiva anual implícita'], rows);
  }
  if (type === 'payments') {
    const rows = data.payments.filter((row) => customerMatches(row.customer_id, filters)
      && matchesCurrency(row.currency) && insidePeriod(row.paid_at, filters))
      .map((row) => [row.paid_at, labelCustomer(customers.get(row.customer_id)), row.currency, row.amount, paymentAllocations(data, row.id)]);
    return csv(['Fecha efectiva', 'Cliente', 'Moneda', 'Importe cobrado', 'Desglose aplicado'], rows);
  }
  if (type === 'statement') {
    if (!filters.customerId) throw new Error('Selecciona un cliente para generar su estado de cuenta.');
    const customer = customers.get(filters.customerId);
    if (!customer) throw new Error('El cliente no pertenece a este establecimiento.');
    const rows: CsvRow[] = [];
    for (const sale of data.sales.filter((row) => row.customer_id === customer.id && row.status === 'active'
      && insidePeriod(row.purchase_at, filters))) {
      const itemNames = data.items.filter((item) => item.sale_id === sale.id).map((item) => item.item_name_snapshot).join('; ');
      rows.push([sale.purchase_at, 'Compra', itemNames, sale.currency, sale.credit_principal, 'Registrada']);
    }
    for (const obligation of data.obligations.filter((row) => row.customer_id === customer.id && insidePeriod(row.due_date, filters))) {
      const sale = sales.get(obligation.sale_id);
      const moratory = data.moratoryByObligation.get(obligation.id)?.moratory_interest ?? '0.00';
      rows.push([obligation.due_date, `Cuota ${obligation.sequence}`, sale?.mode === 'installments' ? 'Sistema francés' : 'Fin de mes', customer.credit_currency,
        moneyText(cents(obligation.principal_balance) + cents(obligation.compensatory_balance) + cents(moratory)), obligation.status === 'paid' ? 'Pagada' : 'Pendiente']);
    }
    for (const payment of data.payments.filter((row) => row.customer_id === customer.id && matchesCurrency(row.currency)
      && insidePeriod(row.paid_at, filters))) {
      rows.push([payment.paid_at, 'Pago', paymentAllocations(data, payment.id), payment.currency, `-${payment.amount}`, 'Cobrado']);
    }
    rows.sort((left, right) => String(left[0]).localeCompare(String(right[0])));
    return csv(['Fecha', 'Movimiento', 'Detalle', 'Moneda', 'Importe', 'Estado'], rows);
  }

  const filteredObligations = data.obligations.filter((row) => customerMatches(row.customer_id, filters)
    && matchesCurrency(customers.get(row.customer_id)?.credit_currency ?? '')
    && insidePeriod(row.due_date, filters)
    && (type !== 'overdue' || (row.status === 'open' && row.due_date < data.today)));
  const rows = filteredObligations.map((row) => {
    const currency = customers.get(row.customer_id)?.credit_currency ?? '';
    const mora = row.status === 'open' ? data.moratoryByObligation.get(row.id)?.moratory_interest ?? '0.00' : '0.00';
    return [row.due_date, labelCustomer(customers.get(row.customer_id)), `Cuota ${row.sequence}`, currency,
      row.initial_principal, row.initial_compensatory, mora,
      moneyText(cents(row.principal_balance) + cents(row.compensatory_balance) + cents(mora)),
      row.status === 'paid' ? 'Pagada' : row.due_date < data.today ? 'Vencida' : 'Pendiente'];
  });
  if (type === 'schedule') return csv(['Vencimiento', 'Cliente', 'Cuota', 'Moneda', 'Capital original', 'Interés original', 'Mora al día', 'Saldo actual', 'Estado'], rows);
  return csv(['Vencimiento', 'Cliente', 'Obligación', 'Moneda', 'Capital original', 'Interés original', 'Mora al día', 'Saldo actual', 'Estado'], rows);
}
