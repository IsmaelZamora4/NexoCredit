import type { APIRoute } from 'astro';
import { loadStoreAnalytics } from '@/lib/store-analytics';
import { buildStoreReportCsv, type StoreReportType } from '@/lib/store-reports';

export const prerender = false;
const reportTypes = new Set<StoreReportType>(['sales', 'customers', 'accounts', 'overdue', 'payments', 'statement', 'schedule', 'cashflow']);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export const GET: APIRoute = async ({ locals, url }) => {
  const user = locals.user;
  if (!user) return new Response('Inicia sesión para descargar reportes.', { status: 401 });
  const storeId = url.searchParams.get('store') ?? '';
  const type = url.searchParams.get('type') as StoreReportType | null;
  const from = url.searchParams.get('from') || undefined;
  const to = url.searchParams.get('to') || undefined;
  const currency = url.searchParams.get('currency') || undefined;
  const customerId = url.searchParams.get('customer') || undefined;
  if (!uuidPattern.test(storeId) || !type || !reportTypes.has(type)
    || (from && !datePattern.test(from)) || (to && !datePattern.test(to))
    || (from && to && from > to) || (currency && !/^[A-Z]{3}$/.test(currency))
    || (customerId && !uuidPattern.test(customerId))) {
    return new Response('Filtros de reporte inválidos.', { status: 400 });
  }
  try {
    const data = await loadStoreAnalytics(locals.supabase, locals.authorization, storeId,
      type === 'accounts' || type === 'overdue' || type === 'schedule' || type === 'statement' || type === 'cashflow');
    const body = buildStoreReportCsv(data, type, { from, to, currency, customerId });
    return new Response(body, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="nexocredit-${type}-${from ?? 'inicio'}-${to ?? 'actual'}.csv"`,
        'Cache-Control': 'private, no-store, max-age=0',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    const message = error instanceof Error && error.message === 'No tienes permiso en este establecimiento.'
      ? error.message
      : 'No se pudo generar el reporte. Revisa filtros y vuelve a intentarlo.';
    return new Response(message, { status: message.startsWith('No tienes') ? 403 : 500 });
  }
};
