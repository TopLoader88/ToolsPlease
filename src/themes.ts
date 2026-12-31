export const calculatorThemes = {
  tip: {
    title: 'Tip, please.',
    icon: 'percent',
    accent: '#146D4D',
    surface: '#E6F3EB',
    background: '#F3F6F4',
    border: '#DCE4DF',
  },
  time: {
    title: 'Hours, please.',
    icon: 'clock',
    accent: '#713AA6',
    surface: '#F1E8FA',
    background: '#F7F3FA',
    border: '#E2D8EC',
  },
  currency: {
    title: 'Currency, Converter.',
    icon: 'dollar-sign',
    accent: '#205FA8',
    surface: '#E7F0FC',
    background: '#F2F6FC',
    border: '#D6E2F0',
  },
} as const;

export type CalculatorMode = keyof typeof calculatorThemes;
export interface CalculatorTheme {
  title: string;
  icon: 'percent' | 'clock' | 'dollar-sign';
  accent: string;
  surface: string;
  background: string;
  border: string;
  dark?: boolean;
}

export function appColors(dark = false) {
  return dark ? {
    ink: '#EDF2EF', muted: '#B3BFB8', paper: '#171D1A', background: '#101512',
    green: '#86D8AE', mint: '#203D2D', line: '#46554C', pink: '#452831', error: '#FFA4B1', onAccent: '#101819',
  } : {
    ink: '#202624', muted: '#606B65', paper: '#FFFFFF', background: '#F3F6F4',
    green: '#146D4D', mint: '#E6F3EB', line: '#DCE4DF', pink: '#F9EBEF', error: '#AD3545', onAccent: '#FFFFFF',
  };
}

export function getThemes(dark: boolean): Record<CalculatorMode, CalculatorTheme> {
  if (!dark) return calculatorThemes;
  return {
    tip: { ...calculatorThemes.tip, dark, accent: '#86D8AE', surface: '#203D2D', background: '#101C15', border: '#465D4F' },
    time: { ...calculatorThemes.time, dark, accent: '#D3AEFA', surface: '#362441', background: '#1C1424', border: '#665071' },
    currency: { ...calculatorThemes.currency, dark, accent: '#9CCAFF', surface: '#20364F', background: '#101D2C', border: '#49637E' },
  };
}
