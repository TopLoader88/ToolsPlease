import { calculate, formatMoney, parseAmount } from './calculator';

export function tipSummary({ billText, percentage, people, currency, digits, excludedTaxText }: {
  billText: string;
  percentage: number;
  people: number;
  currency: string;
  digits: number;
  excludedTaxText?: string;
}) {
  if (![0, 2].includes(digits)) throw new Error('Unsupported receipt currency precision.');
  const bill = parseAmount(billText, digits);
  if (!billText.trim() || bill === null) throw new Error('Enter a valid bill amount before sharing.');
  const tax = excludedTaxText === undefined ? 0 : parseAmount(excludedTaxText, digits);
  if (tax === null || (excludedTaxText !== undefined && !excludedTaxText.trim())) {
    throw new Error('Enter the actual receipt tax amount, including explicit zero, before sharing.');
  }
  if (tax > bill) throw new Error('Tax cannot exceed the bill.');
  const result = calculate(bill, percentage, people, tax);
  const money = (amount: number) => formatMoney(amount, currency, digits);
  const lines = ['Tools, Please - Tip & split', `Currency: ${currency}`, `Receipt bill: ${money(bill)}`];
  if (excludedTaxText !== undefined) {
    lines.push(`Receipt tax excluded from tip: ${money(tax)}`, `Tip base: ${money(result.base)}`);
  } else lines.push('Tip uses the full receipt bill; no tax exclusion.');
  lines.push(`Tip (${percentage}%): ${money(result.tip)}`, `Total with tip: ${money(result.total)}`);
  if (people > 1) {
    lines.push(`Equal split between ${people} people:`);
    result.shares.forEach((share, index) => lines.push(
      `Person ${index + 1}: bill ${money(share.bill)} + tip ${money(share.tip)} = pays ${money(share.total)}`));
    lines.push(`Bill and tip are split separately. Leftover ${digits === 0 ? 'yen' : 'minor units'} go to the first people listed; all shares add up exactly.`);
  }
  lines.push('Receipt tax is not added again. No included service charge or gratuity is inferred; check your receipt before adding a tip.');
  return lines.join('\n');
}
