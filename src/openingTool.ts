import type { CalculatorMode } from './themes';

export type OpeningTool = CalculatorMode | 'last';
export interface OpeningSettings {
  opening: OpeningTool;
  last: CalculatorMode;
}

export const initialOpeningSettings = (): OpeningSettings => ({ opening: 'tip', last: 'tip' });

export function readOpeningSettings(raw: string): OpeningSettings {
  const value: unknown = JSON.parse(raw);
  if (typeof value !== 'object' || value === null || !('opening' in value) || !('last' in value)) {
    throw new Error('Invalid opening tool setting.');
  }
  const { opening, last } = value;
  if ((opening !== 'tip' && opening !== 'time' && opening !== 'currency' && opening !== 'last')
    || (last !== 'tip' && last !== 'time' && last !== 'currency')) throw new Error('Invalid opening tool setting.');
  return { opening, last };
}
