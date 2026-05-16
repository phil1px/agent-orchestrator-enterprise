"use client";

import { useEffect, useRef } from "react";
import { Box, Chip, Stack, Typography } from "@mui/material";
import type { Actor, AuditEntry } from "../../lib/api";
import { ACTOR_CHIP_COLOR, ACTOR_LABEL, getMemoryLookup } from "../../lib/api";
import { surfaceTokens } from "../../lib/theme";
import MemoryPill from "./MemoryPill";

interface Props {
  audit: AuditEntry[];
  /** Live, in-progress narrative tokens from the agent currently "thinking".
   * Cleared once the matching audit entry arrives. */
  liveText?: string;
  liveActor?: Actor | null;
}

export default function AgentStream({ audit, liveText, liveActor }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  // auto-scroll to bottom on new entries OR new live tokens
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [audit.length, liveText]);

  const hasLive = !!liveActor && !!liveText && liveText.length > 0;

  return (
    <Box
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
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        sx={{ px: 2, py: 1, borderBottom: "1px solid", borderColor: "divider" }}
      >
        <Typography
          variant="overline"
          sx={{ color: "text.secondary", fontSize: "0.7rem", letterSpacing: "0.08em" }}
        >
          Agent reasoning stream
        </Typography>
        {hasLive && liveActor && (
          <Stack direction="row" alignItems="center" spacing={0.75}>
            <Box
              sx={{
                width: 6,
                height: 6,
                borderRadius: "50%",
                bgcolor: "success.main",
                animation: "pulse 1.4s ease-in-out infinite",
                "@keyframes pulse": {
                  "0%, 100%": { opacity: 1 },
                  "50%": { opacity: 0.35 },
                },
              }}
            />
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              {ACTOR_LABEL[liveActor]} thinking…
            </Typography>
          </Stack>
        )}
      </Stack>

      <Box
        ref={ref}
        sx={{
          flex: 1,
          overflowY: "auto",
          p: 1.5,
          display: "flex",
          flexDirection: "column",
          gap: 1.25,
        }}
      >
        {audit.length === 0 && !hasLive ? (
          <Typography variant="caption" sx={{ color: "text.secondary", fontStyle: "italic" }}>
            Select a running task or start an invoice to see agents reason here.
          </Typography>
        ) : (
          <>
            {audit.map((a) => {
              const memory = getMemoryLookup(a.payload);
              return (
                <Box
                  key={a.id}
                  sx={{
                    border: "1px solid",
                    borderColor: "divider",
                    bgcolor: (theme) => surfaceTokens(theme.palette.mode).nestedPanelSubtle,
                    borderRadius: 1.5,
                    p: 1.25,
                  }}
                >
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.75 }}>
                    <Chip
                      size="small"
                      color={ACTOR_CHIP_COLOR[a.actor]}
                      variant="outlined"
                      label={ACTOR_LABEL[a.actor]}
                      sx={{ height: 18, fontSize: "0.65rem", "& .MuiChip-label": { px: 0.75 } }}
                    />
                    <Typography
                      variant="caption"
                      sx={{ fontFamily: "var(--font-geist-mono)", color: "text.secondary" }}
                    >
                      {a.action}
                    </Typography>
                  </Stack>
                  {memory && (
                    <Box sx={{ mb: 1 }}>
                      <MemoryPill memory={memory} />
                    </Box>
                  )}
                  <Typography
                    variant="body2"
                    sx={{ whiteSpace: "pre-wrap", lineHeight: 1.5, color: "text.primary" }}
                  >
                    {a.reasoning}
                  </Typography>
                </Box>
              );
            })}
            {hasLive && liveActor && (
              <Box
                sx={{
                  border: "1px solid",
                  borderColor: "success.main",
                  bgcolor: "rgba(19,222,185,0.05)",
                  borderRadius: 1.5,
                  p: 1.25,
                }}
              >
                <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.75 }}>
                  <Chip
                    size="small"
                    color={ACTOR_CHIP_COLOR[liveActor]}
                    variant="outlined"
                    label={ACTOR_LABEL[liveActor]}
                    sx={{ height: 18, fontSize: "0.65rem", "& .MuiChip-label": { px: 0.75 } }}
                  />
                  <Typography
                    variant="caption"
                    sx={{
                      fontFamily: "var(--font-geist-mono)",
                      color: "success.main",
                      fontWeight: 600,
                    }}
                  >
                    streaming…
                  </Typography>
                </Stack>
                <Typography
                  variant="body2"
                  sx={{ whiteSpace: "pre-wrap", lineHeight: 1.5, color: "text.primary" }}
                >
                  {liveText}
                  <Box
                    component="span"
                    sx={{
                      display: "inline-block",
                      width: 6,
                      height: 14,
                      verticalAlign: "middle",
                      bgcolor: "success.main",
                      ml: 0.5,
                      animation: "blink 1s steps(2) infinite",
                      "@keyframes blink": {
                        "0%, 100%": { opacity: 1 },
                        "50%": { opacity: 0 },
                      },
                    }}
                  />
                </Typography>
              </Box>
            )}
          </>
        )}
      </Box>
    </Box>
  );
}
