import { currencies, parseExchangeRate } from './currencyConversion';

export interface CachedRate {
  base: string;
  quote: string;
  text: string;
  date: string;
  fetchedAt: string;
}

export const initialRateCache = (): CachedRate | null => null;

export function readRateCache(raw: string): CachedRate | null {
  const value: unknown = JSON.parse(raw);
  if (value === null) return null;
  if (typeof value !== 'object'
    || !('base' in value) || !currencies.some(currency => currency.code === value.base)
    || !('quote' in value) || !currencies.some(currency => currency.code === value.quote) || value.base === value.quote
    || !('text' in value) || typeof value.text !== 'string' || parseExchangeRate(value.text) === null
    || !('date' in value) || typeof value.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.date)
    || !Number.isFinite(Date.parse(value.date)) || new Date(value.date).toISOString().slice(0, 10) !== value.date
    || !('fetchedAt' in value) || typeof value.fetchedAt !== 'string' || !Number.isFinite(Date.parse(value.fetchedAt))) {
    throw new Error('Invalid saved exchange rate.');
  }
  return { base: String(value.base), quote: String(value.quote), text: value.text, date: value.date, fetchedAt: value.fetchedAt };
}

export function rateIsOutdated(rate: Pick<CachedRate, 'date' | 'fetchedAt'>, now = Date.now()) {
  const fetched = Date.parse(rate.fetchedAt);
  const reference = Date.parse(`${rate.date}T00:00:00Z`);
  return now - fetched > 86400000 || now - reference > 86400000 || fetched > now || reference > now;
}
