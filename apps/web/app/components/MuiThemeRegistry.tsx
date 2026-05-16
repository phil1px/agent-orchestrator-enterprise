"use client";

import { useMemo } from "react";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v15-appRouter";
import { ThemeProvider } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";
import { createAppTheme } from "../../lib/theme";
import { ThemeModeProvider, useThemeMode } from "./ThemeModeProvider";

/**
 * Boots the Emotion cache for the App Router and applies whichever MUI theme
 * matches the user's current `ThemeModeProvider` selection.
 *
 * App-Router-specific bits are imported from @mui/material-nextjs/v15-appRouter
 * (the v7 package still ships the v15 adapter - Next 16 is wire-compatible).
 */
function ThemedTree({ children }: { children: React.ReactNode }) {
  const { resolvedMode } = useThemeMode();
  const theme = useMemo(() => createAppTheme(resolvedMode), [resolvedMode]);
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {children}
    </ThemeProvider>
  );
}

export default function MuiThemeRegistry({ children }: { children: React.ReactNode }) {
  return (
    <AppRouterCacheProvider options={{ enableCssLayer: true }}>
      <ThemeModeProvider>
        <ThemedTree>{children}</ThemedTree>
      </ThemeModeProvider>
    </AppRouterCacheProvider>
  );
}
