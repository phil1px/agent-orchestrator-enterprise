"use client";

import { Box, Stack, Typography } from "@mui/material";

interface Props {
  title: string;
  subtitle?: string;
  /** Right-aligned slot for buttons / chips / status. */
  actions?: React.ReactNode;
}

/** Thin per-page header that sits at the top of the content area, below the
 * AppBar. Pages render it as the first child to get a consistent title block. */
export default function PageHeader({ title, subtitle, actions }: Props) {
  return (
    <Box
      sx={{
        px: { xs: 3, lg: 4 },
        py: 2,
        borderBottom: "1px solid",
        borderColor: "divider",
        bgcolor: "background.default",
      }}
    >
      <Stack
        direction={{ xs: "column", sm: "row" }}
        alignItems={{ xs: "flex-start", sm: "center" }}
        justifyContent="space-between"
        spacing={1.5}
      >
        <Box>
          <Typography variant="h6" sx={{ fontSize: "1.05rem", lineHeight: 1.2 }}>
            {title}
          </Typography>
          {subtitle && (
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              {subtitle}
            </Typography>
          )}
        </Box>
        {actions && <Box>{actions}</Box>}
      </Stack>
    </Box>
  );
}
