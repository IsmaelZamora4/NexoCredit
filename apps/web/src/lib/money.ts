const MONEY_PATTERN = /^(0|[1-9]\d*)(?:\.(\d{1,2}))?$/;

export function cents(value: string): bigint {
  const match = MONEY_PATTERN.exec(value);
  if (!match) throw new Error('El importe debe tener como máximo dos decimales.');
  return BigInt(match[1]) * 100n + BigInt((match[2] ?? '').padEnd(2, '0'));
}

export function moneyText(value: bigint): string {
  if (value < 0n) throw new Error('El importe no puede ser negativo.');
  const integer = value / 100n;
  const decimal = (value % 100n).toString().padStart(2, '0');
  return `${integer}.${decimal}`;
}

export function sumMoney(values: string[]): bigint {
  return values.reduce((sum, value) => sum + cents(value), 0n);
}

export function formatMoney(value: string, currency = 'PEN'): string {
  if (!/^[A-Z]{3}$/.test(currency)) throw new Error('Moneda no reconocida.');
  const [integer, fraction] = moneyText(cents(value)).split('.');
  const formatter = new Intl.NumberFormat('es-PE', {
    style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2,
  });
  return formatter.formatToParts(BigInt(integer))
    .map((part) => part.type === 'fraction' ? fraction : part.value)
    .join('');
}
