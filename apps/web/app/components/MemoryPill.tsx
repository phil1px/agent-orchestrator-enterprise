"use client";

import { useState } from "react";
import {
  Box,
  Chip,
  Collapse,
  IconButton,
  Stack,
  Typography,
} from "@mui/material";
import PsychologyIcon from "@mui/icons-material/Psychology";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import type { MemoryLookup } from "../../lib/api";
import { cents } from "../../lib/api";

interface Props {
  memory: MemoryLookup;
  /** Compact = small inline pill in audit log; default = pill + expanded summary in agent stream. */
  compact?: boolean;
}

export default function MemoryPill({ memory, compact = false }: Props) {
  const [open, setOpen] = useState(false);

  if (memory.is_new_vendor) {
    return (
      <Chip
        size="small"
        color="warning"
        variant="outlined"
        icon={<PsychologyIcon sx={{ fontSize: 14 }} />}
        label="Memory: new vendor - no history"
        sx={{ height: 22, fontSize: "0.7rem", fontWeight: 500 }}
      />
    );
  }

  const label = `Memory accessed: ${memory.count} prior payment${memory.count === 1 ? "" : "s"} (avg ${cents(memory.avg_cents)})`;

  if (compact) {
    return (
      <Chip
        size="small"
        color="secondary"
        variant="outlined"
        icon={<PsychologyIcon sx={{ fontSize: 14 }} />}
        label={label}
        sx={{ height: 22, fontSize: "0.7rem", fontWeight: 500 }}
      />
    );
  }

  return (
    <Box
      sx={{
        border: "1px solid",
        borderColor: "secondary.main",
        bgcolor: (theme) =>
          theme.palette.mode === "dark" ? "rgba(73,190,255,0.08)" : "rgba(73,190,255,0.12)",
        borderRadius: 1.5,
        p: 1.25,
      }}
    >
      <Stack direction="row" alignItems="center" justifyContent="space-between">
        <Stack direction="row" alignItems="center" spacing={1} sx={{ minWidth: 0 }}>
          <PsychologyIcon sx={{ fontSize: 16, color: "secondary.main" }} />
          <Typography
            variant="caption"
            sx={{
              color: (theme) =>
                theme.palette.mode === "dark" ? "secondary.light" : "secondary.dark",
              fontWeight: 600,
            }}
            noWrap
          >
            {label}
          </Typography>
          {memory.anomaly_count > 0 && (
            <Chip
              size="small"
              color="error"
              label={`${memory.anomaly_count} prior anomaly`}
              sx={{ height: 18, fontSize: "0.65rem", "& .MuiChip-label": { px: 0.75 } }}
            />
          )}
        </Stack>
        <IconButton
          size="small"
          onClick={() => setOpen((v) => !v)}
          sx={{
            color: "secondary.light",
            transform: open ? "rotate(180deg)" : "none",
            transition: "transform 0.2s",
          }}
          aria-label={open ? "Hide details" : "Show details"}
        >
          <ExpandMoreIcon sx={{ fontSize: 16 }} />
        </IconButton>
      </Stack>

      <Collapse in={open}>
        <Stack spacing={0.5} sx={{ mt: 1.25, fontSize: "0.7rem" }}>
          <Box>
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              Range:{" "}
            </Typography>
            <Typography variant="caption" sx={{ fontFamily: "var(--font-geist-mono)" }}>
              {cents(memory.min_cents)} – {cents(memory.max_cents)}
            </Typography>
          </Box>
          {memory.last_paid_at && (
            <Box>
              <Typography variant="caption" sx={{ color: "text.secondary" }}>
                Last paid:{" "}
              </Typography>
              <Typography variant="caption" sx={{ fontFamily: "var(--font-geist-mono)" }}>
                {memory.last_paid_at.slice(0, 10)}
              </Typography>
            </Box>
          )}
          {memory.recent_payments.length > 0 && (
            <Box sx={{ mt: 0.5 }}>
              <Typography
                variant="overline"
                sx={{ color: "text.secondary", fontSize: "0.6rem", letterSpacing: "0.08em" }}
              >
                Recent
              </Typography>
              <Stack spacing={0.25} sx={{ mt: 0.25 }}>
                {memory.recent_payments.map((p, i) => (
                  <Stack key={i} direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                    <Typography
                      variant="caption"
                      sx={{ fontFamily: "var(--font-geist-mono)", fontWeight: 600 }}
                    >
                      {cents(p.amount_cents)}
                    </Typography>
                    <Typography
                      variant="caption"
                      sx={{ color: "text.secondary", fontFamily: "var(--font-geist-mono)" }}
                    >
                      {p.paid_at}
                    </Typography>
                    {p.was_anomaly && (
                      <Chip
                        size="small"
                        color="error"
                        label="anomaly"
                        sx={{ height: 16, fontSize: "0.6rem", "& .MuiChip-label": { px: 0.5 } }}
                      />
                    )}
                    {p.note && (
                      <Typography variant="caption" sx={{ color: "text.secondary" }} noWrap>
                        {p.note}
                      </Typography>
                    )}
                  </Stack>
                ))}
              </Stack>
            </Box>
          )}
        </Stack>
      </Collapse>
    </Box>
  );
}
