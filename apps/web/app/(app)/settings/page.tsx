"use client";

import { Box, Typography } from "@mui/material";
import PageHeader from "../../components/PageHeader";

export default function SettingsPage() {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
      <PageHeader
        title="Settings"
        subtitle="Workspace preferences will live here in a later phase."
      />
      <Box sx={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", p: 4 }}>
        <Typography variant="body2" sx={{ color: "text.secondary", fontStyle: "italic" }}>
          Nothing to configure yet.
        </Typography>
      </Box>
    </Box>
  );
}
