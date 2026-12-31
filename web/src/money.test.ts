import { describe, expect, it } from 'vitest';
import { formatMoney, localDateToIso, parseAmount, signedMoney, todayLocal } from './money';

describe('formatMoney', () => {
  it('formats cents as dollars', () => {
    expect(formatMoney(1250)).toBe('$12.50');
    expect(formatMoney(0)).toBe('$0.00');
    expect(formatMoney(-300)).toBe('-$3.00');
    expect(formatMoney(123456)).toBe('$1,234.56');
  });
});

describe('parseAmount', () => {
  it('accepts common inputs', () => {
    expect(parseAmount('12')).toBe(1200);
    expect(parseAmount('12.5')).toBe(1250);
    expect(parseAmount('12.50')).toBe(1250);
    expect(parseAmount('$12.50')).toBe(1250);
    expect(parseAmount(' 1,234.50 ')).toBe(123450);
    expect(parseAmount('.75')).toBe(75);
    expect(parseAmount('0.05')).toBe(5);
  });
  it('rejects bad input', () => {
    for (const bad of ['', '0', '0.00', '-5', 'abc', '12.345', '1.2.3', '$', '.']) expect(parseAmount(bad)).toBeNull();
  });
});

describe('signedMoney', () => {
  it('always shows the sign', () => {
    expect(signedMoney(100)).toBe('+$1.00');
    expect(signedMoney(-300)).toBe('-$3.00');
  });
});

describe('dates', () => {
  it('todayLocal formats the local date', () => {
    expect(todayLocal(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
  });
  it('localDateToIso round-trips to the same local day', () => {
    const iso = localDateToIso('2026-12-24')!;
    expect(todayLocal(new Date(iso))).toBe('2026-12-24');
    expect(new Date(iso).getHours()).toBe(12);
  });
  it('rejects invalid dates', () => {
    for (const bad of ['', '2026-13-01', '2026-02-30', '12/24/2026']) expect(localDateToIso(bad)).toBeNull();
  });
});
