import { z } from 'astro/zod';

const optionalText = z.union([z.string().trim().max(500), z.null()]).transform((value) => typeof value === 'string' ? value || null : null);
const money = z.string().trim().regex(/^(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/, 'Usa un importe no negativo con hasta dos decimales.');
const rate = z.string().trim().regex(/^(?:0|[1-9]\d{0,8})(?:\.\d{1,9})?$/, 'Usa una tasa no negativa con hasta nueve decimales.');

export function filterNumericInput(value: string, decimalPlaces: number, integerDigits: number): string {
  if (decimalPlaces === 0) return value.replace(/\D/g, '').slice(0, integerDigits);
  const [whole = '', ...fractionParts] = value.replace(/[^\d.]/g, '').split('.');
  const integer = whole.slice(0, integerDigits);
  if (fractionParts.length === 0) return integer;
  return `${integer || '0'}.${fractionParts.join('').slice(0, decimalPlaces)}`;
}
const optionalInteger = (max: number, message: string) => z.union([
  z.literal(''),
  z.string().trim().regex(/^\d{1,5}$/),
  z.number().int(),
  z.null(),
]).transform((value) => value === '' || value === null ? null : Number(value))
  .refine((value) => value === null || (value >= 1 && value <= max), message);

const optionalDay = optionalInteger(31, 'El día debe estar entre 1 y 31.');

export const storeFormSchema = z.object({
  name: z.string().trim().min(2).max(160),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Usa minúsculas, números y guiones.').max(160),
  legal_name: optionalText,
  tax_id: optionalText,
});

export const storeUpdateSchema = storeFormSchema.extend({
  store_id: z.uuid(),
  status: z.enum(['active', 'inactive']),
});

export const createStoreActionSchema = storeFormSchema;
export const updateStoreActionSchema = storeUpdateSchema;

export const storeMembershipSchema = z.object({
  store_id: z.uuid(),
  user_id: z.uuid(),
  status: z.enum(['active', 'inactive']),
});

const customerFieldsSchema = z.object({
  given_names: z.string().trim().min(1).max(160),
  family_names: z.string().trim().min(1).max(160),
  identity_document_type: z.string().trim().min(1).max(80),
  identity_document_number: z.string().trim().min(1).max(80),
  email: optionalText.refine((value) => value === null || z.email().safeParse(value).success, 'Ingresa un correo válido.'),
  phone: optionalText,
  address: optionalText,
  credit_currency: z.string().trim().regex(/^[A-Z]{3}$/, 'Usa el código de moneda acordado (tres letras mayúsculas).'),
  credit_limit: money,
  compensatory_rate_type: z.enum(['nominal', 'effective']),
  compensatory_rate: rate,
  compensatory_rate_period: optionalText,
  capitalization_frequency: optionalText,
  moratory_rate_type: z.enum(['nominal', 'effective']),
  moratory_rate: rate,
  moratory_rate_period: optionalText,
  moratory_capitalization_frequency: optionalText.optional().default(null),
  moratory_parameters: optionalText,
  max_installments: optionalInteger(360, 'El plazo debe estar entre 1 y 360 cuotas.'),
  cutoff_day: optionalDay,
  payment_day: optionalDay,
  status: z.enum(['active', 'inactive']),
});

function validateCustomerTerms(customer: z.infer<typeof customerFieldsSchema>, context: z.RefinementCtx) {
  const required = [
    ['compensatory_rate_period', customer.compensatory_rate_period],
    ['moratory_rate_period', customer.moratory_rate_period],
    ['max_installments', customer.max_installments],
    ['cutoff_day', customer.cutoff_day],
    ['payment_day', customer.payment_day],
  ] as const;
  for (const [field, value] of required) {
    if (value === null || value === '') context.addIssue({ code: 'custom', path: [field], message: 'Este dato financiero es obligatorio.' });
  }
  for (const [typeField, periodField, frequencyField] of [
    ['compensatory_rate_type', 'compensatory_rate_period', 'capitalization_frequency'],
    ['moratory_rate_type', 'moratory_rate_period', 'moratory_capitalization_frequency'],
  ] as const) {
    const type = customer[typeField];
    const period = customer[periodField];
    const frequency = customer[frequencyField];
    if (type === 'nominal') {
      if (!['annual', 'annually', 'yearly', 'anual', 'anualmente', 'tea', 'tna'].includes((period ?? '').toLowerCase())) {
        context.addIssue({ code: 'custom', path: [periodField], message: 'La tasa nominal debe declarar periodicidad anual.' });
      }
      const recognizedAlias = ['annual', 'annually', 'yearly', 'anual', 'anualmente', 'monthly', 'mensual', 'quarterly', 'trimestral', 'semiannual', 'semestral', 'daily', 'diario'].includes((frequency ?? '').toLowerCase());
      const recognizedNumeric = frequency !== null && /^\d+$/.test(frequency) && Number(frequency) >= 1 && Number(frequency) <= 360;
      if (!recognizedAlias && !recognizedNumeric) {
        context.addIssue({ code: 'custom', path: [frequencyField], message: 'Indica la frecuencia de capitalización anual (1–360) o una periodicidad reconocida.' });
      }
    } else if (period === null || !/^(?:annual|annually|yearly|anual|anualmente|tea|monthly|mensual|mensualmente|tem|quarterly|trimestral|semiannual|semestral|daily|diario|diaria|diariamente|ted)$/i.test(period)) {
      context.addIssue({ code: 'custom', path: [periodField], message: 'Selecciona una periodicidad efectiva reconocida.' });
    }
  }
}

export const customerFormSchema = customerFieldsSchema.superRefine(validateCustomerTerms);

export const customerCreateSchema = customerFormSchema;
export const customerUpdateSchema = customerFieldsSchema.extend({ customer_id: z.uuid() }).superRefine(validateCustomerTerms);
export const customerStatusSchema = z.object({ customer_id: z.uuid(), status: z.enum(['active', 'inactive']) });
export const customerActionSchema = customerFieldsSchema.extend({ store_id: z.uuid() }).superRefine(validateCustomerTerms);
export const customerUpdateActionSchema = customerFieldsSchema.extend({ customer_id: z.uuid(), store_id: z.uuid() }).superRefine(validateCustomerTerms);
export const customerStatusActionSchema = customerStatusSchema.extend({ store_id: z.uuid() });
export const customerLinkActionSchema = z.object({ store_id: z.uuid(), customer_id: z.uuid() });
export const claimCustomerLinkSchema = z.object({ token: z.string().regex(/^[a-f0-9]{64}$/) });

export const productFormSchema = z.object({
  name: z.string().trim().min(1).max(160),
  item_type: z.enum(['product', 'service']),
  brand: optionalText,
  supplier: optionalText,
  description: optionalText,
  unit_of_measure: z.string().trim().min(1).max(80),
  cash_price: money,
  credit_list_price: money,
  allows_month_end: z.boolean(),
  allows_installments: z.boolean(),
  status: z.enum(['active', 'inactive']),
}).refine((product) => product.allows_month_end || product.allows_installments, {
  path: ['allows_month_end'],
  message: 'Selecciona al menos una modalidad de venta.',
});

export const productCreateSchema = productFormSchema;
export const productUpdateSchema = productFormSchema.extend({ product_id: z.uuid() });
export const productStatusSchema = z.object({ product_id: z.uuid(), status: z.enum(['active', 'inactive']) });
export const productActionSchema = productFormSchema.extend({ store_id: z.uuid() });
export const productUpdateActionSchema = productUpdateSchema.extend({ store_id: z.uuid() });
export const productStatusActionSchema = productStatusSchema.extend({ store_id: z.uuid() });

export function sanitizeSearchTerm(value: string): string {
  return value.trim().replace(/[,%()"\\]/g, '').slice(0, 80);
}
