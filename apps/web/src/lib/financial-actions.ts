import { ActionError, defineAction } from 'astro:actions';
import { z } from 'astro/zod';
import type { User } from '@supabase/supabase-js';
import { canAccessStore } from '@/lib/auth/permissions';
import { resolveAuthorizationContext } from '@/lib/auth/context';
import { financialApi, rateFromTerms, type SaleMode } from '@/lib/financial-api';
import { createFinancialAdminClient } from '@/lib/supabase/admin';

const inputSchema = z.object({
  store_id: z.uuid(), customer_id: z.uuid(), mode: z.enum(['month_end', 'installments']),
  lines: z.array(z.object({ catalog_item_id: z.uuid(), quantity: z.string().regex(/^(?:0|[1-9]\d{0,8})(?:\.\d{1,3})?$/) })).min(1).max(100),
  installments: z.number().int().min(1).max(360), purchase_at: z.iso.datetime({ offset: true }).optional(),
  idempotency_key: z.uuid().optional(),
}).refine((value) => new Set(value.lines.map((line) => line.catalog_item_id)).size === value.lines.length, {
  path: ['lines'], message: 'No repitas artículos en la venta.',
});

const customerSelect = 'id,store_id,credit_currency,credit_limit::text,compensatory_rate_type,compensatory_rate::text,compensatory_rate_period,capitalization_frequency,moratory_rate_type,moratory_rate::text,moratory_rate_period,moratory_capitalization_frequency,max_installments,cutoff_day,payment_day,status';
const itemSelect = 'id,name,unit_of_measure,cash_price::text,credit_list_price::text,allows_month_end,allows_installments,status';
const paymentInputSchema = z.object({
  store_id: z.uuid(), customer_id: z.uuid(), obligation_ids: z.array(z.uuid()).min(1).max(100),
  paid_at: z.iso.date(), idempotency_key: z.uuid().optional(),
}).refine((value) => new Set(value.obligation_ids).size === value.obligation_ids.length, {
  path: ['obligation_ids'], message: 'No repitas obligaciones en el cobro.',
});
const customerOperationSchema = z.object({ store_id: z.uuid(), customer_id: z.uuid() });

type CustomerTerms = {
  id: string; store_id: string; credit_currency: string; credit_limit: string;
  compensatory_rate_type: 'nominal' | 'effective'; compensatory_rate: string; compensatory_rate_period: string | null;
  capitalization_frequency: string | null; moratory_rate_type: 'nominal' | 'effective'; moratory_rate: string;
  moratory_rate_period: string | null; moratory_capitalization_frequency: string | null;
  max_installments: number | null; cutoff_day: number | null; payment_day: number | null; status: string;
};
type CatalogRow = {
  id: string; name: string; unit_of_measure: string; cash_price: string; credit_list_price: string;
  allows_month_end: boolean; allows_installments: boolean; status: string;
};
type Obligation = { id: string; sale_id: string; sequence: number; due_date: string; principal_balance: string; compensatory_balance: string };
const cents = (value: string) => {
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
};
const moneyText = (value: bigint) => `${value.toString().slice(0, -2) || '0'}.${value.toString().slice(-2).padStart(2, '0')}`;
type Preview = {
  ruleset_version: string; mode: SaleMode; currency: string; purchase_at?: string; rate_type: string; quoted_rate: string;
  rate_periods_per_year: number; annual_effective_rate: string; equivalent_monthly_rate: string; cash_total: string;
  credit_principal: string; credit_basis: string; cutoff_date: string; financing_days: number;
  grace_interest: string; total_payable: string; obligations: { sequence: number; due_date: string; principal: string; compensatory: string; total: string }[];
  items: { catalog_item_id: string; name: string; quantity: string; cash_unit_price: string; credit_unit_price: string; cash_line_total: string; credit_line_total: string }[];
};

