import { formatMoney, parseAmount } from './calculator';
import { convertCurrency, type Currency } from './currencyConversion';
import { rateIsOutdated, type CachedRate } from './rateCache';

export type ConversionSource =
  | { kind: 'same' }
  | { kind: 'manual'; text: string }
  | { kind: 'online' | 'saved'; rate: CachedRate };

export function currencySummary(from: Currency, to: Currency, amountText: string,
  source: ConversionSource, now = Date.now()) {
  const amount = parseAmount(amountText, from.digits);
  if (!amountText.trim() || amount === null) throw new Error('Enter an amount before sharing a conversion.');
  if ((from.code === to.code) !== (source.kind === 'same')) {
    throw new Error('Choose a rate for the current currency pair before sharing.');
  }
  if ((source.kind === 'online' || source.kind === 'saved')
    && (source.rate.base !== from.code || source.rate.quote !== to.code)) {
    throw new Error('The rate does not match the current currency pair.');
  }
  const text = source.kind === 'same' ? '1' : source.kind === 'manual' ? source.text : source.rate.text;
  const converted = convertCurrency(amount, from.digits, to.digits, text);
  const lines = [
    'Tools, Please - Currency conversion',
    `${formatMoney(amount, from.code, from.digits)} (${from.code}) = ${formatMoney(converted, to.code, to.digits)} (${to.code})`,
    `Rate: 1 ${from.code} = ${text.trim().replace(',', '.')} ${to.code}`,
  ];
  if (source.kind === 'same') lines.push('Same currency; no exchange rate needed.');
  else if (source.kind === 'manual') lines.push('Source: manually entered rate, not a verified quote.');
  else {
    lines.push(`Source: Frankfurter daily reference${source.kind === 'saved' ? ' (saved rate, not a fresh quote)' : ''}.`,
      `Reference date: ${source.rate.date}`, `Fetched: ${source.rate.fetchedAt}`);
    if (rateIsOutdated(source.rate, now)) lines.push(
      'Outdated reference: the rate date or last fetch is over 24 hours old, or the device clock differs. Refresh when online.');
  }
  lines.push("Rounded to the destination currency's minor unit. Estimate excludes fees and bank markups.");
  return lines.join('\n');
}
