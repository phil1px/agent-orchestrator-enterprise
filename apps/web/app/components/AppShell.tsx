"use client";

import { useEffect, useState } from "react";
import {
  AppBar,
  Box,
  Drawer,
  Stack,
  Toolbar,
  Typography,
  useMediaQuery,
  IconButton,
  type Theme,
} from "@mui/material";
import Image from "next/image";
import MenuIcon from "@mui/icons-material/Menu";
import CircleIcon from "@mui/icons-material/Circle";
import LightModeIcon from "@mui/icons-material/LightMode";
import DarkModeIcon from "@mui/icons-material/DarkMode";
import Tooltip from "@mui/material/Tooltip";
import SidebarNav from "./SidebarNav";
import { useThemeMode } from "./ThemeModeProvider";
import UserMenu from "./UserMenu";
import { api } from "../../lib/api";

const DRAWER_WIDTH = 260;

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [healthy, setHealthy] = useState<boolean | null>(null);
  const upLg = useMediaQuery((t: Theme) => t.breakpoints.up("lg"));
  const { resolvedMode, toggle } = useThemeMode();
  // Mount-gate to dodge Dark Reader / Grammarly hydration mismatches -
  // they inject CSS variables onto MuiPaper before React hydrates.
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  // API health badge in the AppBar - same poll as the old sidebar
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        await api.health();
        if (alive) setHealthy(true);
      } catch {
        if (alive) setHealthy(false);
      }
    };
    tick();
    const id = setInterval(tick, 4000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  const drawerContent = (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%" }}>
      {/* Spacer that mirrors the AppBar height so nav items start below it */}
      <Toolbar sx={{ minHeight: 64 }} />
      <Box sx={{ borderBottom: "1px solid", borderColor: "divider" }} />
      <SidebarNav />
    </Box>
  );

  const brand = (
    <Stack direction="row" alignItems="center" spacing={1.25} sx={{ minWidth: 0 }}>
      <Box
        sx={{
          position: "relative",
          width: 36,
          height: 36,
          borderRadius: 1.25,
          overflow: "hidden",
          flexShrink: 0,
        }}
      >
        <Image
          src="/agent.png"
          alt="AgentOrch"
          fill
          sizes="36px"
          style={{ objectFit: "contain" }}
          priority
        />
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="body2" fontWeight={700} sx={{ lineHeight: 1.2, color: "text.primary" }}>
          AgentOrch
        </Typography>
        <Typography variant="caption" sx={{ color: "text.secondary" }} noWrap>
          Meridian Structural
        </Typography>
      </Box>
    </Stack>
  );

  if (!mounted) {
    // SSR placeholder - same overall dimensions so layout doesn't shift on mount.
    return <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }} aria-hidden />;
  }

  return (
    <Box sx={{ display: "flex", minHeight: "100vh", bgcolor: "background.default" }}>
      {/* AppBar - full width, sits above the Drawer */}
      <AppBar position="fixed" sx={{ zIndex: (t) => t.zIndex.drawer + 1 }}>
        <Toolbar sx={{ gap: 1.5, minHeight: 64 }}>
          <IconButton
            edge="start"
            color="inherit"
            onClick={() => setMobileOpen((v) => !v)}
            sx={{ display: { lg: "none" } }}
            aria-label="Toggle navigation"
          >
            <MenuIcon />
          </IconButton>

          {/* Brand on the left - same width band as the drawer below */}
          <Box sx={{ width: { lg: DRAWER_WIDTH - 32 }, flexShrink: 0 }}>{brand}</Box>

          {/* Spacer pushes status + user menu to the right */}
          <Box sx={{ flex: 1 }} />

          <Stack
            direction="row"
            alignItems="center"
            spacing={0.75}
            sx={{
              px: 1.5,
              py: 0.5,
              borderRadius: 999,
              bgcolor: healthy === false ? "error.dark" : healthy ? "success.dark" : "action.hover",
              color: "common.white",
              opacity: 0.9,
            }}
          >
            <CircleIcon sx={{ fontSize: 8 }} />
            <Typography variant="caption" sx={{ fontWeight: 600 }}>
              {healthy === false ? "API offline" : healthy ? "API online" : "Connecting…"}
            </Typography>
          </Stack>

          <Tooltip
            title={resolvedMode === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            <IconButton
              onClick={toggle}
              color="inherit"
              aria-label="Toggle color mode"
              size="small"
            >
              {resolvedMode === "dark" ? (
                <LightModeIcon fontSize="small" />
              ) : (
                <DarkModeIcon fontSize="small" />
              )}
            </IconButton>
          </Tooltip>

          <UserMenu />
        </Toolbar>
      </AppBar>

      {/* Persistent Drawer on desktop, temporary on mobile */}
      <Box
        component="nav"
        sx={{ width: { lg: DRAWER_WIDTH }, flexShrink: { lg: 0 } }}
        aria-label="Sidebar navigation"
      >
        {upLg ? (
          <Drawer
            variant="permanent"
            open
            sx={{
              "& .MuiDrawer-paper": {
                width: DRAWER_WIDTH,
                boxSizing: "border-box",
              },
            }}
          >
            {drawerContent}
          </Drawer>
        ) : (
          <Drawer
            variant="temporary"
            open={mobileOpen}
            onClose={() => setMobileOpen(false)}
            ModalProps={{ keepMounted: true }}
            sx={{
              "& .MuiDrawer-paper": {
                width: DRAWER_WIDTH,
                boxSizing: "border-box",
              },
            }}
          >
            {drawerContent}
          </Drawer>
        )}
      </Box>

      {/* Content area - explicit 100vh so existing pages using h-full / h-screen
          inherit a real pixel height through the chain. */}
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          minWidth: 0,
          width: { lg: `calc(100% - ${DRAWER_WIDTH}px)` },
          height: "100vh",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <Toolbar />
        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            height: "100%",
            display: "flex",
            flexDirection: "column",
          }}
        >
          {children}
        </Box>
      </Box>
    </Box>
  );
}