function assertMode(terms: CustomerTerms, items: CatalogRow[], mode: SaleMode, installments: number) {
  if (terms.status !== 'active') throw new Error('El cliente está inactivo.');
  if (terms.cutoff_day === null || terms.payment_day === null || terms.max_installments === null) {
    throw new Error('Completa moneda, tasas, máximo de cuotas y fechas pactadas antes de vender.');
  }
  if (mode === 'installments' && installments > terms.max_installments) throw new Error('El plazo supera el máximo pactado.');
  if (items.some((item) => item.status !== 'active' || (mode === 'month_end' ? !item.allows_month_end : !item.allows_installments))) {
    throw new Error('Hay artículos inactivos o no permitidos para esta modalidad.');
  }
}

async function buildSalePreview(
  supabase: Parameters<typeof resolveAuthorizationContext>[0], user: User, value: z.infer<typeof inputSchema>,
): Promise<{ preview: Preview; terms: CustomerTerms; items: CatalogRow[]; purchaseAt: string }> {
  const authorization = await resolveAuthorizationContext(supabase, user, value.store_id);
  if (!canAccessStore(authorization) || authorization.selectedStoreId !== value.store_id) throw new Error('No tienes permiso en este establecimiento.');
  const [{ data: terms, error: customerError }, { data: items, error: itemError }] = await Promise.all([
    supabase.from('customers').select(customerSelect).eq('id', value.customer_id).eq('store_id', value.store_id).maybeSingle(),
    supabase.from('catalog_items').select(itemSelect).eq('store_id', value.store_id).in('id', value.lines.map((line) => line.catalog_item_id)),
  ]);
  if (customerError || !terms) throw new Error('No se encontró la ficha del cliente en este establecimiento.');
  if (itemError || !items || items.length !== value.lines.length) throw new Error('No se encontraron todos los artículos en este establecimiento.');
  const typedTerms = terms as unknown as CustomerTerms;
  const typedItems = items as unknown as CatalogRow[];
  assertMode(typedTerms, typedItems, value.mode, value.installments);
  const itemById = new Map(typedItems.map((item) => [item.id, item]));
  const purchaseAt = value.purchase_at ?? new Date().toISOString();
  const preview = await financialApi<Preview>('/sales/preview', {
    mode: value.mode,
    currency: typedTerms.credit_currency,
    purchase_at: purchaseAt,
    cutoff_day: typedTerms.cutoff_day,
    payment_day: typedTerms.payment_day,
    installments: value.mode === 'month_end' ? 1 : value.installments,
    max_installments: typedTerms.max_installments,
    rate: rateFromTerms(typedTerms.compensatory_rate_type, typedTerms.compensatory_rate, typedTerms.compensatory_rate_period, typedTerms.capitalization_frequency),
    items: value.lines.map((line) => {
      const item = itemById.get(line.catalog_item_id)!;
      return { catalog_item_id: item.id, name: item.name, quantity: line.quantity, cash_unit_price: item.cash_price, credit_unit_price: item.credit_list_price };
    }),
  });
  const creditUsed = await supabase.from('credit_obligations').select('principal_balance::text').eq('store_id', value.store_id).eq('customer_id', value.customer_id).eq('status', 'open');
  if (creditUsed.error) throw new Error('No se pudo verificar el crédito disponible.');
  const used = (creditUsed.data ?? []).reduce((total, row) => total + cents(String(row.principal_balance)), 0n);
  if (used + cents(preview.credit_basis) > cents(typedTerms.credit_limit)) throw new Error('La venta supera el crédito disponible.');
  return { preview: { ...preview, purchase_at: purchaseAt }, terms: typedTerms, items: typedItems, purchaseAt };
}

function asDatabasePayload(preview: Preview, terms: CustomerTerms) {
  return {
    mode: preview.mode, currency: preview.currency, purchase_at: preview.purchase_at,
    cash_total: preview.cash_total, credit_principal: preview.credit_principal, credit_basis: preview.credit_basis,
    terms_snapshot: {
      credit_limit: terms.credit_limit, credit_currency: terms.credit_currency,
      compensatory_rate_type: terms.compensatory_rate_type, compensatory_rate: terms.compensatory_rate,
      compensatory_rate_period: terms.compensatory_rate_period, capitalization_frequency: terms.capitalization_frequency,
      moratory_rate_type: terms.moratory_rate_type, moratory_rate: terms.moratory_rate,
      moratory_rate_period: terms.moratory_rate_period, moratory_capitalization_frequency: terms.moratory_capitalization_frequency,
      cutoff_day: terms.cutoff_day, payment_day: terms.payment_day, max_installments: terms.max_installments,
    },
    calculation_snapshot: {
      ruleset_version: preview.ruleset_version, cutoff_date: preview.cutoff_date, financing_days: preview.financing_days,
      grace_interest: preview.grace_interest, obligations: preview.obligations,
    },
    items: preview.items.map((item) => ({ ...item })),
    obligations: preview.obligations,
  };
}

