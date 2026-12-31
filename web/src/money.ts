const fmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

/** 1250 → "$12.50", -300 → "-$3.00" */
export const formatMoney = (cents: number) => fmt.format(cents / 100);

/**
 * Parse what a parent types ("12", "12.5", "$12.50", "1,234.50") into a positive number of cents.
 * Returns null for empty, zero, negative, non-numeric or more than 2 decimals.
 */
export function parseAmount(input: string): number | null {
  const s = input.trim().replace(/^\$/, '').replace(/,/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(s) && !/^\.\d{1,2}$/.test(s)) return null;
  const [whole, frac = ''] = s.split('.');
  const cents = Number(whole || '0') * 100 + Number(frac.padEnd(2, '0'));
  return cents > 0 && Number.isSafeInteger(cents) ? cents : null;
}

/** 100 → "+$1.00", -300 → "-$3.00" (always shows the sign). */
export const signedMoney = (cents: number) => (cents > 0 ? '+' : '') + formatMoney(cents);

const pad = (n: number) => String(n).padStart(2, '0');

/** Today's date on this device as "YYYY-MM-DD" (the value format of <input type="date">). */
export function todayLocal(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** "2026-12-24" → ISO time at local noon that day, so it shows as that date in this timezone. */
export function localDateToIso(date: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12);
  return Number.isNaN(d.getTime()) || todayLocal(d) !== date ? null : d.toISOString();
}
