import React, { createContext, useContext, useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';

// ── Shared Colors ────────────────────────────────────────────────────────────
const SharedColors = {
  primary:       '#1a237e',   // IUG deep navy blue
  primaryLight:  '#3949ab',
  primaryDark:   '#0d1642',
  accent:        '#ffd600',   // IUG gold/yellow
  accentLight:   '#fff176',
  brandBlue:     '#1565c0',
  brandGreen:    '#2e7d32',
  brandOrange:   '#fb8c00',
  brandYellow:   '#ffd600',
  
  success:       '#00c853',
  warning:       '#ff9800',
  danger:        '#f44336',
  info:          '#2196f3',
  
  status: {
    pending:     { bg: '#fff3e0', text: '#e65100' },
    in_progress: { bg: '#e3f2fd', text: '#0d47a1' },
    resolved:    { bg: '#e8f5e9', text: '#1b5e20' },
    rejected:    { bg: '#fce4ec', text: '#880e4f' },
  },

  dept: [
    '#5c6bc0','#26a69a','#ef5350','#ab47bc',
    '#66bb6a','#ffa726','#42a5f5','#ec407a',
  ],
};

// ── Light Theme ──────────────────────────────────────────────────────────────
export const LightColors = {
  ...SharedColors,
  isDark:        false,
  bg:            '#f0f2f8',
  card:          '#ffffff',
  border:        '#e0e4f0',
  inputBg:       '#f5f7ff',
  brandLight:    '#e3f2fd',

  text:          '#1a1f36',
  textSecondary: '#6b7280',
  textLight:     '#9ca3af',
  textOnPrimary: '#ffffff',
  skeletonBg:    '#e1e9ee',
  skeletonHighlight: '#f2f8fc',
};

// ── Dark Theme ───────────────────────────────────────────────────────────────
export const DarkColors = {
  ...SharedColors,
  isDark:        true,
  bg:            '#121212',
  card:          '#1e1e1e',
  border:        '#333333',
  inputBg:       '#2c2c2c',
  brandLight:    '#1a2a40',

  text:          '#e0e0e0',
  textSecondary: '#a0a0a0',
  textLight:     '#7a7a7a',
  textOnPrimary: '#ffffff',
  skeletonBg:    '#2c2c2c',
  skeletonHighlight: '#3a3a3a',
};

// Fallback for screens not yet refactored to useTheme
export const Colors = LightColors;

export type ThemeColors = typeof LightColors;

export const Typography = {
  fontFamily: 'System',
  sizes: { xs:11, sm:13, base:15, md:16, lg:18, xl:22, xxl:28, hero:36 },
  weights: { regular:'400' as const, medium:'500' as const, semibold:'600' as const, bold:'700' as const, black:'900' as const },
};

export const Spacing = {
  xs:4, sm:8, md:12, base:16, lg:20, xl:24, xxl:32, xxxl:48,
};

export const Radius = {
  sm:6, md:10, lg:16, xl:24, full:999,
};

export const Shadow = {
  sm:  { shadowColor:'#1a237e', shadowOffset:{width:0,height:2}, shadowOpacity:0.08, shadowRadius:4,  elevation:2 },
  md:  { shadowColor:'#1a237e', shadowOffset:{width:0,height:4}, shadowOpacity:0.12, shadowRadius:8,  elevation:4 },
  lg:  { shadowColor:'#1a237e', shadowOffset:{width:0,height:8}, shadowOpacity:0.16, shadowRadius:16, elevation:8 },
};

// ── Theme Provider & Hook ────────────────────────────────────────────────────
interface ThemeContextType {
  colors: ThemeColors;
  isDark: boolean;
}

const ThemeContext = createContext<ThemeContextType>({
  colors: LightColors,
  isDark: false,
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const colorScheme = useColorScheme();
  const [isDark, setIsDark] = useState(colorScheme === 'dark');

  useEffect(() => {
    setIsDark(colorScheme === 'dark');
  }, [colorScheme]);

  const colors = isDark ? DarkColors : LightColors;

  return (
    <ThemeContext.Provider value={{ colors, isDark }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