async function buildPaymentPayload(
  supabase: Parameters<typeof resolveAuthorizationContext>[0], user: User,
  value: z.infer<typeof paymentInputSchema>,
) {
  const authorization = await resolveAuthorizationContext(supabase, user, value.store_id);
  if (!canAccessStore(authorization) || authorization.selectedStoreId !== value.store_id) throw new Error('No tienes permiso en este establecimiento.');
  const [{ data: customer, error: customerError }, { data: obligations, error: obligationError }] = await Promise.all([
    supabase.from('customers').select(customerSelect).eq('id', value.customer_id).eq('store_id', value.store_id).maybeSingle(),
    supabase.from('credit_obligations').select('id,sale_id,sequence,due_date,principal_balance::text,compensatory_balance::text')
      .eq('store_id', value.store_id).eq('customer_id', value.customer_id).eq('status', 'open').in('id', value.obligation_ids),
  ]);
  if (customerError || !customer || customer.status !== 'active') throw new Error('No se encontró un cliente activo.');
  if (obligationError || !obligations || obligations.length !== value.obligation_ids.length) throw new Error('Una o más obligaciones ya no están disponibles.');
  const terms = customer as unknown as CustomerTerms;
  const rate = rateFromTerms(terms.moratory_rate_type, terms.moratory_rate, terms.moratory_rate_period, terms.moratory_capitalization_frequency);
  const allocations = [] as { obligation_id: string; moratory: string; compensatory: string; principal: string; total: string; days_late: number }[];
  let amount = 0n;
  for (const row of obligations as Obligation[]) {
    const overdueTotal = moneyText(cents(row.principal_balance) + cents(row.compensatory_balance));
    const late = await financialApi<{ days_late: number; moratory_interest: string }>('/obligations/moratory', {
      overdue_total: `${overdueTotal.slice(0, -2) || '0'}.${overdueTotal.slice(-2).padStart(2, '0')}`,
      due_date: row.due_date, paid_at: value.paid_at, rate,
    });
    const principal = row.principal_balance;
    const compensatory = row.compensatory_balance;
    const moratory = late.moratory_interest;
    const total = cents(principal) + cents(compensatory) + cents(moratory);
    amount += total;
    allocations.push({ obligation_id: row.id, moratory, compensatory, principal, total: moneyText(total), days_late: late.days_late });
  }
  const amountText = moneyText(amount);
  return {
    payload: { currency: terms.credit_currency, paid_at: `${value.paid_at}T12:00:00-05:00`, amount: amountText, allocations },
    obligations: (obligations as Obligation[]).map((row) => ({ ...row, customer_id: value.customer_id, store_id: value.store_id })),
    amount: amountText,
  };
}

