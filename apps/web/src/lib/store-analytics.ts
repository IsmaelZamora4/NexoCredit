import type { SupabaseClient } from '@supabase/supabase-js';
import { canAccessStore, type AuthorizationContext } from './auth/permissions';
import { cents, moneyText } from './money';
import { limaCalendarDate } from './date-time';
import { financialApi, rateFromTerms } from './financial-api';

const PAGE_SIZE = 500;
const MAX_ROWS = 10_000;

type QueryPage<T> = { data: T[] | null; error: { message: string } | null };

async function readAll<T>(load: (from: number, to: number) => Promise<QueryPage<T>>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; from < MAX_ROWS; from += PAGE_SIZE) {
    const result = await load(from, from + PAGE_SIZE - 1);
    if (result.error) throw new Error('No se pudo cargar la información del establecimiento.');
    const batch = result.data ?? [];
    rows.push(...batch);
    if (batch.length < PAGE_SIZE) return rows;
  }
  throw new Error('El conjunto supera el límite de análisis. Aplica un filtro de fechas.');
}

export interface AnalyticsCustomer {
  id: string; given_names: string; family_names: string; credit_currency: string; credit_limit: string;
  status: 'active' | 'inactive'; moratory_rate_type: 'nominal' | 'effective'; moratory_rate: string;
  moratory_rate_period: string | null; moratory_capitalization_frequency: string | null;
}
export interface AnalyticsSale {
  id: string; customer_id: string; purchase_at: string; currency: string; credit_principal: string;
  mode: 'month_end' | 'installments'; status: 'active' | 'void'; annual_effective_irr?: string | null;
}
export interface AnalyticsObligation {
  id: string; sale_id: string; customer_id: string; sequence: number; due_date: string;
  principal_balance: string; compensatory_balance: string; initial_principal: string;
  initial_compensatory: string; status: 'open' | 'paid';
}
export interface AnalyticsPayment {
  id: string; customer_id: string; paid_at: string; currency: string; amount: string;
}
export interface AnalyticsItem {
  sale_id: string; item_name_snapshot: string; unit_of_measure_snapshot: string;
  quantity: string; credit_line_total: string;
}
export interface AnalyticsAllocation {
  payment_id: string; obligation_id: string; moratory: string; compensatory: string;
  principal: string; days_late: number;
}
export interface MonthlyTrend {
  month: string;
  sales: number;
  payments: number;
}
export interface CurrencyAnalytics {
  currency: string;
  salesCount: number;
  salesCapitalCents: bigint;
  recoveredCapitalCents: bigint;
  portfolioPrincipalCents: bigint;
  portfolioCompensatoryCents: bigint;
  overdueCents: bigint;
  moratoryCents: bigint;
  compensatoryCollectedCents: bigint;
  moratoryCollectedCents: bigint;
  paymentsCents: bigint;
  activeCustomers: number;
  openObligations: number;
  overdueObligations: number;
  paidObligations: number;
  dueSoonObligations: number;
  trend: MonthlyTrend[];
}

export interface StoreAnalyticsData {
  storeId: string;
  today: string;
  customers: AnalyticsCustomer[];
  sales: AnalyticsSale[];
  items: AnalyticsItem[];
  obligations: AnalyticsObligation[];
  payments: AnalyticsPayment[];
  allocations: AnalyticsAllocation[];
  moratoryByObligation: Map<string, { days_late: number; moratory_interest: string }>;
  currencies: CurrencyAnalytics[];
}

function monthKey(value: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit' }).formatToParts(new Date(value));
  const year = parts.find((part) => part.type === 'year')?.value ?? '0000';
  const month = parts.find((part) => part.type === 'month')?.value ?? '00';
  return `${year}-${month}`;
}

function chartAmount(value: bigint): number {
  // Charts are visual summaries; persisted and reconciled money stays in exact bigint cents.
  return Number(value) / 100;
}

