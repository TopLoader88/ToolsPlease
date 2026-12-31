import assert from 'node:assert/strict';
import { test } from 'node:test';
import { estimatePay } from '../src/payEstimate';
import { createWeek } from '../src/savedWeeks';

const settings = { ...createWeek(0).pay, enabled: true, rate: '20' };

test('pay uses net minutes, explicit zero rates and half-up minor-unit rounding', () => {
  assert.equal(estimatePay([480, 450], settings).units, 31000);
  assert.equal(estimatePay([60], { ...settings, rate: '0' }).units, 0);
  assert.equal(estimatePay([30], { ...settings, rate: '0.01' }).units, 1);
  assert.equal(estimatePay([30], { ...settings, currency: 'JPY', rate: '101' }).units, 51);
});

test('daily and weekly premiums never double-count the same minutes', () => {
  const result = estimatePay([600, 600, 600, 600, 600, 300], {
    ...settings, daily: true, dailyHours: '8', dailyMultiplier: '1.5',
    weekly: true, weeklyHours: '40', weeklyMultiplier: '2',
  });
  assert.equal(result.regular, 2400);
  assert.equal(result.daily, 600);
  assert.equal(result.weekly, 300);
  assert.equal(result.units, 130000);
  assert.equal(result.regular + result.daily + result.weekly, 3300);
});

test('weekly-only overtime and exact thresholds work without default legal rules', () => {
  const weekly = { ...settings, weekly: true, weeklyHours: '40', weeklyMultiplier: '1.5' };
  assert.equal(estimatePay([480, 480, 480, 480, 480], weekly).weekly, 0);
  assert.equal(estimatePay([480, 480, 480, 480, 481], weekly).weekly, 1);
  assert.equal(estimatePay([481], { ...settings, daily: true, dailyHours: '8', dailyMultiplier: '1.5' }).daily, 1);
  assert.equal(estimatePay([600], settings).daily, 0);
});

test('pay rejects blank rates, invalid thresholds, missing multipliers and invalid days', () => {
  for (const patch of [
    { rate: '' }, { currency: 'BAD' }, { daily: true, dailyHours: '', dailyMultiplier: '1.5' },
    { daily: true, dailyHours: '0', dailyMultiplier: '1.5' },
    { daily: true, dailyHours: '8.02', dailyMultiplier: '1.5' },
    { weekly: true, weeklyHours: '40', weeklyMultiplier: '' },
    { weekly: true, weeklyHours: '40', weeklyMultiplier: '0.5' },
  ]) assert.throws(() => estimatePay([480], { ...settings, ...patch }));
  assert.throws(() => estimatePay([1441], settings));
});
