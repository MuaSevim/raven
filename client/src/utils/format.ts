/** Shared display formatting. One source of truth for currencies and dates. */

export const CURRENCIES = [
  { code: 'TRY', symbol: '₺', name: 'Turkish Lira' },
  { code: 'USD', symbol: '$', name: 'US Dollar' },
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'GBP', symbol: '£', name: 'British Pound' },
  { code: 'SEK', symbol: 'kr', name: 'Swedish Krona' },
] as const;

export function getCurrencySymbol(code?: string | null): string {
  return CURRENCIES.find((c) => c.code === code)?.symbol ?? '$';
}

/** "Dec 10" */
export function formatDate(value: string | Date): string {
  return new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** "Dec 10, 2026" */
export function formatDateWithYear(value: string | Date): string {
  return new Date(value).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
