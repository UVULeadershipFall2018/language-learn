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
