import { describe, expect, it } from 'vitest';
import { formatMoney, parseAmount, signedMoney } from './money';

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
