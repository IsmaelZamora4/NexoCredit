import type { SupabaseClient } from '@supabase/supabase-js';
import { cents, moneyText } from './money';
import { financialApi, rateFromTerms } from './financial-api';

const PAGE_SIZE = 500;
const MAX_ROWS = 10_000;

type PageResult<T> = { data: T[] | null; error: { message: string } | null };

async function readAll<T>(load: (from: number, to: number) => Promise<PageResult<T>>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; from < MAX_ROWS; from += PAGE_SIZE) {
    const result = await load(from, from + PAGE_SIZE - 1);
    if (result.error) throw new Error('No se pudo cargar el historial autorizado.');
    const batch = result.data ?? [];
    rows.push(...batch);
    if (batch.length < PAGE_SIZE) return rows;
  }
  throw new Error('El historial supera el límite de consulta. Filtra por período o solicita asistencia.');
}

export interface PortalCustomer {
  id: string;
  store_id: string;
  given_names: string;
  family_names: string;
  credit_currency: string;
  credit_limit: string;
  credit_used: string;
  compensatory_rate_type: 'nominal' | 'effective';
  compensatory_rate: string;
  compensatory_rate_period: string | null;
  capitalization_frequency: string | null;
  moratory_rate_type: 'nominal' | 'effective';
  moratory_rate: string;
  moratory_rate_period: string | null;
  moratory_capitalization_frequency: string | null;
  max_installments: number | null;
  cutoff_day: number | null;
  payment_day: number | null;
  status: 'active' | 'inactive';
}

export interface PortalSale {
  id: string;
  purchase_at: string;
  mode: 'month_end' | 'installments';
  currency: string;
  credit_principal: string;
  credit_basis: string;
  calculation_snapshot: Record<string, unknown>;
  status: 'active' | 'void';
}

export interface PortalItem {
  id: string;
  sale_id: string;
  item_name_snapshot: string;
  unit_of_measure_snapshot: string;
  quantity: string;
  credit_line_total: string;
}

export interface PortalObligation {
  id: string;
  sale_id: string;
  sequence: number;
  due_date: string;
  principal_balance: string;
  compensatory_balance: string;
  initial_principal: string;
  initial_compensatory: string;
  status: 'open' | 'paid';
  calculation_snapshot: Record<string, unknown>;
}

export interface PortalPayment {
  id: string;
  paid_at: string;
  currency: string;
  amount: string;
  receipt_snapshot: Record<string, unknown>;
}

export interface PortalAllocation {
  payment_id: string;
  obligation_id: string;
  moratory: string;
  compensatory: string;
  principal: string;
  days_late: number;
}

export interface PortalCut {
  id: string;
  cutoff_date: string;
  due_date: string;
  currency: string;
  total_principal: string;
  total_compensatory: string;
  total_moratory: string;
  statement_snapshot: Record<string, unknown>;
  generated_at: string;
}

export interface CustomerPortalData {
  customer: PortalCustomer;
  storeName: string;
  sales: PortalSale[];
  items: PortalItem[];
  obligations: PortalObligation[];
  payments: PortalPayment[];
  allocations: PortalAllocation[];
  cuts: PortalCut[];
  today: string;
  overdueMoratoryById: Map<string, { days_late: number; moratory_interest: string }>;
}

function limaToday(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date());
}

