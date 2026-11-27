import { describe, expect, it } from 'vitest';
import { cents, formatMoney, moneyText, sumMoney } from './money';

describe('money', () => {
  it('converts decimal strings to exact cents without binary floats', () => {
    expect(cents('100.10')).toBe(10010n);
    expect(cents('0.5')).toBe(50n);
    expect(cents('12')).toBe(1200n);
  });

  it('rejects malformed monetary values', () => {
    expect(() => cents('1.005')).toThrow();
    expect(() => cents('NaN')).toThrow();
  });

  it('formats exact values for Peru and sums minor units', () => {
    expect(moneyText(sumMoney(['12.30', '0.70', '100.00']))).toBe('113.00');
    expect(formatMoney('1234.56', 'PEN')).toContain('1,234.56');
  });
});
