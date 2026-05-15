"use client";

import { useState } from "react";
import {
  Avatar,
  Box,
  Divider,
  IconButton,
  ListItemIcon,
  Menu,
  MenuItem,
  Tooltip,
  Typography,
} from "@mui/material";
import LogoutIcon from "@mui/icons-material/Logout";
import { api } from "../../lib/api";

const COOKIE_NAME = "session";

const USER_NAME = "Demo Approver";
const USER_EMAIL = "demo@meridian.com";

export default function UserMenu() {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const open = Boolean(anchor);

  const signOut = async () => {
    try {
      await api.logout();
    } catch {
      /* clear local session anyway */
    }
    document.cookie = `${COOKIE_NAME}=; path=/; max-age=0; samesite=lax`;
    window.location.href = "/login";
  };

  return (
    <>
      <Tooltip title={USER_EMAIL}>
        <IconButton
          onClick={(e) => setAnchor(e.currentTarget)}
          size="small"
          aria-label="Open user menu"
        >
          <Avatar
            sx={{
              width: 32,
              height: 32,
              bgcolor: "primary.dark",
              fontSize: "0.85rem",
              fontWeight: 600,
            }}
          >
            DM
          </Avatar>
        </IconButton>
      </Tooltip>
      <Menu
        anchorEl={anchor}
        open={open}
        onClose={() => setAnchor(null)}
        slotProps={{ paper: { sx: { mt: 1, minWidth: 220 } } }}
        transformOrigin={{ horizontal: "right", vertical: "top" }}
        anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
      >
        <Box sx={{ px: 2, py: 1.5 }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {USER_NAME}
          </Typography>
          <Typography variant="caption" sx={{ color: "text.secondary" }}>
            {USER_EMAIL}
          </Typography>
        </Box>
        <Divider />
        <MenuItem onClick={signOut}>
          <ListItemIcon>
            <LogoutIcon fontSize="small" />
          </ListItemIcon>
          Sign out
        </MenuItem>
      </Menu>
    </>
  );
}
