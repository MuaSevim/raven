import { CURATED_CITIES } from './cities';
import { normalizeText } from '../utils/text';

export interface Place {
  country: string;
  /** Empty string means "anywhere in this country". */
  city: string;
}

export const placeLabel = (p: Place) => (p.city ? `${p.city}, ${p.country}` : p.country);

const ALL: (Place & { key: string })[] = Object.entries(CURATED_CITIES).flatMap(([country, cities]) => [
  { country, city: '', key: normalizeText(country) },
  ...cities.map((city) => ({ country, city, key: normalizeText(`${city} ${country}`) })),
]);

/** Turkey first (pilot market), then alphabetical. Empty query returns the most likely picks. */
export function searchPlaces(query: string, limit = 40, cityOnly = false): Place[] {
  const q = normalizeText(query);
  if (!q) {
    return ALL.filter((p) => p.country === 'Turkey' && p.city).slice(0, 12).map(({ country, city }) => ({ country, city }));
  }
  const starts: Place[] = [];
  const contains: Place[] = [];
  for (const p of ALL) {
    if (cityOnly && !p.city) continue;
    const city = normalizeText(p.city || p.country);
    if (city.startsWith(q)) starts.push({ country: p.country, city: p.city });
    else if (p.key.includes(q)) contains.push({ country: p.country, city: p.city });
    if (starts.length >= limit) break;
  }
  return [...starts, ...contains].slice(0, limit);
}
