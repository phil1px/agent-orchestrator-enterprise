"use client";

import { createTheme, type PaletteMode, type Theme } from "@mui/material/styles";

// Brand palette is identical in both modes - it's the surface, divider, and
// text tokens that change. This factory returns a fully-themed MUI Theme for
// the chosen mode so the rest of the app can stay mode-agnostic.

export type AppThemeMode = "light" | "dark" | "system";

// Concrete surface tones, indexed by PaletteMode. Picked to match Modernize's
// look in both modes - zinc-950 dark surface, Modernize's #F4F7FA in light.
const surface = {
  dark: {
    default: "#09090B",
    paper: "#18181B",
    drawer: "#0A0A0C",
    appBar: "rgba(9,9,11,0.85)",
    cardBg: "rgba(24,24,27,0.6)",
    modalBg: "#0B0B0E",
    nestedPanel: "rgba(255,255,255,0.04)",
    nestedPanelSubtle: "rgba(255,255,255,0.02)",
    divider: "#27272A",
    flowNodeBg: "rgba(24, 24, 27, 0.8)",
    flowFrame: "rgba(24, 24, 27, 0.4)",
    flowBorder: "#27272a",
    flowHandle: "#3f3f46",
    flowEdge: "#3f3f46",
    flowEdgeActive: "#60a5fa",
    text: { primary: "#FAFAFA", secondary: "#A1A1AA" },
  },
  light: {
    default: "#F4F7FA",
    paper: "#FFFFFF",
    drawer: "#FFFFFF",
    appBar: "rgba(255,255,255,0.9)",
    cardBg: "#FFFFFF",
    modalBg: "#FFFFFF",
    nestedPanel: "rgba(0,0,0,0.03)",
    nestedPanelSubtle: "rgba(0,0,0,0.015)",
    divider: "#E5EAEF",
    flowNodeBg: "rgba(255,255,255,0.95)",
    flowFrame: "rgba(244,247,250,0.6)",
    flowBorder: "#E5EAEF",
    flowHandle: "#CFD4DA",
    flowEdge: "#CFD4DA",
    flowEdgeActive: "#4570EA",
    text: { primary: "#2A3547", secondary: "#5A6A85" },
  },
} as const;

export function createAppTheme(mode: PaletteMode): Theme {
  const s = surface[mode];
  return createTheme({
    palette: {
      mode,
      primary: {
        main: "#5D87FF",
        light: "#85A4FF",
        dark: "#4570EA",
        contrastText: "#ffffff",
      },
      secondary: {
        main: "#49BEFF",
        light: "#80D2FF",
        dark: "#23AFDB",
        contrastText: "#ffffff",
      },
      success: {
        main: "#13DEB9",
        light: "#5BE9CF",
        dark: "#02B3A9",
        contrastText: "#000000",
      },
      info: {
        main: "#539BFF",
        light: "#8BBBFF",
        dark: "#1682D4",
        contrastText: "#ffffff",
      },
      warning: {
        main: "#FFAE1F",
        light: "#FFD27A",
        dark: "#AE8E59",
        contrastText: "#000000",
      },
      error: {
        main: "#FA896B",
        light: "#FDB6A0",
        dark: "#F3704D",
        contrastText: "#ffffff",
      },
      background: {
        default: s.default,
        paper: s.paper,
      },
      divider: s.divider,
      text: s.text,
      action: {
        hover: "rgba(93,135,255,0.08)",
        selected: "rgba(93,135,255,0.16)",
      },
    },
    typography: {
      fontFamily: [
        "var(--font-geist-sans)",
        "-apple-system",
        "BlinkMacSystemFont",
        "Segoe UI",
        "Roboto",
        "sans-serif",
      ].join(","),
      h1: { fontWeight: 700 },
      h2: { fontWeight: 700 },
      h3: { fontWeight: 600 },
      h4: { fontWeight: 600 },
      h5: { fontWeight: 600 },
      h6: { fontWeight: 600, fontSize: "1rem" },
      body2: { fontSize: "0.875rem" },
      button: { textTransform: "none", fontWeight: 600 },
    },
    shape: {
      borderRadius: 8,
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: {
            backgroundColor: s.default,
            color: s.text.primary,
          },
          "*": {
            scrollbarWidth: "thin",
            scrollbarColor:
              mode === "dark"
                ? "rgba(161,161,170,0.35) transparent"
                : "rgba(90,106,133,0.35) transparent",
          },
          "*::-webkit-scrollbar": { width: 8, height: 8 },
          "*::-webkit-scrollbar-track": { background: "transparent" },
          "*::-webkit-scrollbar-thumb": {
            backgroundColor:
              mode === "dark" ? "rgba(161,161,170,0.28)" : "rgba(90,106,133,0.28)",
            borderRadius: 8,
            border: "2px solid transparent",
            backgroundClip: "padding-box",
          },
          "*::-webkit-scrollbar-thumb:hover": {
            backgroundColor:
              mode === "dark" ? "rgba(161,161,170,0.55)" : "rgba(90,106,133,0.55)",
          },
          "*::-webkit-scrollbar-corner": { background: "transparent" },
        },
      },
      MuiAppBar: {
        defaultProps: {
          elevation: 0,
          color: "transparent",
        },
        styleOverrides: {
          root: {
            backgroundColor: s.appBar,
            backdropFilter: "blur(8px)",
            borderBottom: `1px solid ${s.divider}`,
            color: s.text.primary,
          },
        },
      },
      MuiDrawer: {
        styleOverrides: {
          paper: {
            backgroundColor: s.drawer,
            borderRight: `1px solid ${s.divider}`,
          },
        },
      },
      MuiCard: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
          root: {
            backgroundColor: s.cardBg,
            border: `1px solid ${s.divider}`,
            borderRadius: 10,
          },
        },
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: { borderRadius: 8 },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: { fontWeight: 500 },
        },
      },
      MuiListItemButton: {
        styleOverrides: {
          root: {
            borderRadius: 8,
            "&.Mui-selected": {
              backgroundColor: "rgba(93,135,255,0.18)",
              "&:hover": { backgroundColor: "rgba(93,135,255,0.24)" },
            },
          },
        },
      },
    },
  });
}

// Exposed for components that need to read surface tokens directly (React Flow
// nodes, ApprovalModal). Read via `surfaceTokens(theme.palette.mode)` at render
// time so they automatically flip with the active theme.
export function surfaceTokens(mode: PaletteMode) {
  return surface[mode];
}

// Default exports for callers that want a static theme (legacy compatibility).
export const darkTheme = createAppTheme("dark");
export const lightTheme = createAppTheme("light");
