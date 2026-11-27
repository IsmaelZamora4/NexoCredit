import { runtimeEnv } from './runtime-env';
import { getSecret } from 'astro:env/server';

function financialApiConfig() {
  const base = runtimeEnv.FINANCIAL_API_URL || import.meta.env.FINANCIAL_API_URL || 'http://127.0.0.1:8000';
  const token = runtimeEnv.FINANCIAL_API_TOKEN || getSecret('FINANCIAL_API_TOKEN');
  if (!token) throw new Error('Falta configurar la autenticación servidor a servidor del motor financiero.');
  return { base, token };
}

export type SaleMode = 'month_end' | 'installments';
export interface SaleLineInput { catalog_item_id: string; quantity: string }
export interface SalePreviewInput {
  store_id: string;
  customer_id: string;
  mode: SaleMode;
  lines: SaleLineInput[];
  installments: number;
  purchase_at?: string;
  idempotency_key?: string;
}

export async function financialApi<T>(path: string, body?: unknown): Promise<T> {
  const { base, token } = financialApiConfig();
  let response: Response;
  try {
    response = await fetch(new URL(path, base), {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'x-internal-token': token, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(65000),
    });
  } catch {
    throw new Error('No se pudo conectar con el motor financiero. Verifica que FastAPI esté iniciado.');
  }
  if (!response.ok) {
    const data = await response.json().catch(() => null) as { detail?: string | { msg?: string }[] } | null;
    const detail = Array.isArray(data?.detail)
      ? data.detail.map((issue) => issue.msg).filter((message): message is string => Boolean(message)).join(' ')
      : data?.detail;
    throw new Error(typeof detail === 'string' && detail ? detail : 'El motor financiero rechazó la operación.');
  }
  return response.json() as Promise<T>;
}

export function periodsPerYear(value: string | null, frequency = false): number {
  const normalized = (value ?? '').trim().toLocaleLowerCase('es-PE').replace(/\s+/g, ' ');
  const numeric = Number(normalized);
  if (frequency && Number.isInteger(numeric) && numeric >= 1 && numeric <= 360) return numeric;
  const periods: Record<string, number> = {
    annual: 1, annually: 1, yearly: 1, anual: 1, anualmente: 1, tea: 1,
    monthly: 12, mensual: 12, mensualmente: 12, tem: 12,
    quarterly: 4, trimestral: 4, trimestralmente: 4,
    semiannual: 2, semestral: 2, semestralmente: 2,
    daily: 360, diario: 360, diaria: 360, diariamente: 360, ted: 360,
  };
  const result = periods[normalized];
  if (!result) throw new Error('Completa la periodicidad y capitalización con una opción reconocida antes de vender.');
  return result;
}

export function rateFromTerms(
  type: 'nominal' | 'effective', value: string, period: string | null, capitalization: string | null,
) {
  if (type === 'nominal' && !['annual', 'annually', 'yearly', 'anual', 'anualmente', 'tea', 'tna'].includes((period ?? '').trim().toLocaleLowerCase('es-PE'))) {
    throw new Error('La tasa nominal pactada debe estar expresada anualmente.');
  }
  const periods = type === 'nominal'
    ? periodsPerYear(capitalization, true)
    : periodsPerYear(period);
  return { rate_type: type, value, periods_per_year: periods };
}
