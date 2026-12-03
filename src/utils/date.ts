const DAY_KEYS = ['min', 'sen', 'sel', 'rab', 'kam', 'jum', 'sab'] as const;

export function toDateInputValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function dateFromInputValue(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;

  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return toDateInputValue(date) === value ? date : null;
}

export function getDayKey(date: Date): string {
  return DAY_KEYS[date.getDay()];
}

export function formatDateLabel(value: string): string {
  const date = dateFromInputValue(value);
  return date
    ? date.toLocaleDateString('id-ID', {
        weekday: 'long',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : 'Tanggal tidak valid';
}

export function getCountdownLabel(value: string, now = new Date()): string {
  const date = dateFromInputValue(value);
  if (!date) return 'Tanggal tidak valid';

  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const target = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const daysUntil = Math.round((target - today) / 86_400_000);
  if (daysUntil < 0) return `Lewat ${Math.abs(daysUntil)} hari`;
  if (daysUntil === 0) return 'Hari ini';
  return `H-${daysUntil}`;
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  result.setDate(result.getDate() + days);
  return result;
}
