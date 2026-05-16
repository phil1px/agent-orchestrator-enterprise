"use client";

import { createTheme } from "@mui/material/styles";

// Dark theme inspired by the Modernize Next.js Free template, with the
// existing zinc-950 surface that matches the workflow graph + agent stream.
// Light-mode toggle can be added later by swapping `mode` and the surface tones.
export const theme = createTheme({
  palette: {
    mode: "dark",
    primary: {
      main:    "#5D87FF",
      light:   "#85A4FF",
      dark:    "#4570EA",
      contrastText: "#ffffff",
    },
    secondary: {
      main:    "#49BEFF",
      light:   "#80D2FF",
      dark:    "#23AFDB",
      contrastText: "#ffffff",
    },
    success: {
      main:    "#13DEB9",
      light:   "#5BE9CF",
      dark:    "#02B3A9",
      contrastText: "#000000",
    },
    info: {
      main:    "#539BFF",
      light:   "#8BBBFF",
      dark:    "#1682D4",
      contrastText: "#ffffff",
    },
    warning: {
      main:    "#FFAE1F",
      light:   "#FFD27A",
      dark:    "#AE8E59",
      contrastText: "#000000",
    },
    error: {
      main:    "#FA896B",
      light:   "#FDB6A0",
      dark:    "#F3704D",
      contrastText: "#ffffff",
    },
    background: {
      default: "#09090B",  // matches existing zinc-950
      paper:   "#18181B",  // zinc-900
    },
    divider:   "#27272A",   // zinc-800
    text: {
      primary:   "#FAFAFA",
      secondary: "#A1A1AA",
    },
    action: {
      hover:    "rgba(93,135,255,0.08)",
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
          backgroundColor: "#09090B",
          color: "#FAFAFA",
        },
        // Thin, dark-theme-friendly scrollbars everywhere. WebKit pseudo-elements
        // for Chromium/Safari; scrollbar-width/-color for Firefox.
        "*": {
          scrollbarWidth: "thin",
          scrollbarColor: "rgba(161,161,170,0.35) transparent",
        },
        "*::-webkit-scrollbar": {
          width: 8,
          height: 8,
        },
        "*::-webkit-scrollbar-track": {
          background: "transparent",
        },
        "*::-webkit-scrollbar-thumb": {
          backgroundColor: "rgba(161,161,170,0.28)",
          borderRadius: 8,
          border: "2px solid transparent",
          backgroundClip: "padding-box",
        },
        "*::-webkit-scrollbar-thumb:hover": {
          backgroundColor: "rgba(161,161,170,0.55)",
        },
        "*::-webkit-scrollbar-corner": {
          background: "transparent",
        },
      },
    },
    MuiAppBar: {
      defaultProps: {
        elevation: 0,
        color: "transparent",
      },
      styleOverrides: {
        root: {
          backgroundColor: "rgba(9,9,11,0.85)",
          backdropFilter: "blur(8px)",
          borderBottom: "1px solid #27272A",
        },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: {
          backgroundColor: "#0A0A0C",
          borderRight: "1px solid #27272A",
        },
      },
    },
    MuiCard: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: {
          backgroundColor: "rgba(24,24,27,0.6)",
          border: "1px solid #27272A",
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
