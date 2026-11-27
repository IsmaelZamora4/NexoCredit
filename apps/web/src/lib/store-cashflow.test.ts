import { describe, expect, it } from 'vitest';
import { buildCashFlowCsv, buildCashFlowProjection } from './store-cashflow';
import type { StoreAnalyticsData } from './store-analytics';

const data: StoreAnalyticsData = {
  storeId: 'store-1', today: '2026-11-25',
  customers: [
    { id: 'customer-1', given_names: 'Ana', family_names: 'Rojas', credit_currency: 'PEN', credit_limit: '1000.00', status: 'active', moratory_rate_type: 'effective', moratory_rate: '0.1', moratory_rate_period: 'annual', moratory_capitalization_frequency: null },
    { id: 'customer-2', given_names: 'Luis', family_names: 'Vega', credit_currency: 'USD', credit_limit: '500.00', status: 'active', moratory_rate_type: 'effective', moratory_rate: '0.1', moratory_rate_period: 'annual', moratory_capitalization_frequency: null },
  ],
  sales: [], items: [],
  obligations: [
    { id: 'ob-paid', sale_id: 'sale-1', customer_id: 'customer-1', sequence: 1, due_date: '2026-11-20', principal_balance: '0.00', compensatory_balance: '0.00', initial_principal: '90.00', initial_compensatory: '10.00', status: 'paid' },
    { id: 'ob-late', sale_id: 'sale-2', customer_id: 'customer-1', sequence: 1, due_date: '2026-11-10', principal_balance: '50.00', compensatory_balance: '5.00', initial_principal: '50.00', initial_compensatory: '5.00', status: 'open' },
    { id: 'ob-future', sale_id: 'sale-3', customer_id: 'customer-1', sequence: 2, due_date: '2026-12-10', principal_balance: '80.00', compensatory_balance: '8.00', initial_principal: '80.00', initial_compensatory: '8.00', status: 'open' },
    { id: 'ob-usd', sale_id: 'sale-4', customer_id: 'customer-2', sequence: 1, due_date: '2026-12-12', principal_balance: '100.00', compensatory_balance: '0.00', initial_principal: '100.00', initial_compensatory: '0.00', status: 'open' },
  ],
  payments: [{ id: 'payment-1', customer_id: 'customer-1', paid_at: '2026-11-22T17:00:00Z', currency: 'PEN', amount: '100.00' }],
  allocations: [{ payment_id: 'payment-1', obligation_id: 'ob-paid', principal: '90.00', compensatory: '9.00', moratory: '1.00', days_late: 2 }],
  moratoryByObligation: new Map([['ob-late', { days_late: 15, moratory_interest: '0.75' }]]), currencies: [],
};

describe('proyección de cobranzas', () => {
  it('separa cobros reales, futuras cuotas y mora sin duplicar la cuota pagada', () => {
    const rows = buildCashFlowProjection(data);
    expect(rows.map((row) => row.kind)).toEqual(['vencida', 'real', 'programada', 'programada']);
    expect(rows.find((row) => row.kind === 'vencida')).toMatchObject({ total: '55.75', principal: '50.00', compensatory: '5.00', moratory: '0.75' });
    expect(rows.find((row) => row.kind === 'real')).toMatchObject({ total: '100.00', principal: '90.00', compensatory: '9.00', moratory: '1.00' });
    expect(rows.filter((row) => row.kind === 'real')).toHaveLength(1);
    expect(rows.find((row) => row.currency === 'USD')?.cumulative).toBe('100.00');
    expect(rows.find((row) => row.currency === 'PEN' && row.kind === 'programada')?.cumulative).toBe('188.00');
  });

  it('filtra por fecha y moneda sin conversiones', () => {
    expect(buildCashFlowProjection(data, { from: '2026-12-01', currency: 'USD' })).toHaveLength(1);
    expect(buildCashFlowProjection(data, { to: '2026-11-25', currency: 'USD' })).toHaveLength(0);
  });

  it('exporta CSV con celdas entrecomilladas y protegidas contra fórmulas', () => {
    const csv = buildCashFlowCsv([{ ...buildCashFlowProjection(data)[1]!, customer: '=HYPERLINK("x")' }]);
    expect(csv).toContain(`'=HYPERLINK(""x"")`);
    expect(csv).toContain('Acumulado real + programado');
  });
});
