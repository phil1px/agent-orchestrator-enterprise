"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Box,
  Chip,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
} from "@mui/material";
import DashboardIcon from "@mui/icons-material/SpaceDashboard";
import ListAltIcon from "@mui/icons-material/ChecklistRtl";
import ReceiptIcon from "@mui/icons-material/ReceiptLong";
import HistoryIcon from "@mui/icons-material/History";
import BusinessIcon from "@mui/icons-material/Business";
import SmartToyIcon from "@mui/icons-material/SmartToy";
import GavelIcon from "@mui/icons-material/Gavel";
import SettingsIcon from "@mui/icons-material/SettingsOutlined";
import { api } from "../../lib/api";

interface NavItem {
  href: string;
  label: string;
  icon: typeof DashboardIcon;
}

const NAV_PRIMARY: NavItem[] = [
  { href: "/dashboard",   label: "Dashboard",   icon: DashboardIcon },
  { href: "/queue",       label: "Queue",       icon: ListAltIcon },
  { href: "/new-invoice", label: "New invoice", icon: ReceiptIcon },
  { href: "/audit",       label: "Audit Log",   icon: HistoryIcon },
  { href: "/vendors",     label: "Vendors",     icon: BusinessIcon },
  { href: "/agents",      label: "Agents",      icon: SmartToyIcon },
  { href: "/policies",    label: "Policies",    icon: GavelIcon },
];

const NAV_SECONDARY: NavItem[] = [
  { href: "/settings", label: "Settings", icon: SettingsIcon },
];

export default function SidebarNav() {
  const pathname = usePathname();
  const [awaitingCount, setAwaitingCount] = useState(0);

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const tasks = await api.listTasks();
        if (!alive) return;
        setAwaitingCount(tasks.filter((t) => t.status === "awaiting_approval").length);
      } catch {
        /* sidebar is decorative — silent on poll failure */
      }
    };
    tick();
    const id = setInterval(tick, 2000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href + "/");

  const renderItem = (item: NavItem) => {
    const Icon = item.icon;
    const active = isActive(item.href);
    const showBadge = item.href === "/queue" && awaitingCount > 0;
    return (
      <ListItem key={item.href} disablePadding sx={{ px: 1, py: 0.25 }}>
        <ListItemButton
          component={Link}
          href={item.href}
          selected={active}
          sx={{ py: 0.85 }}
        >
          <ListItemIcon sx={{ minWidth: 36, color: active ? "primary.main" : "text.secondary" }}>
            <Icon fontSize="small" />
          </ListItemIcon>
          <ListItemText
            primary={item.label}
            slotProps={{
              primary: {
                fontSize: "0.875rem",
                fontWeight: active ? 600 : 500,
                color: active ? "primary.light" : "text.primary",
              },
            }}
          />
          {showBadge && (
            <Chip
              size="small"
              label={awaitingCount}
              color="warning"
              sx={{ height: 20, "& .MuiChip-label": { px: 1, fontSize: "0.7rem" } }}
            />
          )}
        </ListItemButton>
      </ListItem>
    );
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <Box sx={{ flex: 1, overflowY: "auto", py: 1.5 }}>
        <Typography
          variant="overline"
          sx={{ px: 3, color: "text.secondary", fontSize: "0.65rem" }}
        >
          Workspace
        </Typography>
        <List sx={{ pt: 0.5, pb: 1.5 }}>{NAV_PRIMARY.map(renderItem)}</List>

        <Typography
          variant="overline"
          sx={{ px: 3, color: "text.secondary", fontSize: "0.65rem" }}
        >
          Account
        </Typography>
        <List sx={{ pt: 0.5 }}>{NAV_SECONDARY.map(renderItem)}</List>
      </Box>
    </Box>
  );
}
