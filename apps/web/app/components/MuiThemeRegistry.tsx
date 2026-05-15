"use client";

import { AppRouterCacheProvider } from "@mui/material-nextjs/v15-appRouter";
import { ThemeProvider } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";
import { theme } from "../../lib/theme";

/**
 * Boots the Emotion cache for the App Router and applies the dark MUI theme.
 * Wraps every protected route via `(app)/layout.tsx`.
 *
 * App-Router-specific bits are imported from @mui/material-nextjs/v15-appRouter
 * (the v7 package still ships the v15 adapter — Next 16 is wire-compatible).
 */
export default function MuiThemeRegistry({ children }: { children: React.ReactNode }) {
  return (
    <AppRouterCacheProvider options={{ enableCssLayer: true }}>
      <ThemeProvider theme={theme} defaultMode="dark">
        <CssBaseline />
        {children}
      </ThemeProvider>
    </AppRouterCacheProvider>
  );
}
