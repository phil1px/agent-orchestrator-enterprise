"use client";

import { useEffect, useState } from "react";
import {
  Alert,
  Avatar,
  Box,
  Card,
  CardContent,
  Divider,
  Stack,
  Typography,
  useTheme,
} from "@mui/material";
import SmartToyIcon from "@mui/icons-material/SmartToy";
import MemoryIcon from "@mui/icons-material/Memory";
import BuildIcon from "@mui/icons-material/Build";
import AddCircleOutlineIcon from "@mui/icons-material/AddCircleOutline";
import type { Theme } from "@mui/material/styles";
import { api, ACTOR_CHIP_COLOR, type AgentInfo } from "../../../lib/api";
import { surfaceTokens } from "../../../lib/theme";
import PageHeader from "../../components/PageHeader";

const POLL_MS = 5000;

function ago(iso: string | null): string {
  if (!iso) return "never";
  const diff = Date.now() - new Date(iso).getTime();
  const sec = Math.floor(diff / 1000);
  if (sec < 5) return "just now";
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  return `${Math.floor(hr / 24)}d ago`;
}

function AgentCard({ a }: { a: AgentInfo }) {
  const theme = useTheme();
  const palette = ACTOR_CHIP_COLOR[a.actor];
  // theme.palette.X.main where X is the chip-color name (or grey for default)
  const accent =
    palette === "default"
      ? theme.palette.grey[600]
      : (theme.palette[palette as Exclude<typeof palette, "default">]?.main ?? theme.palette.primary.main);

  return (
    <Card sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
      <CardContent sx={{ flex: 1, display: "flex", flexDirection: "column", p: 2.5 }}>
        {/* Header */}
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1.5 }}>
          <Stack direction="row" alignItems="center" spacing={1.25}>
            <Avatar
              variant="rounded"
              sx={{ bgcolor: accent, color: "common.white", width: 36, height: 36 }}
            >
              <SmartToyIcon fontSize="small" />
            </Avatar>
            <Box>
              <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
                {a.name}
              </Typography>
              <Typography
                variant="caption"
                sx={{ fontFamily: "var(--font-geist-mono)", color: "text.secondary", display: "block", mt: 0.25 }}
              >
                {a.actor}
              </Typography>
            </Box>
          </Stack>
          <Stack direction="row" alignItems="center" spacing={0.75}>
            <Box
              sx={{
                width: 6,
                height: 6,
                borderRadius: "50%",
                bgcolor: "success.main",
                animation: "pulse 1.6s ease-in-out infinite",
                "@keyframes pulse": {
                  "0%, 100%": { opacity: 1 },
                  "50%": { opacity: 0.4 },
                },
              }}
            />
            <Typography variant="caption" sx={{ color: "success.main", fontWeight: 600 }}>
              {a.status}
            </Typography>
          </Stack>
        </Stack>

        <Typography variant="body2" sx={{ color: "text.primary", lineHeight: 1.5, mb: 2 }}>
          {a.role}
        </Typography>

        <Stack spacing={0.75} sx={{ mb: 2 }}>
          <Stack direction="row" spacing={1} alignItems="flex-start">
            <MemoryIcon sx={{ fontSize: 14, mt: 0.25, color: "text.secondary" }} />
            <Typography
              variant="caption"
              sx={{ fontFamily: "var(--font-geist-mono)", color: "text.secondary" }}
            >
              {a.model}
            </Typography>
          </Stack>
          <Stack direction="row" spacing={1} alignItems="flex-start">
            <BuildIcon sx={{ fontSize: 14, mt: 0.25, color: "text.secondary" }} />
            <Typography
              variant="caption"
              sx={{
                fontFamily: "var(--font-geist-mono)",
                color: "text.secondary",
                wordBreak: "break-all",
              }}
            >
              {a.tools}
            </Typography>
          </Stack>
        </Stack>

        <Divider sx={{ mt: "auto" }} />
        <Stack direction="row" spacing={3} sx={{ pt: 1.5 }}>
          <Box>
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              Today
            </Typography>
            <Typography variant="h6" sx={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
              {a.count_today}
            </Typography>
          </Box>
          <Box>
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              Lifetime
            </Typography>
            <Typography variant="h6" sx={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
              {a.total_actions}
            </Typography>
          </Box>
        </Stack>
        <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 1 }}>
          Last active {ago(a.last_active_at)}
        </Typography>
      </CardContent>
    </Card>
  );
}

export default function AgentsPage() {
  const [mounted, setMounted] = useState(false);
  const [rows, setRows] = useState<AgentInfo[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    let alive = true;
    const tick = async () => {
      try {
        const data = await api.agents();
        if (alive) {
          setRows(data);
          setError(null);
        }
      } catch (e: unknown) {
        if (alive) setError(e instanceof Error ? e.message : String(e));
      }
    };
    tick();
    const id = setInterval(tick, POLL_MS);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [mounted]);

  if (!mounted) {
    return (
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", flex: 1 }}>
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          Loading agents…
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
      <PageHeader
        title="Agents"
        subtitle="Specialist agents collaborating in the workflow - each is a single Python file"
      />

      {error && (
        <Alert severity="error" sx={{ borderRadius: 0 }}>
          {error}
        </Alert>
      )}

      <Box sx={{ flex: 1, overflowY: "auto", p: { xs: 2, md: 3 } }}>
        {/* Agent cards */}
        <Box
          sx={{
            display: "grid",
            gap: 2.5,
            gridTemplateColumns: { xs: "1fr", md: "repeat(2, 1fr)", lg: "repeat(3, 1fr)" },
          }}
        >
          {rows.map((a) => (
            <AgentCard key={a.actor} a={a} />
          ))}
        </Box>

        {/* Extensibility invitation card */}
        <Card variant="outlined" sx={{ mt: 3, borderStyle: "dashed", bgcolor: "transparent" }}>
          <CardContent sx={{ p: 2.5 }}>
            <Stack direction="row" spacing={2} alignItems="flex-start">
              <Avatar
                variant="rounded"
                sx={{
                  bgcolor: "primary.main",
                  color: "primary.contrastText",
                  width: 36,
                  height: 36,
                }}
              >
                <AddCircleOutlineIcon fontSize="small" />
              </Avatar>
              <Box sx={{ flex: 1 }}>
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  Add a fourth agent
                </Typography>
                <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.5, lineHeight: 1.5 }}>
                  Drop a file in{" "}
                  <Box component="code" sx={codeSx}>
                    apps/api/agents/&lt;name&gt;.py
                  </Box>{" "}
                  exposing a <Box component="code" sx={codeSx}>run()</Box> function and a{" "}
                  <Box component="code" sx={codeSx}>with_structured_output()</Box> schema. Wire it as a
                  node in <Box component="code" sx={codeSx}>orchestrator.py</Box> - the audit log,
                  streaming, and approval gate work for free.
                </Typography>
              </Box>
            </Stack>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}

const codeSx = {
  bgcolor: (theme: Theme) => surfaceTokens(theme.palette.mode).nestedPanel,
  border: "1px solid",
  borderColor: "divider",
  borderRadius: 0.75,
  px: 0.75,
  py: 0.25,
  fontFamily: "var(--font-geist-mono)",
  fontSize: "0.78rem",
  color: "text.primary",
};
