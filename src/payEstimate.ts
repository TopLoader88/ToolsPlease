import { parseAmount } from './calculator';
import type { PaySettings } from './savedWeeks';
import { currencies } from './currencyConversion';

function threshold(text: string, maximum: number) {
  if (!/^(?:\d{1,3}(?:\.\d{1,2})?|\.\d{1,2})$/.test(text.trim())) throw new Error('Enter an overtime threshold in hours.');
  const hundredths = Math.round(Number(text) * 100);
  if (hundredths <= 0 || hundredths > maximum * 100 || hundredths * 60 % 100 !== 0) {
    throw new Error(`Overtime thresholds must be whole minutes, greater than zero and at most ${maximum} hours.`);
  }
  return hundredths * 60 / 100;
}

function multiplier(text: string) {
  if (!/^\d{1,2}(?:\.\d{1,2})?$/.test(text.trim()) || Number(text) < 1 || Number(text) > 10) {
    throw new Error('Enter each enabled overtime multiplier from 1 to 10 (up to two decimals).');
  }
  return Math.round(Number(text) * 100);
}

export function estimatePay(minutes: number[], settings: PaySettings) {
  if (minutes.length < 1 || minutes.length > 7 || minutes.some(value => !Number.isInteger(value) || value < 0 || value > 1440)) {
    throw new Error('Enter valid daily hours before estimating pay.');
  }
  const currency = currencies.find(item => item.code === settings.currency);
  if (!currency) throw new Error('Choose a supported pay currency.');
  const rate = settings.rate.trim() ? parseAmount(settings.rate, currency.digits) : null;
  if (rate === null) throw new Error('Enter an hourly rate in the selected currency, including zero if applicable.');
  const dailyThreshold = settings.daily ? threshold(settings.dailyHours, 24) : 1440;
  const weeklyThreshold = settings.weekly ? threshold(settings.weeklyHours, 168) : 10080;
  const dailyMultiplier = settings.daily ? multiplier(settings.dailyMultiplier) : 100;
  const weeklyMultiplier = settings.weekly ? multiplier(settings.weeklyMultiplier) : 100;
  const total = minutes.reduce((sum, value) => sum + value, 0);
  const daily = minutes.reduce((sum, value) => sum + Math.max(0, value - dailyThreshold), 0);
  // Minutes already paid as daily overtime do not also count toward weekly overtime.
  const weekly = Math.max(0, total - daily - weeklyThreshold);
  const regular = total - daily - weekly;
  const weighted = BigInt(regular) * 100n + BigInt(daily) * BigInt(dailyMultiplier) + BigInt(weekly) * BigInt(weeklyMultiplier);
  const units = Number((BigInt(rate) * weighted + 3000n) / 6000n);
  return { regular, daily, weekly, units, currency: currency.code, digits: currency.digits };
}
