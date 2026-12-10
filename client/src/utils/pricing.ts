/**
 * Price guidance per currency. Ranges are defined in EUR and scaled by an
 * approximate rate, so the slider means the same thing in every currency
 * (a 12 EUR delivery is about 600 TRY). Rates are rough on purpose:
 * they only size the slider and suggestion; the sender sets the real price.
 * Update RATE_PER_EUR occasionally; nothing else depends on it.
 */

export const DEFAULT_CURRENCY = 'TRY';

const RATE_PER_EUR: Record<string, number> = { EUR: 1, USD: 1.1, GBP: 0.85, SEK: 11, TRY: 50 };
const STEP: Record<string, number> = { EUR: 1, USD: 1, GBP: 1, SEK: 10, TRY: 50 };

export type PriceScope = 'domestic' | 'international';

/** EUR-denominated guidance. Domestic ~ a bus/flight favour inside one country; international ~ carrying across a border. */
const SCOPE: Record<PriceScope, { min: number; max: number; base: number; perKg: number }> = {
  domestic: { min: 3, max: 50, base: 4, perKg: 1.2 }, // 1 kg ≈ ₺260, 5 kg ≈ ₺500
  international: { min: 10, max: 200, base: 12, perKg: 6 }, // 1 kg ≈ ₺900, 5 kg ≈ ₺2,100
};

export interface PriceRule {
  min: number;
  max: number;
  step: number;
}

const roundTo = (value: number, step: number) => Math.round(value / step) * step;

export function priceRule(currency: string, scope: PriceScope = 'international'): PriceRule {
  const rate = RATE_PER_EUR[currency] ?? 1;
  const step = STEP[currency] ?? 1;
  return { min: roundTo(SCOPE[scope].min * rate, step), max: roundTo(SCOPE[scope].max * rate, step), step };
}

export const scopeOf = (originCountry: string, destCountry: string): PriceScope =>
  originCountry && originCountry === destCountry ? 'domestic' : 'international';

export function clampPrice(value: number, currency: string, scope: PriceScope = 'international'): number {
  const { min, max, step } = priceRule(currency, scope);
  return Math.min(max, Math.max(min, roundTo(value, step)));
}

export function toKg(weight: string | number, unit: 'kg' | 'lb' | 'g'): number {
  const n = typeof weight === 'number' ? weight : parseFloat(weight);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return unit === 'g' ? n / 1000 : unit === 'lb' ? n * 0.45359237 : n;
}

/** A fair starting price: base fee plus a per-kg amount, clamped to the range. */
export function suggestPrice(weightKg: number, currency: string, scope: PriceScope = 'international'): number {
  const rate = RATE_PER_EUR[currency] ?? 1;
  const { base, perKg } = SCOPE[scope];
  return clampPrice((base + perKg * Math.max(weightKg, 0)) * rate, currency, scope);
}

/** Keep the same value when the sender switches currency. */
export function convertPrice(price: number, from: string, to: string, scope: PriceScope = 'international'): number {
  const eur = price / (RATE_PER_EUR[from] ?? 1);
  return clampPrice(eur * (RATE_PER_EUR[to] ?? 1), to, scope);
}
