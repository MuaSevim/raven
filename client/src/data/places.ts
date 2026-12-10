import { CURATED_CITIES } from './cities';
import { normalizeText } from '../utils/text';

export interface Place {
  country: string;
  /** Empty string means "any city in this country". */
  city: string;
}

export const placeLabel = (p: Place) => (p.city ? `${p.city}, ${p.country}` : p.country);

/** Turkey first (pilot market), then alphabetical. */
export const COUNTRIES: string[] = Object.keys(CURATED_CITIES).sort((a, b) =>
  a === 'Turkey' ? -1 : b === 'Turkey' ? 1 : a.localeCompare(b),
);

export const citiesOf = (country: string): string[] => CURATED_CITIES[country] ?? [];

export const filterByQuery = (items: string[], query: string): string[] => {
  const q = normalizeText(query);
  if (!q) return items;
  const starts = items.filter((i) => normalizeText(i).startsWith(q));
  const contains = items.filter((i) => !normalizeText(i).startsWith(q) && normalizeText(i).includes(q));
  return [...starts, ...contains];
};