export const financialActions = {
  previewCreditSale: defineAction({
    input: inputSchema,
    handler: async (input, context) => {
      const { data, error } = await context.locals.supabase.auth.getUser();
      if (error || !data.user) throw new ActionError({ code: 'UNAUTHORIZED', message: 'Inicia sesión para continuar.' });
      try { return (await buildSalePreview(context.locals.supabase, data.user, input)).preview; }
      catch (failure) { throw new ActionError({ code: 'BAD_REQUEST', message: failure instanceof Error ? failure.message : 'No se pudo simular la venta.' }); }
    },
  }),
  createCreditSale: defineAction({
    input: inputSchema.safeExtend({ idempotency_key: z.uuid(), purchase_at: z.iso.datetime({ offset: true }) }),
    handler: async (input, context) => {
      const { data, error } = await context.locals.supabase.auth.getUser();
      if (error || !data.user) throw new ActionError({ code: 'UNAUTHORIZED', message: 'Inicia sesión para continuar.' });
      try {
        const { preview, terms } = await buildSalePreview(context.locals.supabase, data.user, input);
        const admin = createFinancialAdminClient();
        const { data: saleId, error: databaseError } = await admin.rpc('create_credit_sale', {
          p_actor_id: data.user.id, p_store_id: input.store_id, p_customer_id: input.customer_id,
          p_key: input.idempotency_key, p_payload: asDatabasePayload(preview, terms),
        });
        if (databaseError) throw new Error(databaseError.code === '23514' ? databaseError.message : 'No se pudo registrar la venta.');
        return { id: saleId as string };
      } catch (failure) {
        throw new ActionError({ code: 'BAD_REQUEST', message: failure instanceof Error ? failure.message : 'No se pudo registrar la venta.' });
      }
    },
  }),
  previewCreditPayment: defineAction({
    input: paymentInputSchema,
    handler: async (input, context) => {
      const { data, error } = await context.locals.supabase.auth.getUser();
      if (error || !data.user) throw new ActionError({ code: 'UNAUTHORIZED', message: 'Inicia sesión para continuar.' });
      try {
        const result = await buildPaymentPayload(context.locals.supabase, data.user, input);
        return { amount: result.amount, allocations: result.payload.allocations };
      } catch (failure) {
        throw new ActionError({ code: 'BAD_REQUEST', message: failure instanceof Error ? failure.message : 'No se pudo liquidar el cobro.' });
      }
    },
  }),
  recordCreditPayment: defineAction({
    input: paymentInputSchema.safeExtend({ idempotency_key: z.uuid() }),
    handler: async (input, context) => {
      const { data, error } = await context.locals.supabase.auth.getUser();
      if (error || !data.user) throw new ActionError({ code: 'UNAUTHORIZED', message: 'Inicia sesión para continuar.' });
      try {
        const { payload } = await buildPaymentPayload(context.locals.supabase, data.user, input);
        const admin = createFinancialAdminClient();
        const { data: paymentId, error: databaseError } = await admin.rpc('record_credit_payment', {
          p_actor_id: data.user.id, p_store_id: input.store_id, p_customer_id: input.customer_id,
          p_key: input.idempotency_key, p_payload: payload,
        });
        if (databaseError) throw new Error(databaseError.code === '23514' ? databaseError.message : 'No se pudo registrar el cobro.');
        return { id: paymentId as string };
      } catch (failure) {
        throw new ActionError({ code: 'BAD_REQUEST', message: failure instanceof Error ? failure.message : 'No se pudo registrar el cobro.' });
      }
    },
  }),
  generateAccountCut: defineAction({
    input: customerOperationSchema,
    handler: async (input, context) => {
      const { data, error } = await context.locals.supabase.auth.getUser();
      if (error || !data.user) throw new ActionError({ code: 'UNAUTHORIZED', message: 'Inicia sesión para continuar.' });
      try {
        const authorization = await resolveAuthorizationContext(context.locals.supabase, data.user, input.store_id);
        if (!canAccessStore(authorization) || authorization.selectedStoreId !== input.store_id) throw new Error('No tienes permiso en este establecimiento.');
        const { data: customer, error: customerError } = await context.locals.supabase.from('customers')
          .select('id,store_id,credit_currency,cutoff_day,payment_day,status,moratory_rate_type,moratory_rate::text,moratory_rate_period,moratory_capitalization_frequency').eq('id', input.customer_id).eq('store_id', input.store_id).maybeSingle();
        if (customerError || !customer || customer.status !== 'active' || !customer.cutoff_day || !customer.payment_day) throw new Error('Completa las condiciones de corte del cliente.');
        const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date());
        const calendar = await financialApi<{ cutoff_date: string; due_date: string }>('/calendar/cutoff', {
          as_of: today, cutoff_day: customer.cutoff_day, payment_day: customer.payment_day,
        });
        const cutoffEnd = `${calendar.cutoff_date}T23:59:59.999-05:00`;
        const { data: sales, error: salesError } = await context.locals.supabase.from('credit_sales')
          .select('id,customer_id,purchase_at,mode,currency,credit_principal,credit_basis,terms_snapshot,calculation_snapshot,status')
          .eq('store_id', input.store_id).eq('customer_id', input.customer_id).lte('purchase_at', cutoffEnd)
          .order('purchase_at', { ascending: true });
        if (salesError) throw new Error('No se pudieron leer las ventas del corte.');
        const saleIds = (sales ?? []).map((sale) => sale.id);
        const [{ data: items }, { data: obligations, error: obligationError }] = saleIds.length ? await Promise.all([
          context.locals.supabase.from('credit_sale_items').select('*').eq('store_id', input.store_id).in('sale_id', saleIds),
          context.locals.supabase.from('credit_obligations').select('id,sale_id,sequence,due_date,principal_balance::text,compensatory_balance::text,status').eq('store_id', input.store_id).eq('customer_id', input.customer_id).in('sale_id', saleIds).lte('due_date', calendar.due_date).order('due_date'),
        ]) : [{ data: [] }, { data: [], error: null }];
        if (obligationError) throw new Error('No se pudieron leer las obligaciones del corte.');
        const usedObligations = (obligations ?? []).filter((row) => row.status === 'open');
        const totalPrincipal = usedObligations.reduce((sum, row) => sum + cents(String(row.principal_balance)), 0n);
        const totalCompensatory = usedObligations.reduce((sum, row) => sum + cents(String(row.compensatory_balance)), 0n);
        const moraRate = rateFromTerms(customer.moratory_rate_type, String(customer.moratory_rate), customer.moratory_rate_period, customer.moratory_capitalization_frequency);
        let totalMoratory = 0n;
        const moratoryRows = await Promise.all(usedObligations.map(async (row) => {
          if (row.due_date >= calendar.cutoff_date) return { id: row.id, days_late: 0, moratory_interest: '0.00' };
          const overdue = moneyText(cents(String(row.principal_balance)) + cents(String(row.compensatory_balance)));
          const mora = await financialApi<{ days_late: number; moratory_interest: string }>('/obligations/moratory', {
            overdue_total: overdue, due_date: row.due_date, paid_at: calendar.cutoff_date, rate: moraRate,
          });
          return { id: row.id, ...mora };
        }));
        const moraById = new Map(moratoryRows.map((row) => [row.id, row]));
        for (const row of moratoryRows) totalMoratory += cents(row.moratory_interest);
        const statement = {
          timezone: 'America/Lima', cutoff_date: calendar.cutoff_date, due_date: calendar.due_date,
          sales: (sales ?? []).map((sale) => ({ ...sale, items: (items ?? []).filter((item) => item.sale_id === sale.id) })),
          obligations: (obligations ?? []).map((row) => ({ ...row, moratory: moraById.get(row.id) ?? null })),
          totals: { principal: moneyText(totalPrincipal), compensatory: moneyText(totalCompensatory), moratory: moneyText(totalMoratory), due: moneyText(totalPrincipal + totalCompensatory + totalMoratory) },
        };
        const admin = createFinancialAdminClient();
        const insert = await admin.from('account_cuts').insert({
          store_id: input.store_id, customer_id: input.customer_id, cutoff_date: calendar.cutoff_date,
          due_date: calendar.due_date, currency: customer.credit_currency, total_principal: moneyText(totalPrincipal),
          total_compensatory: moneyText(totalCompensatory), total_moratory: moneyText(totalMoratory), statement_snapshot: statement, generated_by: data.user.id,
        }).select('id').single();
        if (!insert.error) return { id: insert.data.id, cutoff_date: calendar.cutoff_date, due_date: calendar.due_date };
        if (insert.error.code === '23505') {
          const existing = await admin.from('account_cuts').select('id,due_date').eq('store_id', input.store_id)
            .eq('customer_id', input.customer_id).eq('cutoff_date', calendar.cutoff_date).single();
          if (!existing.error) return { id: existing.data.id, cutoff_date: calendar.cutoff_date, due_date: existing.data.due_date };
        }
        throw new Error('No se pudo guardar el estado de cuenta.');
      } catch (failure) {
        throw new ActionError({ code: 'BAD_REQUEST', message: failure instanceof Error ? failure.message : 'No se pudo generar el corte.' });
      }
    },
  }),
};
