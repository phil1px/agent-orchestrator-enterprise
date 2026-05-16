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
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import type { AuditEntry } from "../../lib/api";
import { ACTOR_CHIP_COLOR, ACTOR_LABEL, getMemoryLookup } from "../../lib/api";
import MemoryPill from "./MemoryPill";

interface Props {
  audit: AuditEntry[];
}

function formatTime(ts: string) {
  const d = new Date(ts);
  return d.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

function isFresh(ts: string) {
  return Date.now() - new Date(ts).getTime() < 5000;
}

export default function AuditLog({ audit }: Props) {
  const [expanded, setExpanded] = useState<Set<number>>(new Set());

  const sorted = [...audit].sort((a, b) => b.id - a.id);

  const toggle = (id: number) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  return (
    <Box
      component="aside"
      sx={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        bgcolor: "background.paper",
        border: "1px solid",
        borderColor: "divider",
        borderRadius: 1.5,
        overflow: "hidden",
      }}
    >
      <Box sx={{ px: 2, py: 1.25, borderBottom: "1px solid", borderColor: "divider" }}>
        <Typography
          variant="overline"
          sx={{ color: "text.secondary", fontSize: "0.7rem", letterSpacing: "0.08em", display: "block" }}
        >
          Audit log
        </Typography>
        <Typography variant="caption" sx={{ color: "text.secondary" }}>
          Immutable, append-only. {audit.length} entr{audit.length === 1 ? "y" : "ies"}.
        </Typography>
      </Box>

      <Box sx={{ flex: 1, overflowY: "auto" }}>
        {sorted.length === 0 ? (
          <Typography
            variant="caption"
            sx={{ color: "text.secondary", fontStyle: "italic", px: 2, py: 1.5, display: "block" }}
          >
            No audit entries yet.
          </Typography>
        ) : (
          sorted.map((a) => {
            const isOpen = expanded.has(a.id);
            const fresh = isFresh(a.timestamp);
            const memory = getMemoryLookup(a.payload);
            return (
              <Box
                key={a.id}
                sx={{
                  px: 2,
                  py: 1.25,
                  borderBottom: "1px solid",
                  borderColor: "divider",
                  bgcolor: fresh ? "rgba(93,135,255,0.06)" : "transparent",
                  transition: "background-color 0.4s",
                }}
              >
                <Stack direction="row" spacing={1} alignItems="flex-start">
                  <IconButton
                    size="small"
                    onClick={() => toggle(a.id)}
                    sx={{
                      p: 0.25,
                      mt: 0.25,
                      color: "text.secondary",
                      transform: isOpen ? "rotate(90deg)" : "none",
                      transition: "transform 0.2s",
                    }}
                    aria-label={isOpen ? "Collapse details" : "Expand details"}
                  >
                    <ChevronRightIcon sx={{ fontSize: 16 }} />
                  </IconButton>
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap">
                      <Chip
                        size="small"
                        color={ACTOR_CHIP_COLOR[a.actor]}
                        variant="outlined"
                        label={ACTOR_LABEL[a.actor]}
                        sx={{
                          height: 18,
                          fontSize: "0.65rem",
                          "& .MuiChip-label": { px: 0.75 },
                        }}
                      />
                      <Typography
                        variant="caption"
                        sx={{ fontFamily: "var(--font-geist-mono)", color: "text.secondary" }}
                      >
                        {a.action}
                      </Typography>
                      <Typography
                        variant="caption"
                        sx={{
                          ml: "auto",
                          fontFamily: "var(--font-geist-mono)",
                          color: "text.disabled",
                        }}
                      >
                        {formatTime(a.timestamp)}
                      </Typography>
                    </Stack>
                    <Typography
                      variant="body2"
                      sx={{
                        mt: 0.5,
                        color: "text.primary",
                        display: "-webkit-box",
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: "vertical",
                        overflow: "hidden",
                        lineHeight: 1.4,
                      }}
                    >
                      {a.reasoning}
                    </Typography>
                    {memory && (
                      <Box sx={{ mt: 1 }}>
                        <MemoryPill memory={memory} compact />
                      </Box>
                    )}
                    <Collapse in={isOpen}>
                      <Box
                        component="pre"
                        sx={{
                          m: 0,
                          mt: 1,
                          maxHeight: 256,
                          overflow: "auto",
                          bgcolor: "background.default",
                          border: "1px solid",
                          borderColor: "divider",
                          borderRadius: 1,
                          p: 1,
                          fontSize: "0.65rem",
                          fontFamily: "var(--font-geist-mono)",
                          color: "text.secondary",
                          lineHeight: 1.5,
                        }}
                      >
                        {JSON.stringify(a.payload, null, 2)}
                      </Box>
                    </Collapse>
                  </Box>
                </Stack>
              </Box>
            );
          })
        )}
      </Box>
    </Box>
  );
}
