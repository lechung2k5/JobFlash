import React, { createContext, useContext, useState } from 'react';
import { Platform, useColorScheme } from 'react-native';

export type ThemeMode = 'light' | 'dark' | 'system';

export interface ThemeColors {
    primary: string;
    primaryContainer: string;
    onPrimary: string;
    primaryFixed: string;

    secondary: string;
    secondaryContainer: string;
    onSecondary: string;
    secondaryFixed: string;

    tertiary: string;

    background: string;
    surface: string;
    surfaceDim: string;
    surfaceContainerLow: string;
    surfaceContainer: string;
    surfaceContainerHigh: string;

    onSurface: string;
    onSurfaceVariant: string;
    outline: string;
    outlineVariant: string;

    card: string;
    border: string;
    text: string;
    textSecondary: string;
    textTertiary: string;
    placeholder: string;

    success: string;
    warning: string;
    error: string;
}

export const LIGHT_COLORS: ThemeColors = {
    primary: '#2563eb',
    primaryContainer: '#38bdf8',
    onPrimary: '#ffffff',
    primaryFixed: '#dbeafe',

    secondary: '#0284c7',
    secondaryContainer: '#38bdf8',
    onSecondary: '#ffffff',
    secondaryFixed: '#e0f2fe',

    tertiary: '#4f46e5',

    background: '#eef4ff',
    surface: 'rgba(255, 255, 255, 0.74)',
    surfaceDim: 'rgba(226, 232, 240, 0.7)',
    surfaceContainerLow: 'rgba(255, 255, 255, 0.56)',
    surfaceContainer: 'rgba(255, 255, 255, 0.62)',
    surfaceContainerHigh: 'rgba(219, 234, 254, 0.75)',

    onSurface: '#0f172a',
    onSurfaceVariant: '#334155',
    outline: '#64748b',
    outlineVariant: 'rgba(148, 163, 184, 0.35)',

    card: 'rgba(255, 255, 255, 0.76)',
    border: 'rgba(100, 116, 139, 0.35)',
    text: '#0f172a',
    textSecondary: '#475569',
    textTertiary: '#94a3b8',
    placeholder: '#94a3b8',

    success: '#10b981',
    warning: '#f59e0b',
    error: '#ef4444',
};

export const DARK_COLORS: ThemeColors = {
    primary: '#38bdf8',
    primaryContainer: '#2563eb',
    onPrimary: '#ffffff',
    primaryFixed: '#0c2348',

    secondary: '#38bdf8',
    secondaryContainer: '#0284c7',
    onSecondary: '#ffffff',
    secondaryFixed: '#082f49',

    tertiary: '#818cf8',

    background: '#050814',
    surface: 'rgba(255, 255, 255, 0.065)',
    surfaceDim: 'rgba(9, 14, 28, 0.72)',
    surfaceContainerLow: 'rgba(255, 255, 255, 0.045)',
    surfaceContainer: 'rgba(255, 255, 255, 0.085)',
    surfaceContainerHigh: 'rgba(255, 255, 255, 0.14)',

    onSurface: '#f8fafc',
    onSurfaceVariant: '#cbd5e1',
    outline: '#64748b',
    outlineVariant: 'rgba(255, 255, 255, 0.14)',

    card: 'rgba(19, 26, 46, 0.64)',
    border: 'rgba(255, 255, 255, 0.24)',
    text: '#f8fafc',
    textSecondary: '#cbd5e1',
    textTertiary: '#94a3b8',
    placeholder: '#64748b',

    success: '#10b981',
    warning: '#f59e0b',
    error: '#ef4444',
};

export const GRADIENTS = {
    electric: ['#0284c7', '#2563eb', '#4f46e5'] as const,
    primary: ['#0ea5e9', '#2563eb'] as const,
    worker: ['#0ea5e9', '#2563eb', '#4338ca'] as const,
    cardGlassLight: ['rgba(255, 255, 255, 0.86)', 'rgba(255, 255, 255, 0.58)'] as const,
    cardGlassDark: ['rgba(255, 255, 255, 0.09)', 'rgba(15, 23, 42, 0.55)'] as const,
    success: ['#059669', '#10b981'] as const,
};

export const getLiquidGlassStyle = (isDark: boolean) => ({
    backgroundColor: isDark ? 'rgba(255, 255, 255, 0.065)' : 'rgba(255, 255, 255, 0.72)',
    borderWidth: 1,
    borderColor: isDark ? 'rgba(255, 255, 255, 0.22)' : 'rgba(100, 116, 139, 0.32)',
    ...(Platform.OS === 'web'
        ? {
              backdropFilter: 'blur(26px) saturate(185%)',
              WebkitBackdropFilter: 'blur(26px) saturate(185%)',
              boxShadow: isDark
                  ? 'inset 0 1px 0 rgba(255,255,255,0.2), 0 12px 32px rgba(0,0,0,0.45)'
                  : 'inset 0 1px 0 rgba(255,255,255,0.95), 0 10px 30px rgba(37,99,235,0.08)',
          }
        : {}),
});

export const SHADOWS = {
    soft: {
        shadowColor: '#0f172a',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 6,
        elevation: Platform.OS === 'android' ? 0 : 2,
    },
    electricGlow: {
        shadowColor: '#2563eb',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.3,
        shadowRadius: 16,
        elevation: 8,
    },
    card: {
        shadowColor: '#1d4ed8',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 12,
        elevation: Platform.OS === 'android' ? 0 : 3,
    },
    floating: {
        shadowColor: '#0f172a',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.15,
        shadowRadius: 20,
        elevation: Platform.OS === 'android' ? 0 : 10,
    },
};

export const THEME = {
    colors: LIGHT_COLORS,
    gradients: GRADIENTS,
    shadows: SHADOWS,
};

// React Context & Provider for Theme
interface ThemeContextType {
    mode: ThemeMode;
    isDark: boolean;
    colors: ThemeColors;
    gradients: typeof GRADIENTS;
    shadows: typeof SHADOWS;
    setThemeMode: (mode: ThemeMode) => void;
    toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType>({
    mode: 'light',
    isDark: false,
    colors: LIGHT_COLORS,
    gradients: GRADIENTS,
    shadows: SHADOWS,
    setThemeMode: () => {},
    toggleTheme: () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const systemColorScheme = useColorScheme();
    const [mode, setMode] = useState<ThemeMode>('light');

    const isDark = mode === 'system' ? systemColorScheme === 'dark' : mode === 'dark';
    const colors = isDark ? DARK_COLORS : LIGHT_COLORS;

    const toggleTheme = () => {
        setMode((prev) => (prev === 'light' ? 'dark' : 'light'));
    };

    return React.createElement(
        ThemeContext.Provider,
        {
            value: {
                mode,
                isDark,
                colors,
                gradients: GRADIENTS,
                shadows: SHADOWS,
                setThemeMode: setMode,
                toggleTheme,
            },
        },
        children
    );
};

export const useAppTheme = () => useContext(ThemeContext);
