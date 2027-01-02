import { createContext, useContext, useState, useEffect, useMemo, useCallback } from "react";
import {
  THEMES,
  THEME_ORDER,
  DEFAULT_THEME_ID,
  THEME_STORAGE_KEY,
  getNextThemeId,
  getInitialThemeId,
  getTheme,
} from "../themes";

export const ThemeContext = createContext(null);

export const getGlass = (theme) => ({
  background: theme.glassBg,
  border: `1px solid ${theme.border}`,
  boxShadow: theme.glassCardShadow,
});

export function ThemeProvider({ children }) {
  const [themeId, setThemeId] = useState(getInitialThemeId);
  const theme = getTheme(themeId);
  const glass = useMemo(() => getGlass(theme), [theme]);

  const cycleTheme = useCallback(() => {
    setThemeId((prev) => getNextThemeId(prev));
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme.id);
    document.documentElement.style.colorScheme = theme.mode;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme.id);
    } catch {
      // ignore storage errors
    }
  }, [theme.id, theme.mode]);

  const value = useMemo(
    () => ({
      theme,
      themeId: theme.id,
      setThemeId,
      glass,
      cycleTheme,
    }),
    [theme, glass, cycleTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    const fallback = getTheme(DEFAULT_THEME_ID);
    return {
      theme: fallback,
      themeId: fallback.id,
      setThemeId: () => {},
      glass: getGlass(fallback),
      cycleTheme: () => {},
    };
  }
  return ctx;
}

export {
  THEMES,
  THEME_ORDER,
  DEFAULT_THEME_ID,
  THEME_STORAGE_KEY,
  getNextThemeId,
  getInitialThemeId,
  getTheme,
};
