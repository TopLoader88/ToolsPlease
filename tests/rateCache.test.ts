import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rateIsOutdated, readRateCache } from '../src/rateCache';

const rate = { base: 'USD', quote: 'EUR', text: '0.95', date: '2026-12-30', fetchedAt: '2026-12-30T12:00:00Z' };

test('cached reference restores only a supported exact pair, validated rate and dates', () => {
  assert.deepEqual(readRateCache(JSON.stringify(rate)), rate);
  assert.equal(readRateCache('null'), null);
  for (const patch of [{ base: 'BAD' }, { quote: 'USD' }, { text: '0' }, { date: '2026-02-30' }, { fetchedAt: 'invalid' }]) {
    assert.throws(() => readRateCache(JSON.stringify({ ...rate, ...patch })));
  }
});

test('outdated warning considers both reference and fetch age, including clock differences', () => {
  assert.equal(rateIsOutdated(rate, Date.parse('2026-12-30T18:00:00Z')), false);
  assert.equal(rateIsOutdated(rate, Date.parse('2026-12-31T12:00:01Z')), true);
  assert.equal(rateIsOutdated({ ...rate, date: '2026-12-28' }, Date.parse('2026-12-30T18:00:00Z')), true);
  assert.equal(rateIsOutdated(rate, Date.parse('2026-12-29T18:00:00Z')), true);
});
