import { describe, expect, it } from 'vitest';
import { formatLimaDate, limaCalendarDate } from './date-time';

describe('fechas financieras en America/Lima', () => {
  it('obtiene el día comercial de un timestamp UTC', () => {
    expect(limaCalendarDate('2026-11-27T02:05:17.000Z')).toBe('2026-11-26');
  });

  it('mantiene el día de una fecha SQL DATE al formatearla', () => {
    expect(formatLimaDate('2026-12-07', { day: '2-digit', month: '2-digit', year: 'numeric' }))
      .toBe('07/12/2026');
  });

  it('convierte un timestamp real a su día local de Lima', () => {
    expect(formatLimaDate('2026-12-07T00:30:00.000Z', { day: '2-digit', month: '2-digit', year: 'numeric' }))
      .toBe('06/12/2026');
  });
});
