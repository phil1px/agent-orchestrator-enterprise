"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { PaletteMode } from "@mui/material/styles";
import type { AppThemeMode } from "../../lib/theme";

const STORAGE_KEY = "agentorch:theme-mode";

interface ThemeModeContextValue {
  mode: AppThemeMode; // user preference: "light" | "dark" | "system"
  resolvedMode: PaletteMode; // what's actually applied right now
  setMode: (m: AppThemeMode) => void;
  toggle: () => void; // light ↔ dark (skips "system")
}

const ThemeModeContext = createContext<ThemeModeContextValue | null>(null);

function readStoredMode(): AppThemeMode {
  if (typeof window === "undefined") return "dark";
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored === "light" || stored === "dark" || stored === "system") return stored;
  return "dark";
}

function readSystemPref(): PaletteMode {
  if (typeof window === "undefined") return "dark";
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export function ThemeModeProvider({ children }: { children: React.ReactNode }) {
  // Start with "dark" on SSR; client effect re-reads localStorage on mount.
  const [mode, setModeState] = useState<AppThemeMode>("dark");
  const [systemMode, setSystemMode] = useState<PaletteMode>("dark");

  // Hydrate from localStorage + matchMedia on mount.
  useEffect(() => {
    setModeState(readStoredMode());
    setSystemMode(readSystemPref());
  }, []);

  // Track system preference changes if the user picked "system".
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: light)");
    const handler = () => setSystemMode(mq.matches ? "light" : "dark");
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  const setMode = useCallback((m: AppThemeMode) => {
    setModeState(m);
    try {
      window.localStorage.setItem(STORAGE_KEY, m);
    } catch {
      // ignore quota / privacy errors
    }
  }, []);

  const resolvedMode: PaletteMode = mode === "system" ? systemMode : mode;

  const toggle = useCallback(() => {
    setMode(resolvedMode === "dark" ? "light" : "dark");
  }, [resolvedMode, setMode]);

  const value = useMemo<ThemeModeContextValue>(
    () => ({ mode, resolvedMode, setMode, toggle }),
    [mode, resolvedMode, setMode, toggle],
  );

  return <ThemeModeContext.Provider value={value}>{children}</ThemeModeContext.Provider>;
}

export function useThemeMode(): ThemeModeContextValue {
  const ctx = useContext(ThemeModeContext);
  if (!ctx) {
    throw new Error("useThemeMode must be used within ThemeModeProvider");
  }
  return ctx;
}
