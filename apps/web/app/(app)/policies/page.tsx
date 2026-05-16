"use client";

import { useEffect, useState } from "react";
import {
  Alert,
  Avatar,
  Box,
  Card,
  CardContent,
  Chip,
  Divider,
  Stack,
  Typography,
} from "@mui/material";
import GavelIcon from "@mui/icons-material/Gavel";
import BlockIcon from "@mui/icons-material/Block";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AddCircleOutlineIcon from "@mui/icons-material/AddCircleOutline";
import { api, type Policy } from "../../../lib/api";
import { surfaceTokens } from "../../../lib/theme";
import PageHeader from "../../components/PageHeader";

const POLL_MS = 5000;

function ago(iso: string | null): string {
  if (!iso) return "never";
  const diff = Date.now() - new Date(iso).getTime();
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return "just now";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  return `${Math.floor(hr / 24)}d ago`;
}

function PolicyCard({ p }: { p: Policy }) {
  const isBlocking = p.severity === "blocking";
  const sevColor = isBlocking ? "error" : "warning";
  const SevIcon = isBlocking ? BlockIcon : GavelIcon;

  return (
    <Card>
      <CardContent sx={{ p: 2.5 }}>
        <Stack direction="row" spacing={2} alignItems="flex-start">
          <Avatar
            variant="rounded"
            sx={{
              bgcolor: `${sevColor}.main`,
              color: `${sevColor}.contrastText`,
              width: 40,
              height: 40,
            }}
          >
            <SevIcon fontSize="small" />
          </Avatar>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            {/* Title row */}
            <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap">
              <Typography variant="body1" sx={{ fontWeight: 700 }}>
                {p.title}
              </Typography>
              <Chip
                size="small"
                color={sevColor}
                label={p.severity}
                sx={{ height: 20, fontSize: "0.7rem", fontWeight: 600 }}
              />
              {p.active && (
                <Chip
                  size="small"
                  color="success"
                  variant="outlined"
                  icon={<CheckCircleIcon sx={{ fontSize: 14 }} />}
                  label="active"
                  sx={{ height: 20, fontSize: "0.7rem", fontWeight: 600 }}
                />
              )}
              <Typography
                variant="caption"
                sx={{
                  ml: "auto",
                  fontFamily: "var(--font-geist-mono)",
                  color: "text.secondary",
                }}
              >
                {p.policy}
              </Typography>
            </Stack>

            {/* Description */}
            <Typography variant="body2" sx={{ color: "text.primary", lineHeight: 1.5, mt: 1 }}>
              {p.description}
            </Typography>

            {/* Meta row */}
            <Stack
              direction="row"
              spacing={1.5}
              alignItems="center"
              sx={{ mt: 1.25, flexWrap: "wrap", rowGap: 0.5 }}
            >
              <Typography variant="caption" sx={{ color: "text.secondary" }}>
                Owner: <Box component="span" sx={{ color: "text.primary" }}>{p.owner}</Box>
              </Typography>
              <Typography variant="caption" sx={{ color: "text.disabled" }}>
                ·
              </Typography>
              <Box
                component="code"
                sx={{
                  bgcolor: (theme) => surfaceTokens(theme.palette.mode).nestedPanel,
                  border: "1px solid",
                  borderColor: "divider",
                  borderRadius: 0.75,
                  px: 0.85,
                  py: 0.25,
                  fontFamily: "var(--font-geist-mono)",
                  fontSize: "0.72rem",
                  color: "text.primary",
                }}
              >
                {p.trigger_summary}
              </Box>
            </Stack>
          </Box>
        </Stack>

        <Divider sx={{ my: 1.5 }} />

        {/* Footer: hits + last triggered */}
        <Stack direction="row" spacing={3} alignItems="center">
          <Typography variant="caption" sx={{ color: "text.secondary" }}>
            Hits:{" "}
            <Box component="span" sx={{ color: "text.primary", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
              {p.hit_count}
            </Box>
          </Typography>
          <Stack direction="row" spacing={0.75} alignItems="center">
            <AccessTimeIcon sx={{ fontSize: 12, color: "text.secondary" }} />
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              Last triggered:{" "}
              <Box component="span" sx={{ color: "text.primary" }}>
                {ago(p.last_triggered_at)}
              </Box>
            </Typography>
          </Stack>
        </Stack>
      </CardContent>
    </Card>
  );
}

export default function PoliciesPage() {
  const [mounted, setMounted] = useState(false);
  const [rows, setRows] = useState<Policy[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    let alive = true;
    const tick = async () => {
      try {
        const data = await api.policies();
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
          Loading policies…
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
      <PageHeader
        title="Policies"
        subtitle="Compliance rules the Compliance Agent enforces on every invoice. Hits and last-triggered timestamps are derived live from the audit log."
      />

      {error && (
        <Alert severity="error" sx={{ borderRadius: 0 }}>
          {error}
        </Alert>
      )}

      <Box sx={{ flex: 1, overflowY: "auto", p: { xs: 2, md: 3 } }}>
        <Stack spacing={2}>
          {rows.map((p) => (
            <PolicyCard key={p.policy} p={p} />
          ))}
        </Stack>

        {/* Phase 2 invitation card */}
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
                  Plain-English policy editor
                </Typography>
                <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.5, lineHeight: 1.5 }}>
                  Phase 2: type a rule like{" "}
                  <Box component="em" sx={{ color: "text.primary" }}>
                    &ldquo;Block any invoice from a vendor we haven&rsquo;t paid in the last 18 months&rdquo;
                  </Box>{" "}
                  and have an LLM parse it into a structured trigger the Compliance Agent picks up
                  automatically - no engineer required.
                </Typography>
              </Box>
            </Stack>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}
