/**
 * Theme Definitions for Snipurl
 * 4 themes × light/dark support
 */

export type ThemeName = 'default' | 'catppuccin' | 'gruvbox' | 'tokyo';
export type ThemeMode = 'light' | 'dark';

export interface Theme {
  name: ThemeName;
  label: string;
  modes: ThemeMode[];
  colors: {
    light?: Record<string, string>;
    dark: Record<string, string>;
  };
}

export const THEMES: Record<ThemeName, Theme> = {
  default: {
    name: 'default',
    label: 'Default',
    modes: ['light', 'dark'],
    colors: {
      light: {
        '--background': 'oklch(1 0 0)',
        '--foreground': 'oklch(0.235 0.015 65)',
        '--primary': 'oklch(0.623 0.214 259.815)',
        '--primary-foreground': 'oklch(1 0 0)',
        '--card': 'oklch(0.98 0.001 286.375)',
        '--border': 'oklch(0.92 0.004 286.32)',
        '--accent': 'oklch(0.967 0.001 286.375)',
        '--accent-foreground': 'oklch(0.141 0.005 285.823)',
        '--muted': 'oklch(0.967 0.001 286.375)',
        '--muted-foreground': 'oklch(0.552 0.016 285.938)',
      },
      dark: {
        '--background': 'oklch(0.141 0.005 285.823)',
        '--foreground': 'oklch(0.85 0.005 65)',
        '--primary': 'oklch(0.623 0.214 259.815)',
        '--primary-foreground': 'oklch(1 0 0)',
        '--card': 'oklch(0.21 0.006 285.885)',
        '--border': 'oklch(1 0 0 / 10%)',
        '--accent': 'oklch(0.274 0.006 286.033)',
        '--accent-foreground': 'oklch(0.92 0.005 65)',
        '--muted': 'oklch(0.274 0.006 286.033)',
        '--muted-foreground': 'oklch(0.705 0.015 286.067)',
      },
    },
  },

  catppuccin: {
    name: 'catppuccin',
    label: 'Catppuccin Mocha',
    modes: ['dark'],
    colors: {
      dark: {
        '--background': 'oklch(0.15 0.01 260)',
        '--foreground': 'oklch(0.93 0.01 65)',
        '--primary': 'oklch(0.70 0.20 280)',
        '--primary-foreground': 'oklch(0.15 0.01 260)',
        '--card': 'oklch(0.22 0.01 260)',
        '--border': 'oklch(0.70 0.20 280 / 0.2)',
        '--accent': 'oklch(0.75 0.18 40)',
        '--accent-foreground': 'oklch(0.15 0.01 260)',
        '--muted': 'oklch(0.30 0.01 260)',
        '--muted-foreground': 'oklch(0.70 0.01 65)',
      },
    },
  },

  gruvbox: {
    name: 'gruvbox',
    label: 'Gruvbox Material',
    modes: ['light', 'dark'],
    colors: {
      light: {
        '--background': 'oklch(0.95 0.01 65)',
        '--foreground': 'oklch(0.25 0.02 65)',
        '--primary': 'oklch(0.55 0.18 30)',
        '--primary-foreground': 'oklch(0.95 0.01 65)',
        '--card': 'oklch(0.92 0.01 65)',
        '--border': 'oklch(0.85 0.02 65)',
        '--accent': 'oklch(0.60 0.15 140)',
        '--accent-foreground': 'oklch(0.25 0.02 65)',
        '--muted': 'oklch(0.88 0.01 65)',
        '--muted-foreground': 'oklch(0.50 0.02 65)',
      },
      dark: {
        '--background': 'oklch(0.20 0.01 65)',
        '--foreground': 'oklch(0.90 0.01 65)',
        '--primary': 'oklch(0.65 0.18 30)',
        '--primary-foreground': 'oklch(0.20 0.01 65)',
        '--card': 'oklch(0.25 0.01 65)',
        '--border': 'oklch(0.35 0.01 65)',
        '--accent': 'oklch(0.70 0.15 140)',
        '--accent-foreground': 'oklch(0.20 0.01 65)',
        '--muted': 'oklch(0.35 0.01 65)',
        '--muted-foreground': 'oklch(0.70 0.01 65)',
      },
    },
  },

  tokyo: {
    name: 'tokyo',
    label: 'Tokyo Night',
    modes: ['dark'],
    colors: {
      dark: {
        '--background': 'oklch(0.12 0.01 265)',
        '--foreground': 'oklch(0.92 0.01 65)',
        '--primary': 'oklch(0.65 0.25 200)',
        '--primary-foreground': 'oklch(0.12 0.01 265)',
        '--card': 'oklch(0.18 0.02 265)',
        '--border': 'oklch(0.65 0.25 200 / 0.2)',
        '--accent': 'oklch(0.60 0.20 320)',
        '--accent-foreground': 'oklch(0.92 0.01 65)',
        '--muted': 'oklch(0.25 0.02 265)',
        '--muted-foreground': 'oklch(0.70 0.01 65)',
      },
    },
  },
};

export const THEME_NAMES = Object.keys(THEMES) as ThemeName[];

export function getTheme(name: ThemeName): Theme {
  return THEMES[name];
}

export function isValidTheme(name: string): name is ThemeName {
  return name in THEMES;
}

export function isValidMode(theme: Theme, mode: string): mode is ThemeMode {
  return theme.modes.includes(mode as ThemeMode);
}

export function getDefaultModeForTheme(theme: Theme): ThemeMode {
  return theme.modes[0];
}
