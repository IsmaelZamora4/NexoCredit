import { describe, expect, it } from 'vitest';
import { buildStoreReportCsv } from './store-reports';
import type { StoreAnalyticsData } from './store-analytics';

const data: StoreAnalyticsData = {
  storeId: 'store-1', today: '2026-11-25', customers: [
    { id: 'customer-1', given_names: '=SUM(A1:A2)', family_names: 'Pérez, Ana', credit_currency: 'PEN', credit_limit: '100.00', status: 'active', moratory_rate_type: 'effective', moratory_rate: '0', moratory_rate_period: 'annual', moratory_capitalization_frequency: null },
    { id: 'customer-2', given_names: 'Dólar', family_names: 'Cliente', credit_currency: 'USD', credit_limit: '200.00', status: 'active', moratory_rate_type: 'effective', moratory_rate: '0', moratory_rate_period: 'annual', moratory_capitalization_frequency: null },
  ], sales: [], items: [], obligations: [], payments: [], allocations: [], moratoryByObligation: new Map(), currencies: [],
};

describe('store reports', () => {
  it('quotes CSV fields and blocks spreadsheet formula injection', () => {
    const output = buildStoreReportCsv(data, 'customers', { currency: 'PEN' });
    expect(output).toContain("'=SUM(A1:A2)");
    expect(output).toContain("'=SUM(A1:A2) Pérez, Ana");
    expect(output).not.toContain('Cliente,Dólar');
  });

  it('rejects statements for customers outside the tenant dataset', () => {
    expect(() => buildStoreReportCsv(data, 'statement', { customerId: 'foreign-id' })).toThrow('no pertenece');
  });
});
