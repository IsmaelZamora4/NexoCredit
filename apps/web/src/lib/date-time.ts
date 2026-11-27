const LIMA_TIME_ZONE = 'America/Lima';
const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function dateForFormatting(value: string): Date {
  const dateOnly = DATE_ONLY_PATTERN.exec(value);
  const date = dateOnly
    ? new Date(Date.UTC(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]), 12))
    : new Date(value);

  if (Number.isNaN(date.getTime())) throw new RangeError('Fecha inválida.');
  if (dateOnly && date.toISOString().slice(0, 10) !== value) throw new RangeError('Fecha calendario inválida.');
  return date;
}

export function limaCalendarDate(value: string): string {
  if (DATE_ONLY_PATTERN.test(value)) {
    dateForFormatting(value);
    return value;
  }

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: LIMA_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(dateForFormatting(value));
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function formatLimaDate(value: string, options: Intl.DateTimeFormatOptions = { dateStyle: 'medium' }): string {
  return new Intl.DateTimeFormat('es-PE', { ...options, timeZone: LIMA_TIME_ZONE }).format(dateForFormatting(value));
}
