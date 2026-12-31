import { createContext, useContext, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { appColors, getThemes } from './themes';
import { useDeviceState } from './useDeviceState';

export type AppearanceMode = 'system' | 'light' | 'dark';

export function readAppearance(raw: string): AppearanceMode {
  const value: unknown = JSON.parse(raw);
  if (value !== 'system' && value !== 'light' && value !== 'dark') throw new Error('Invalid appearance setting.');
  return value;
}

const initialAppearance = (): AppearanceMode => 'system';
const AppearanceContext = createContext({
  mode: 'system' as AppearanceMode,
  dark: false,
  colors: appColors(false),
  themes: getThemes(false),
  change: (_mode: AppearanceMode) => {},
  error: '',
});

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const scheme = useColorScheme();
  const storage = useDeviceState('tools-please:appearance:v1', initialAppearance, readAppearance);
  const dark = storage.value === 'dark' || (storage.value === 'system' && scheme === 'dark');
  return <AppearanceContext.Provider value={{
    mode: storage.value, dark, colors: appColors(dark), themes: getThemes(dark),
    change: storage.update, error: storage.error,
  }}>{children}</AppearanceContext.Provider>;
}

export const useAppearance = () => useContext(AppearanceContext);
