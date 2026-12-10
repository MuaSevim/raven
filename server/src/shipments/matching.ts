/**
 * Delivery matching: ranks open shipments for a traveler's trip.
 *
 * Pure functions (no I/O, `now` injected) so the ranking is deterministic and
 * unit-tested. The database does the hard filtering (open, not expired, same
 * countries, overlapping dates); this module orders what is left by relevance.
 *
 * Score is 0-100:
 *   route      60  destination city 20, destination country 15, origin city 15, origin country 10
 *   dates      15  how much of the traveler's window the sender's window covers
 *   payout     10  asking price relative to the best in the candidate set
 *   freshness   8  newer posts first, half-life one week
 *   trust       7  sender is verified
 */

export interface Trip {
  originCountry?: string;
  originCity?: string;
  destCountry?: string;
  destCity?: string;
  /** Traveler's availability window. */
  from?: Date;
  to?: Date;
}

export interface Rankable {
  originCountry: string;
  originCity: string;
  destCountry: string;
  destCity: string;
  dateStart: Date;
  dateEnd: Date;
  price: number;
  createdAt: Date;
  sender?: { verificationStatus?: string | null } | null;
}

export const SCORE_WEIGHTS = {
  destCity: 20,
  destCountry: 15,
  originCity: 15,
  originCountry: 10,
  dates: 15,
  payout: 10,
  freshness: 8,
  trust: 7,
} as const;

const DAY_MS = 86_400_000;

/** Lowercase, strip accents and punctuation: "İstanbul" == "istanbul". */
export function normalizePlace(value?: string | null): string {
  return (value ?? '')
    .toLocaleLowerCase('en-US')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .replace(/[^a-z0-9 ]/g, '')
    .trim();
}

function samePlace(a?: string | null, b?: string | null): boolean {
  const x = normalizePlace(a);
  const y = normalizePlace(b);
  return x.length > 0 && x === y;
}

/** Fraction (0-1) of the traveler's window covered by the shipment's window. */
export function windowCoverage(trip: Trip, s: Pick<Rankable, 'dateStart' | 'dateEnd'>): number {
  if (!trip.from || !trip.to) return 0;
  const start = Math.max(trip.from.getTime(), s.dateStart.getTime());
  const end = Math.min(trip.to.getTime(), s.dateEnd.getTime());
  if (end < start) return 0;
  const tripSpan = Math.max(trip.to.getTime() - trip.from.getTime(), DAY_MS);
  return Math.min((end - start + DAY_MS) / (tripSpan + DAY_MS), 1);
}

export function scoreShipment(
  s: Rankable,
  trip: Trip,
  context: { maxPrice: number; now: Date },
): number {
  const w = SCORE_WEIGHTS;
  let score = 0;

  if (samePlace(trip.destCity, s.destCity)) score += w.destCity;
  if (samePlace(trip.destCountry, s.destCountry)) score += w.destCountry;
  if (samePlace(trip.originCity, s.originCity)) score += w.originCity;
  if (samePlace(trip.originCountry, s.originCountry)) score += w.originCountry;

  score += w.dates * windowCoverage(trip, s);
  score += w.payout * (context.maxPrice > 0 ? Math.min(s.price / context.maxPrice, 1) : 0);

  const ageDays = Math.max((context.now.getTime() - s.createdAt.getTime()) / DAY_MS, 0);
  score += w.freshness * Math.pow(0.5, ageDays / 7);

  if (s.sender?.verificationStatus === 'verified') score += w.trust;

  return Math.round(score * 100) / 100;
}

/** Highest score first; ties broken by newest. Does not mutate the input. */
export function rankShipments<T extends Rankable>(
  items: readonly T[],
  trip: Trip,
  now: Date = new Date(),
): Array<T & { matchScore: number }> {
  const maxPrice = items.reduce((m, i) => Math.max(m, i.price), 0);
  return items
    .map((item) => ({ ...item, matchScore: scoreShipment(item, trip, { maxPrice, now }) }))
    .sort(
      (a, b) =>
        b.matchScore - a.matchScore || b.createdAt.getTime() - a.createdAt.getTime(),
    );
}
