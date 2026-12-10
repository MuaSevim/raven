/**
 * Price guidance per currency. Ranges are defined in EUR and scaled by an
 * approximate rate, so the slider means the same thing in every currency
 * (a 15-150 EUR delivery is about 750-7,500 TRY). Rates are rough on purpose:
 * they only size the slider and suggestion; the sender sets the real price.
 * Update RATE_PER_EUR occasionally; nothing else depends on it.
 */

export const DEFAULT_CURRENCY = 'TRY';

const RATE_PER_EUR: Record<string, number> = { EUR: 1, USD: 1.1, GBP: 0.85, SEK: 11, TRY: 50 };
const STEP: Record<string, number> = { EUR: 1, USD: 1, GBP: 1, SEK: 10, TRY: 50 };

const MIN_EUR = 15;
const MAX_EUR = 150;
const BASE_EUR = 20;
const PER_KG_EUR = 8;

export interface PriceRule {
  min: number;
  max: number;
  step: number;
}

const roundTo = (value: number, step: number) => Math.round(value / step) * step;

export function priceRule(currency: string): PriceRule {
  const rate = RATE_PER_EUR[currency] ?? 1;
  const step = STEP[currency] ?? 1;
  return { min: roundTo(MIN_EUR * rate, step), max: roundTo(MAX_EUR * rate, step), step };
}

export function clampPrice(value: number, currency: string): number {
  const { min, max, step } = priceRule(currency);
  return Math.min(max, Math.max(min, roundTo(value, step)));
}

export function toKg(weight: string | number, unit: 'kg' | 'lb' | 'g'): number {
  const n = typeof weight === 'number' ? weight : parseFloat(weight);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return unit === 'g' ? n / 1000 : unit === 'lb' ? n * 0.45359237 : n;
}

/** A fair starting price: base fee plus a per-kg amount, clamped to the range. */
export function suggestPrice(weightKg: number, currency: string): number {
  const rate = RATE_PER_EUR[currency] ?? 1;
  return clampPrice((BASE_EUR + PER_KG_EUR * Math.max(weightKg, 0)) * rate, currency);
}

/** Keep the same value when the sender switches currency. */
export function convertPrice(price: number, from: string, to: string): number {
  const eur = price / (RATE_PER_EUR[from] ?? 1);
  return clampPrice(eur * (RATE_PER_EUR[to] ?? 1), to);
}