export async function loadStoreAnalytics(
  supabase: SupabaseClient,
  authorization: AuthorizationContext,
  storeId: string,
  includeMoratory = true,
): Promise<StoreAnalyticsData> {
  if (!canAccessStore(authorization) || authorization.selectedStoreId !== storeId) {
    throw new Error('No tienes permiso en este establecimiento.');
  }

  const [customers, sales, obligations, payments] = await Promise.all([
    readAll<AnalyticsCustomer>(async (from, to) => {
      const { data, error } = await supabase.from('customers')
        .select('id,given_names,family_names,credit_currency,credit_limit,status,moratory_rate_type,moratory_rate,moratory_rate_period,moratory_capitalization_frequency')
        .eq('store_id', storeId).order('id').range(from, to);
      return { data: data as unknown as AnalyticsCustomer[] | null, error };
    }),
    readAll<AnalyticsSale>(async (from, to) => {
      const { data, error } = await supabase.from('credit_sales')
        .select('id,customer_id,purchase_at,currency,credit_principal,mode,status')
        .eq('store_id', storeId).order('purchase_at').range(from, to);
      return { data: data as unknown as AnalyticsSale[] | null, error };
    }),
    readAll<AnalyticsObligation>(async (from, to) => {
      const { data, error } = await supabase.from('credit_obligations')
        .select('id,sale_id,customer_id,sequence,due_date,principal_balance,compensatory_balance,initial_principal,initial_compensatory,status')
        .eq('store_id', storeId).order('due_date').range(from, to);
      return { data: data as unknown as AnalyticsObligation[] | null, error };
    }),
    readAll<AnalyticsPayment>(async (from, to) => {
      const { data, error } = await supabase.from('credit_payments')
        .select('id,customer_id,paid_at,currency,amount').eq('store_id', storeId)
        .order('paid_at').range(from, to);
      return { data: data as unknown as AnalyticsPayment[] | null, error };
    }),
  ]);
  const [items, allocations] = await Promise.all([
    readAll<AnalyticsItem>(async (from, to) => {
      const { data, error } = await supabase.from('credit_sale_items')
        .select('sale_id,item_name_snapshot,unit_of_measure_snapshot,quantity,credit_line_total')
        .eq('store_id', storeId).order('sale_id').range(from, to);
      return { data: data as unknown as AnalyticsItem[] | null, error };
    }),
    payments.length ? readAll<AnalyticsAllocation>(async (from, to) => {
      const { data, error } = await supabase.from('credit_payment_allocations')
        .select('payment_id,obligation_id,moratory,compensatory,principal,days_late')
        .eq('store_id', storeId).range(from, to);
      return { data: data as unknown as AnalyticsAllocation[] | null, error };
    }) : Promise.resolve([]),
  ]);

  const irrBySale = new Map<string, string>();
  const obligationsBySale = new Map<string, AnalyticsObligation[]>();
  for (const row of obligations) {
    const saleRows = obligationsBySale.get(row.sale_id);
    if (saleRows) saleRows.push(row);
    else obligationsBySale.set(row.sale_id, [row]);
  }
  const irrSales = sales.filter((sale) => sale.status === 'active').map((sale) => ({
    sale_id: sale.id,
    purchase_date: limaCalendarDate(sale.purchase_at),
    principal: sale.credit_principal,
    receipts: (obligationsBySale.get(sale.id) ?? []).map((row) => ({
      due_date: row.due_date,
      amount: moneyText(cents(row.initial_principal) + cents(row.initial_compensatory)),
    })),
  })).filter((sale) => sale.receipts.length > 0);
  for (let offset = 0; offset < irrSales.length; offset += 1000) {
    const result = await financialApi<{ sales: { sale_id: string; annual_effective_irr: string }[] }>('/analytics/irr', {
      sales: irrSales.slice(offset, offset + 1000),
    });
    for (const row of result.sales) irrBySale.set(row.sale_id, row.annual_effective_irr);
  }
  const salesWithIrr = sales.map((sale) => ({ ...sale, annual_effective_irr: irrBySale.get(sale.id) ?? null }));

  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date());
  const overdue = obligations.filter((row) => row.status === 'open' && row.due_date < today);
  const moratoryByObligation = new Map<string, { days_late: number; moratory_interest: string }>();
  if (includeMoratory) await Promise.all(customers.map(async (customer) => {
    const customerOverdue = overdue.filter((row) => row.customer_id === customer.id);
    if (!customerOverdue.length) return;
    const rate = rateFromTerms(customer.moratory_rate_type, customer.moratory_rate,
      customer.moratory_rate_period, customer.moratory_capitalization_frequency);
    const result = await financialApi<{ obligations: { obligation_id: string; days_late: number; moratory_interest: string }[] }>(
      '/obligations/moratory/batch', {
        paid_at: today, rate,
        obligations: customerOverdue.map((row) => ({
          obligation_id: row.id,
          overdue_total: moneyText(cents(row.principal_balance) + cents(row.compensatory_balance)),
          due_date: row.due_date,
        })),
      },
    );
    for (const row of result.obligations) moratoryByObligation.set(row.obligation_id, row);
  }));

  const currencies = [...new Set(customers.map((customer) => customer.credit_currency))].sort();
  const now = new Date(`${today}T00:00:00Z`);
  const recentMonths = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(now);
    date.setUTCMonth(date.getUTCMonth() - (5 - index));
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
  });
  const grouped = currencies.map((currency): CurrencyAnalytics => {
    const currencyCustomers = customers.filter((customer) => customer.credit_currency === currency);
    const ids = new Set(currencyCustomers.map((customer) => customer.id));
    const currencySales = salesWithIrr.filter((sale) => sale.currency === currency && sale.status === 'active');
    const currencyObligations = obligations.filter((row) => ids.has(row.customer_id));
    const open = currencyObligations.filter((row) => row.status === 'open');
    const late = open.filter((row) => row.due_date < today);
    const paymentsForCurrency = payments.filter((payment) => payment.currency === currency);
    const paymentIdsForCurrency = new Set(paymentsForCurrency.map((payment) => payment.id));
    const currencyAllocations = allocations.filter((row) => paymentIdsForCurrency.has(row.payment_id));
    const trend = recentMonths.map((month) => {
      const salesCents = currencySales.filter((row) => monthKey(row.purchase_at) === month)
        .reduce((sum, row) => sum + cents(row.credit_principal), 0n);
      const paymentsCents = paymentsForCurrency.filter((row) => monthKey(row.paid_at) === month)
        .reduce((sum, row) => sum + cents(row.amount), 0n);
      return { month, sales: chartAmount(salesCents), payments: chartAmount(paymentsCents) };
    });
    const dueSoon = open.filter((row) => row.due_date >= today && row.due_date <= new Date(now.getTime() + 30 * 86_400_000).toISOString().slice(0, 10));
    return {
      currency,
      salesCount: currencySales.length,
      salesCapitalCents: currencySales.reduce((sum, row) => sum + cents(row.credit_principal), 0n),
      recoveredCapitalCents: currencyAllocations.reduce((sum, row) => sum + cents(row.principal), 0n),
      portfolioPrincipalCents: open.reduce((sum, row) => sum + cents(row.principal_balance), 0n),
      portfolioCompensatoryCents: open.reduce((sum, row) => sum + cents(row.compensatory_balance), 0n),
      overdueCents: late.reduce((sum, row) => sum + cents(row.principal_balance) + cents(row.compensatory_balance)
        + cents(moratoryByObligation.get(row.id)?.moratory_interest ?? '0.00'), 0n),
      moratoryCents: late.reduce((sum, row) => sum + cents(moratoryByObligation.get(row.id)?.moratory_interest ?? '0.00'), 0n),
      compensatoryCollectedCents: currencyAllocations.reduce((sum, row) => sum + cents(row.compensatory), 0n),
      moratoryCollectedCents: currencyAllocations.reduce((sum, row) => sum + cents(row.moratory), 0n),
      paymentsCents: paymentsForCurrency.reduce((sum, row) => sum + cents(row.amount), 0n),
      activeCustomers: currencyCustomers.filter((customer) => customer.status === 'active').length,
      openObligations: open.length,
      overdueObligations: late.length,
      paidObligations: currencyObligations.filter((row) => row.status === 'paid').length,
      dueSoonObligations: dueSoon.length,
      trend,
    };
  });

  return { storeId, today, customers, sales: salesWithIrr, items, obligations, payments, allocations, moratoryByObligation, currencies: grouped };
}
