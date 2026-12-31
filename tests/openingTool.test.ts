import assert from 'node:assert/strict';
import { test } from 'node:test';
import { initialOpeningSettings, readOpeningSettings } from '../src/openingTool';

test('opening preferences retain explicit tools or last-used choice and reject corrupt saved settings', () => {
  assert.deepEqual(initialOpeningSettings(), { opening: 'tip', last: 'tip' });
  for (const opening of ['tip', 'time', 'currency', 'last']) {
    assert.deepEqual(readOpeningSettings(JSON.stringify({ opening, last: 'currency' })), { opening, last: 'currency' });
  }
  for (const value of [null, {}, 'time', { opening: 'time' }, { opening: 'unknown', last: 'tip' },
    { opening: 'last', last: 'last' }, { opening: {}, last: 'tip' }]) {
    assert.throws(() => readOpeningSettings(JSON.stringify(value)), /Invalid opening/);
  }
});
