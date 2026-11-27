import { describe, expect, it } from 'vitest';
import { customerActionSchema, customerFormSchema, filterNumericInput, productActionSchema, productFormSchema, storeFormSchema } from './business-schemas';

describe('validación de gestión comercial', () => {
  it('filtra letras y signos sin quitar el separador decimal permitido', () => {
    expect(filterNumericInput('S/ 950.00', 2, 12)).toBe('950.00');
    expect(filterNumericInput('-1+2e3.456', 2, 12)).toBe('123.45');
    expect(filterNumericInput('1234567890123', 2, 12)).toBe('123456789012');
    expect(filterNumericInput('1.2.3', 2, 12)).toBe('1.23');
    expect(filterNumericInput('12.34', 0, 3)).toBe('123');
  });

  it('rechaza importes con letras o signos en validación del servidor', () => {
    const product = {
      name: 'Servicio técnico', item_type: 'service', brand: '', supplier: '', description: '', unit_of_measure: 'servicio',
      cash_price: '0.00', credit_list_price: '0.00', allows_month_end: true, allows_installments: false, status: 'active',
    };
    for (const amount of ['S/ 10', '-10', '+10', '1e3', '10,00']) {
      expect(productFormSchema.safeParse({ ...product, cash_price: amount }).success).toBe(false);
    }
  });

  it('conserva importes y tasas como cadenas decimales exactas', () => {
    const parsed = customerFormSchema.safeParse({
      given_names: 'María', family_names: 'Quispe Rojas', identity_document_type: 'DNI',
      identity_document_number: '12345678', email: '', phone: '', address: '',
      credit_currency: 'PEN', credit_limit: '1000.05', compensatory_rate_type: 'nominal',
      compensatory_rate: '12.123456789', compensatory_rate_period: 'annual',
      capitalization_frequency: 'mensual', moratory_rate_type: 'effective', moratory_rate: '0',
      moratory_rate_period: 'annual', moratory_parameters: '', max_installments: '12',
      cutoff_day: '31', payment_day: '5', status: 'active',
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.credit_limit).toBe('1000.05');
      expect(parsed.data.compensatory_rate).toBe('12.123456789');
      expect(parsed.data.email).toBeNull();
      expect(parsed.data.max_installments).toBe(12);
    }
  });

  it('acepta la forma validada también en la validación de acción del servidor', () => {
    const customer = customerFormSchema.parse({
      given_names: 'Ana', family_names: 'Pérez', identity_document_type: 'DNI', identity_document_number: '12345678',
      email: '', phone: '', address: '', credit_currency: 'PEN', credit_limit: '0', compensatory_rate_type: 'nominal',
      compensatory_rate: '0', compensatory_rate_period: 'annual', capitalization_frequency: '12', moratory_rate_type: 'nominal',
      moratory_rate: '0', moratory_rate_period: 'annual', moratory_capitalization_frequency: '12', moratory_parameters: '', max_installments: '12', cutoff_day: '30',
      payment_day: '5', status: 'active',
    });
    expect(customerActionSchema.safeParse({ ...customer, store_id: '10000000-0000-4000-8000-000000000001' }).success).toBe(true);

    const product = productFormSchema.parse({
      name: 'Servicio', item_type: 'service', brand: '', supplier: '', description: '', unit_of_measure: 'servicio',
      cash_price: '0', credit_list_price: '0', allows_month_end: true, allows_installments: false, status: 'active',
    });
    expect(productActionSchema.safeParse({ ...product, store_id: '10000000-0000-4000-8000-000000000001' }).success).toBe(true);
  });

  it('rechaza importes con más de dos decimales y tasas con más de nueve', () => {
    const base = {
      given_names: 'Ana', family_names: 'Pérez', identity_document_type: 'DNI',
      identity_document_number: '12345678', email: '', phone: '', address: '',
      credit_currency: 'PEN', credit_limit: '12.345', compensatory_rate_type: 'effective',
      compensatory_rate: '1.1234567890', compensatory_rate_period: 'annual', capitalization_frequency: '',
      moratory_rate_type: 'effective', moratory_rate: '0', moratory_rate_period: 'annual',
      moratory_parameters: '', max_installments: '', cutoff_day: '', payment_day: '', status: 'active',
    };
    expect(customerFormSchema.safeParse(base).success).toBe(false);
  });

  it('valida días de corte y pago sin decidir cómo tratar los meses cortos', () => {
    const base = {
      given_names: 'Ana', family_names: 'Pérez', identity_document_type: 'DNI',
      identity_document_number: '12345678', email: '', phone: '', address: '',
      credit_currency: 'PEN', credit_limit: '12.00', compensatory_rate_type: 'effective',
      compensatory_rate: '0', compensatory_rate_period: 'annual', capitalization_frequency: '',
      moratory_rate_type: 'effective', moratory_rate: '0', moratory_rate_period: 'annual',
      moratory_parameters: '', max_installments: '', cutoff_day: '32', payment_day: '0', status: 'active',
    };
    expect(customerFormSchema.safeParse(base).success).toBe(false);
  });

  it('rechaza condiciones crediticias incompletas y exige el máximo pactado', () => {
    const base = {
      given_names: 'Ana', family_names: 'Pérez', identity_document_type: 'DNI', identity_document_number: '12345678',
      email: '', phone: '', address: '', credit_currency: 'PEN', credit_limit: '1000',
      compensatory_rate_type: 'effective', compensatory_rate: '0.12', compensatory_rate_period: 'annual',
      capitalization_frequency: '', moratory_rate_type: 'effective', moratory_rate: '0.2', moratory_rate_period: 'annual',
      moratory_capitalization_frequency: '', moratory_parameters: '', max_installments: '12', cutoff_day: '20', payment_day: '26', status: 'active',
    };
    expect(customerFormSchema.safeParse(base).success).toBe(true);
    expect(customerFormSchema.safeParse({ ...base, max_installments: '', cutoff_day: '' }).success).toBe(false);
    expect(customerFormSchema.safeParse({ ...base, compensatory_rate_period: '' }).success).toBe(false);
    expect(customerFormSchema.safeParse({ ...base, compensatory_rate_type: 'nominal', capitalization_frequency: '' }).success).toBe(false);
  });

  it('requiere al menos una modalidad comercial en el catálogo', () => {
    const base = {
      name: 'Servicio técnico', item_type: 'service', brand: '', supplier: '',
      description: '', unit_of_measure: 'servicio', cash_price: '0.00', credit_list_price: '0.00',
      allows_month_end: false, allows_installments: false, status: 'active',
    };
    expect(productFormSchema.safeParse(base).success).toBe(false);
    expect(productFormSchema.safeParse({ ...base, allows_month_end: true }).success).toBe(true);
  });

  it('valida establecimientos sin crear slugs implícitos', () => {
    expect(storeFormSchema.safeParse({ name: 'Bodega Central', slug: 'bodega-central', legal_name: '', tax_id: '' }).success).toBe(true);
    expect(storeFormSchema.safeParse({ name: 'Bodega Central', slug: 'Bodega Central', legal_name: '', tax_id: '' }).success).toBe(false);
  });
});
