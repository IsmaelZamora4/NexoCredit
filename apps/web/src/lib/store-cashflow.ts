import { cents, moneyText } from './money';
import { limaCalendarDate } from './date-time';
import type { StoreAnalyticsData } from './store-analytics';

export type CashFlowKind = 'real' | 'programada' | 'vencida';
export interface CashFlowEntry {
  date: string;
  kind: CashFlowKind;
  customer: string;
  sequence: number;
  currency: string;
  principal: string;
  compensatory: string;
  moratory: string;
  total: string;
  cumulative: string;
}
export interface CashFlowFilters { from?: string; to?: string; currency?: string }

export function buildCashFlowProjection(data: StoreAnalyticsData, filters: CashFlowFilters = {}): CashFlowEntry[] {
  const currencyByCustomer = new Map(data.customers.map((customer) => [customer.id, customer.credit_currency]));
  const nameByCustomer = new Map(data.customers.map((customer) => [customer.id, `${customer.given_names} ${customer.family_names}`]));
  const paymentById = new Map(data.payments.map((payment) => [payment.id, payment]));
  const entries: Omit<CashFlowEntry, 'cumulative'>[] = [];
  const accept = (date: string, currency: string) => (!filters.from || date >= filters.from)
    && (!filters.to || date <= filters.to) && (!filters.currency || filters.currency === currency);

  for (const allocation of data.allocations) {
    const payment = paymentById.get(allocation.payment_id);
    if (!payment || !accept(limaCalendarDate(payment.paid_at), payment.currency)) continue;
    const obligation = data.obligations.find((row) => row.id === allocation.obligation_id);
    if (!obligation) continue;
    const principal = cents(allocation.principal);
    const compensatory = cents(allocation.compensatory);
    const moratory = cents(allocation.moratory);
    entries.push({
      date: limaCalendarDate(payment.paid_at), kind: 'real',
      customer: nameByCustomer.get(payment.customer_id) ?? 'Cliente', sequence: obligation.sequence,
      currency: payment.currency, principal: moneyText(principal), compensatory: moneyText(compensatory),
      moratory: moneyText(moratory), total: moneyText(principal + compensatory + moratory),
    });
  }

  for (const obligation of data.obligations) {
    if (obligation.status !== 'open') continue;
    const currency = currencyByCustomer.get(obligation.customer_id);
    if (!currency || !accept(obligation.due_date, currency)) continue;
    const principal = cents(obligation.principal_balance);
    const compensatory = cents(obligation.compensatory_balance);
    const overdue = obligation.due_date < data.today;
    const moratory = overdue ? cents(data.moratoryByObligation.get(obligation.id)?.moratory_interest ?? '0.00') : 0n;
    entries.push({
      date: obligation.due_date, kind: overdue ? 'vencida' : 'programada',
      customer: nameByCustomer.get(obligation.customer_id) ?? 'Cliente', sequence: obligation.sequence,
      currency, principal: moneyText(principal), compensatory: moneyText(compensatory),
      moratory: moneyText(moratory), total: moneyText(principal + compensatory + moratory),
    });
  }

  entries.sort((left, right) => left.date.localeCompare(right.date) || left.kind.localeCompare(right.kind)
    || left.customer.localeCompare(right.customer, 'es-PE') || left.sequence - right.sequence);
  const cumulativeByCurrency = new Map<string, bigint>();
  return entries.map((entry) => {
    // Cumulative receipts include actual collections and future scheduled installments, not overdue balances.
    const previous = cumulativeByCurrency.get(entry.currency) ?? 0n;
    const cumulative = entry.kind === 'vencida' ? previous : previous + cents(entry.total);
    cumulativeByCurrency.set(entry.currency, cumulative);
    return { ...entry, cumulative: moneyText(cumulative) };
  });
}

export function buildCashFlowCsv(entries: CashFlowEntry[]): string {
  const cell = (value: string | number) => {
    const raw = String(value);
    const safe = /^[\s\u0000-\u001f]*[=+@\-]/.test(raw) ? `'${raw}` : raw;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  const rows = [
    ['Fecha', 'Tipo', 'Cliente', 'Cuota', 'Moneda', 'Capital', 'Interés compensatorio', 'Mora', 'Total', 'Acumulado real + programado'],
    ...entries.map((entry) => [entry.date, entry.kind, entry.customer, entry.sequence, entry.currency,
      entry.principal, entry.compensatory, entry.moratory, entry.total, entry.cumulative]),
  ];
  return `\uFEFF${rows.map((row) => row.map(cell).join(',')).join('\r\n')}\r\n`;
}
