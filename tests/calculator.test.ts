import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculate, divideUnits, formatMoney, parseAmount, parsePercentage } from '../src/calculator';
import { readPreferences } from '../src/preferences';
import { tipSummary } from '../src/tipSummary';

test('shared tip receipts preserve exact custom-percentage remainders and each person bill/tip/total', () => {
  const text = tipSummary({ billText: '10.01', percentage: 17.25, people: 3, currency: 'USD', digits: 2 });
  assert.equal(text, [
    'Tools, Please - Tip & split', 'Currency: USD', 'Receipt bill: $10.01',
    'Tip uses the full receipt bill; no tax exclusion.',
    'Tip (17.25%): $1.73', 'Total with tip: $11.74',
    'Equal split between 3 people:',
    'Person 1: bill $3.34 + tip $0.58 = pays $3.92',
    'Person 2: bill $3.34 + tip $0.58 = pays $3.92',
    'Person 3: bill $3.33 + tip $0.57 = pays $3.90',
    'Bill and tip are split separately. Leftover minor units go to the first people listed; all shares add up exactly.',
    'Receipt tax is not added again. No included service charge or gratuity is inferred; check your receipt before adding a tip.',
  ].join('\n'));
});

test('shared tips explicitly exclude entered receipt tax without adding it again, including zero and whole yen', () => {
  const taxed = tipSummary({ billText: '110', percentage: 15, people: 2, currency: 'USD', digits: 2, excludedTaxText: '10' });
  assert.match(taxed, /Receipt bill: \$110\.00\nReceipt tax excluded from tip: \$10\.00\nTip base: \$100\.00/);
  assert.match(taxed, /Tip \(15%\): \$15\.00\nTotal with tip: \$125\.00/);
  assert.match(taxed, /Person 1: bill \$55\.00 \+ tip \$7\.50 = pays \$62\.50/);
  const zero = tipSummary({ billText: '0', percentage: 0, people: 1, currency: 'GBP', digits: 2, excludedTaxText: '0' });
  assert.match(zero, /Receipt tax excluded from tip: £0\.00/);
  assert.match(zero, /Tip \(0%\): £0\.00\nTotal with tip: £0\.00/);
  assert.doesNotMatch(zero, /Equal split|Person 1/);
  const yen = tipSummary({ billText: '1001', percentage: 15, people: 2, currency: 'JPY', digits: 0 });
  assert.match(yen, /Tip \(15%\): ¥150\nTotal with tip: ¥1,151/);
  assert.match(yen, /Person 1: bill ¥501 \+ tip ¥75 = pays ¥576/);
  assert.match(yen, /Person 2: bill ¥500 \+ tip ¥75 = pays ¥575/);
  assert.match(yen, /Leftover yen/);
});

test('tip sharing refuses blank/invalid amounts, unknown/excessive receipt tax and invalid split inputs', () => {
  const input = { billText: '10', percentage: 15, people: 1, currency: 'USD', digits: 2 };
  for (const billText of ['', ' ', '-1', '1.234', '1000000']) {
    assert.throws(() => tipSummary({ ...input, billText }), /valid bill amount/);
  }
  for (const excludedTaxText of ['', ' ', '-1', '1.234']) {
    assert.throws(() => tipSummary({ ...input, excludedTaxText }), /actual receipt tax/);
  }
  assert.throws(() => tipSummary({ ...input, excludedTaxText: '10.01' }), /Tax cannot exceed/);
  for (const people of [0, 51, 1.5]) assert.throws(() => tipSummary({ ...input, people }), /Invalid people/);
  assert.throws(() => tipSummary({ ...input, percentage: NaN }), /Invalid percentage/);
  assert.throws(() => tipSummary({ ...input, digits: 3 }), /precision/);
});

test('first launch uses 15%, saved presets and custom percentages restore', () => {
  assert.equal(readPreferences(null).percentage, 15);
  assert.equal(readPreferences('{"percentage":20}').percentage, 20);
  assert.equal(readPreferences('{"percentage":17.25}').percentage, 17.25);
  assert.equal(readPreferences('{"percentage":0}').percentage, 0);
});

test('bad storage recovers without crashing or changing first-launch default', () => {
  for (const raw of ['bad JSON', 'null', '[]', '{"percentage":-2}', '{"percentage":101}', '{"percentage":"20"}']) {
    assert.equal(readPreferences(raw).percentage, 15);
  }
  assert.equal(readPreferences('{"region":"unknown"}').region, null);
});

test('changing country never overrides saved percentage', () => {
  assert.deepEqual(readPreferences('{"percentage":18,"region":"JP"}'), { percentage: 18, region: 'JP' });
});

test('currency input is converted to exact minor units and rejects malformed amounts', () => {
  assert.equal(parseAmount('32.45'), 3245);
  assert.equal(parseAmount('32,45'), 3245);
  assert.equal(parseAmount('.50'), 50);
  assert.equal(parseAmount('12.'), 1200);
  assert.equal(parseAmount(''), 0);
  for (const input of ['1.234', '-12', 'NaN', '12abc', '1.2.3', '1000000']) assert.equal(parseAmount(input), null);
  assert.equal(parseAmount('1200', 0), 1200);
  assert.equal(parseAmount('12.50', 0), null);
});

test('custom percentages support zero and decimals but reject invalid values', () => {
  assert.equal(parsePercentage('17.25'), 17.25);
  assert.equal(parsePercentage('0'), 0);
  assert.equal(parsePercentage('18,5'), 18.5);
  for (const input of ['', '-1', '101', 'abc', '12.345']) assert.equal(parsePercentage(input), null);
});

test('receipt tip and total at 15%', () => {
  const result = calculate(5000, 15);
  assert.equal(result.tip, 750);
  assert.equal(result.total, 5750);
  assert.deepEqual(result.shares, [{ bill: 5000, tip: 750, total: 5750 }]);
});

test('tax exclusion reduces only the tip base, not the bill total', () => {
  const result = calculate(11000, 15, 2, 1000);
  assert.equal(result.tip, 1500);
  assert.equal(result.total, 12500);
  assert.equal(result.base, 10000);
  assert.throws(() => calculate(100, 15, 1, 101));
});

test('penny-exact bill and tip splits always sum back to the receipt', () => {
  for (const people of [1, 2, 3, 7, 50]) {
    for (const amount of [0, 1, 99, 1001, 99999999]) {
      const result = calculate(amount, 17.25, people);
      assert.equal(result.shares.reduce((sum, share) => sum + share.bill, 0), amount);
      assert.equal(result.shares.reduce((sum, share) => sum + share.tip, 0), result.tip);
      assert.equal(result.shares.reduce((sum, share) => sum + share.total, 0), result.total);
      assert.ok(Math.max(...result.shares.map(share => share.total)) - Math.min(...result.shares.map(share => share.total)) <= 2);
    }
  }
});

test('invalid people and amounts cannot produce a misleading result', () => {
  for (const count of [0, -1, 1.5, 51]) assert.throws(() => divideUnits(100, count));
  assert.throws(() => calculate(-1, 15));
  assert.throws(() => calculate(100, Number.NaN));
});

test('whole yen and cents are formatted in the correct unit', () => {
  assert.equal(formatMoney(5750), '$57.50');
  assert.equal(formatMoney(1150, 'JPY', 0), '\u00a51,150');
});