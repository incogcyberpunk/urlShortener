import React, { createContext, useContext, useEffect, useState } from "react";
import { ThemeName, ThemeMode, THEMES, getTheme, isValidTheme, isValidMode, getDefaultModeForTheme } from "@/lib/themes";

interface ThemeContextType {
  theme: ThemeName;
  mode: ThemeMode;
  setTheme: (theme: ThemeName) => void;
  setMode: (mode: ThemeMode) => void;
  switchable: boolean;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

interface ThemeProviderProps {
  children: React.ReactNode;
  defaultTheme?: ThemeName;
  switchable?: boolean;
}

export function ThemeProvider({
  children,
  defaultTheme = "tokyo",
  switchable = false,
}: ThemeProviderProps) {
  const [theme, setThemeState] = useState<ThemeName>(() => {
    if (switchable) {
      const stored = localStorage.getItem("snipurl-theme");
      return isValidTheme(stored || "") ? (stored as ThemeName) : defaultTheme;
    }
    return defaultTheme;
  });

  const [mode, setModeState] = useState<ThemeMode>(() => {
    if (switchable) {
      const stored = localStorage.getItem("snipurl-mode");
      const themeObj = getTheme(theme);
      return isValidMode(themeObj, stored || "") ? (stored as ThemeMode) : getDefaultModeForTheme(themeObj);
    }
    const themeObj = getTheme(defaultTheme);
    return getDefaultModeForTheme(themeObj);
  });

  // Apply theme and mode to DOM
  useEffect(() => {
    const root = document.documentElement;
    const themeObj = getTheme(theme);
    const colors = themeObj.colors[mode] || themeObj.colors.dark;

    // Remove all theme classes
    root.classList.remove("dark");

    // Apply mode class
    if (mode === "dark") {
      root.classList.add("dark");
    }

    // Apply color tokens
    Object.entries(colors).forEach(([key, value]) => {
      root.style.setProperty(key, value);
    });

    if (switchable) {
      localStorage.setItem("snipurl-theme", theme);
      localStorage.setItem("snipurl-mode", mode);
    }
  }, [theme, mode, switchable]);

  const setTheme = (newTheme: ThemeName) => {
    if (switchable) {
      setThemeState(newTheme);
      // Auto-adjust mode if new theme doesn't support current mode
      const themeObj = getTheme(newTheme);
      if (!isValidMode(themeObj, mode)) {
        setModeState(getDefaultModeForTheme(themeObj));
      }
    }
  };

  const setMode = (newMode: ThemeMode) => {
    if (switchable) {
      const themeObj = getTheme(theme);
      if (isValidMode(themeObj, newMode)) {
        setModeState(newMode);
      }
    }
  };

  return (
    <ThemeContext.Provider value={{ theme, mode, setTheme, setMode, switchable }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within ThemeProvider");
  }
  return context;
}
