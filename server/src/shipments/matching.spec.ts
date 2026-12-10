import { normalizePlace, rankShipments, scoreShipment, windowCoverage, Rankable } from './matching';

const now = new Date('2026-12-10T12:00:00Z');
const day = (n: number) => new Date(now.getTime() + n * 86_400_000);

const base: Rankable = {
  originCountry: 'Turkey',
  originCity: 'Istanbul',
  destCountry: 'Spain',
  destCity: 'Madrid',
  dateStart: day(0),
  dateEnd: day(20),
  price: 50,
  createdAt: now,
  sender: { verificationStatus: 'unverified' },
};

describe('normalizePlace', () => {
  it('ignores case, accents and Turkish dotless i', () => {
    expect(normalizePlace('İstanbul')).toBe('istanbul');
    expect(normalizePlace('ISTANBUL')).toBe('istanbul');
    expect(normalizePlace('Málaga')).toBe('malaga');
    expect(normalizePlace(undefined)).toBe('');
  });
});

describe('windowCoverage', () => {
  const trip = { from: day(5), to: day(10) };
  it('is 0 without a trip window or without overlap', () => {
    expect(windowCoverage({}, base)).toBe(0);
    expect(windowCoverage(trip, { dateStart: day(30), dateEnd: day(40) })).toBe(0);
  });
  it('is 1 when the shipment window fully covers the trip', () => {
    expect(windowCoverage(trip, base)).toBe(1);
  });
  it('is partial for a partial overlap', () => {
    const c = windowCoverage(trip, { dateStart: day(8), dateEnd: day(30) });
    expect(c).toBeGreaterThan(0);
    expect(c).toBeLessThan(1);
  });
});

describe('scoreShipment', () => {
  const ctx = { maxPrice: 50, now };
  it('prefers the exact destination city over only the country', () => {
    const exact = scoreShipment(base, { destCountry: 'Spain', destCity: 'Madrid' }, ctx);
    const country = scoreShipment(
      { ...base, destCity: 'Barcelona' },
      { destCountry: 'Spain', destCity: 'Madrid' },
      ctx,
    );
    expect(exact).toBeGreaterThan(country);
  });
  it('rewards verified senders', () => {
    const verified = scoreShipment({ ...base, sender: { verificationStatus: 'verified' } }, {}, ctx);
    expect(verified).toBeGreaterThan(scoreShipment(base, {}, ctx));
  });
  it('decays with age', () => {
    const old = scoreShipment({ ...base, createdAt: day(-30) }, {}, ctx);
    expect(old).toBeLessThan(scoreShipment(base, {}, ctx));
  });
  it('never exceeds 100', () => {
    const s = scoreShipment(
      { ...base, sender: { verificationStatus: 'verified' } },
      {
        originCountry: 'Turkey', originCity: 'İstanbul', destCountry: 'Spain', destCity: 'Madrid',
        from: day(1), to: day(5),
      },
      ctx,
    );
    expect(s).toBeLessThanOrEqual(100);
    expect(s).toBeGreaterThan(90);
  });
});

describe('rankShipments', () => {
  it('puts the best route match first and does not mutate the input', () => {
    const a = { ...base, id: 'a', destCity: 'Barcelona' };
    const b = { ...base, id: 'b' };
    const c = { ...base, id: 'c', destCountry: 'Italy', destCity: 'Rome' };
    const input = [a, c, b];
    const ranked = rankShipments(input, { destCountry: 'Spain', destCity: 'Madrid' }, now);
    expect(ranked.map((r) => r.id)).toEqual(['b', 'a', 'c']);
    expect(input.map((r) => r.id)).toEqual(['a', 'c', 'b']);
  });
  it('breaks ties by newest first', () => {
    const older = { ...base, id: 'older', createdAt: day(-1) };
    const newer = { ...base, id: 'newer', createdAt: day(-1) };
    newer.createdAt = new Date(older.createdAt.getTime() + 1000);
    // equal route; freshness differs by a hair, newer wins
    expect(rankShipments([older, newer], {}, now)[0].id).toBe('newer');
  });
  it('handles an empty list', () => {
    expect(rankShipments([], {}, now)).toEqual([]);
  });
});
