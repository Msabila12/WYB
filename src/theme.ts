import { createContext, useContext } from 'react';
import { Platform } from 'react-native';

/** react-native-web draws a browser focus ring on inputs; our containers already show focus. */
export const noOutline = (Platform.OS === 'web' ? { outlineStyle: 'none', outlineWidth: 0 } : {}) as object;

export const brand = '#CC4E0C';
export const light = {
  mode: 'light' as const,
  bg: '#FFFBF5', card: '#FFFFFF', soft: '#FDEBDD', text: '#2A1E17', sub: '#6F6258',
  border: '#EFE4D8', input: '#F5EFE8', brand, onBrand: '#FFFFFF', danger: '#C0392B', ok: '#2E9E5B', warn: '#D98A00',
};
export type Palette = Omit<typeof light, 'mode'> & { mode: 'light' | 'dark' };
export const dark: Palette = {
  mode: 'dark',
  bg: '#14110F', card: '#1F1A17', soft: '#3A2418', text: '#F6EEE7', sub: '#A69A90', border: '#2D2622',
  input: '#2A231F', brand, onBrand: '#FFFFFF', danger: '#E5675A', ok: '#4CC488', warn: '#F0B13C',
};
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
export const radius = { sm: 10, md: 14, lg: 20, pill: 999 };

export const ThemeContext = createContext<{ c: Palette; toggle: () => void }>({ c: light, toggle: () => {} });
export const useTheme = () => useContext(ThemeContext);