export async function loadCustomerPortalData(
  supabase: SupabaseClient,
  userId: string,
  storeId: string,
): Promise<CustomerPortalData | null> {
  const { data: link, error: linkError } = await supabase.from('customer_auth_links')
    .select('customer_id,store_id').eq('auth_user_id', userId).eq('store_id', storeId).maybeSingle();
  if (linkError) throw new Error('No se pudo verificar el vínculo de cliente.');
  if (!link) return null;

  const { data: customerData, error: customerError } = await supabase.from('customers')
    .select('id,store_id,given_names,family_names,credit_currency,credit_limit,credit_used,compensatory_rate_type,compensatory_rate,compensatory_rate_period,capitalization_frequency,moratory_rate_type,moratory_rate,moratory_rate_period,moratory_capitalization_frequency,max_installments,cutoff_day,payment_day,status')
    .eq('id', link.customer_id).eq('store_id', link.store_id).maybeSingle();
  if (customerError || !customerData) throw new Error('No se encontró la ficha comercial vinculada.');
  const customer = customerData as unknown as PortalCustomer;
  const [storeResult, sales, obligations, payments, cuts] = await Promise.all([
    supabase.from('stores').select('name').eq('id', storeId).maybeSingle(),
    readAll<PortalSale>(async (from, to) => {
      const { data, error } = await supabase.from('credit_sales')
        .select('id,purchase_at,mode,currency,credit_principal,credit_basis,calculation_snapshot,status')
        .eq('store_id', storeId).eq('customer_id', customer.id).order('purchase_at', { ascending: false }).range(from, to);
      return { data: data as unknown as PortalSale[] | null, error };
    }),
    readAll<PortalObligation>(async (from, to) => {
      const { data, error } = await supabase.from('credit_obligations')
        .select('id,sale_id,sequence,due_date,principal_balance,compensatory_balance,initial_principal,initial_compensatory,status,calculation_snapshot')
        .eq('store_id', storeId).eq('customer_id', customer.id).order('due_date', { ascending: true }).range(from, to);
      return { data: data as unknown as PortalObligation[] | null, error };
    }),
    readAll<PortalPayment>(async (from, to) => {
      const { data, error } = await supabase.from('credit_payments')
        .select('id,paid_at,currency,amount,receipt_snapshot').eq('store_id', storeId)
        .eq('customer_id', customer.id).order('paid_at', { ascending: false }).range(from, to);
      return { data: data as unknown as PortalPayment[] | null, error };
    }),
    readAll<PortalCut>(async (from, to) => {
      const { data, error } = await supabase.from('account_cuts')
        .select('id,cutoff_date,due_date,currency,total_principal,total_compensatory,total_moratory,statement_snapshot,generated_at')
        .eq('store_id', storeId).eq('customer_id', customer.id).order('cutoff_date', { ascending: false }).range(from, to);
      return { data: data as unknown as PortalCut[] | null, error };
    }),
  ]);
  if (storeResult.error) throw new Error('No se pudo cargar el establecimiento asociado.');

  const saleIds = sales.map((sale) => sale.id);
  const paymentIds = payments.map((payment) => payment.id);
  const [items, allocations] = await Promise.all([
    saleIds.length ? readAll<PortalItem>(async (from, to) => {
      const { data, error } = await supabase.from('credit_sale_items')
        .select('id,sale_id,item_name_snapshot,unit_of_measure_snapshot,quantity,credit_line_total')
        .eq('store_id', storeId).in('sale_id', saleIds).range(from, to);
      return { data: data as unknown as PortalItem[] | null, error };
    }) : Promise.resolve([]),
    paymentIds.length ? readAll<PortalAllocation>(async (from, to) => {
      const { data, error } = await supabase.from('credit_payment_allocations')
        .select('payment_id,obligation_id,moratory,compensatory,principal,days_late')
        .eq('store_id', storeId).in('payment_id', paymentIds).range(from, to);
      return { data: data as unknown as PortalAllocation[] | null, error };
    }) : Promise.resolve([]),
  ]);
  const today = limaToday();
  const overdue = obligations.filter((row) => row.status === 'open' && row.due_date < today);
  let overdueMoratoryById = new Map<string, { days_late: number; moratory_interest: string }>();
  if (overdue.length) {
    const rate = rateFromTerms(customer.moratory_rate_type, customer.moratory_rate,
      customer.moratory_rate_period, customer.moratory_capitalization_frequency);
    const result = await financialApi<{ obligations: { obligation_id: string; days_late: number; moratory_interest: string }[] }>(
      '/obligations/moratory/batch', {
        paid_at: today, rate,
        obligations: overdue.map((row) => ({
          obligation_id: row.id,
          overdue_total: moneyText(cents(row.principal_balance) + cents(row.compensatory_balance)),
          due_date: row.due_date,
        })),
      },
    );
    overdueMoratoryById = new Map(result.obligations.map((row) => [row.obligation_id, row]));
  }
  return {
    customer, storeName: storeResult.data?.name ?? 'Establecimiento', sales, items, obligations,
    payments, allocations, cuts, today, overdueMoratoryById,
  };
}
