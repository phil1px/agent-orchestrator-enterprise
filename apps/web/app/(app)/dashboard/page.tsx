"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Alert,
  Avatar,
  Box,
  Card,
  CardContent,
  Chip,
  Divider,
  List,
  ListItem,
  Stack,
  Typography,
} from "@mui/material";
import BoltIcon from "@mui/icons-material/Bolt";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import ScheduleIcon from "@mui/icons-material/Schedule";
import PsychologyIcon from "@mui/icons-material/Psychology";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import {
  api,
  ACTOR_CHIP_COLOR,
  ACTOR_LABEL,
  cents,
  type AgentStats,
  type Metrics,
  type RecentActivityRow,
} from "../../../lib/api";
import PageHeader from "../../components/PageHeader";

const POLL_MS = 2000;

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

// Modernize-style KPI card: icon in coloured circle at top-right, label, big number, hint.
function KpiCard({
  icon,
  label,
  value,
  hint,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  hint?: string;
  color: "primary" | "success" | "secondary" | "warning" | "info" | "error";
}) {
  return (
    <Card sx={{ height: "100%" }}>
      <CardContent sx={{ p: 2.5 }}>
        <Stack direction="row" alignItems="flex-start" justifyContent="space-between" spacing={2}>
          <Box sx={{ minWidth: 0 }}>
            <Typography
              variant="overline"
              sx={{ color: "text.secondary", fontSize: "0.7rem", letterSpacing: "0.08em" }}
            >
              {label}
            </Typography>
            <Typography
              variant="h4"
              sx={{ fontWeight: 700, mt: 0.5, fontVariantNumeric: "tabular-nums" }}
            >
              {value}
            </Typography>
            {hint && (
              <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 0.5 }}>
                {hint}
              </Typography>
            )}
          </Box>
          <Avatar
            variant="rounded"
            sx={{
              bgcolor: `${color}.main`,
              color: `${color}.contrastText`,
              width: 40,
              height: 40,
            }}
          >
            {icon}
          </Avatar>
        </Stack>
      </CardContent>
    </Card>
  );
}

function AgentCard({ a }: { a: AgentStats }) {
  return (
    <Card sx={{ height: "100%" }}>
      <CardContent sx={{ p: 2.5 }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1.5 }}>
          <Chip
            label={ACTOR_LABEL[a.actor]}
            size="small"
            color={ACTOR_CHIP_COLOR[a.actor]}
            variant="outlined"
          />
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
              online
            </Typography>
          </Stack>
        </Stack>
        <Stack direction="row" spacing={3}>
          <Box>
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              Today
            </Typography>
            <Typography variant="h5" sx={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
              {a.count_today}
            </Typography>
          </Box>
          <Box>
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              Lifetime
            </Typography>
            <Typography variant="h5" sx={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
              {a.total_actions}
            </Typography>
          </Box>
        </Stack>
        <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 1.5 }}>
          Last active {ago(a.last_active_at)}
        </Typography>
      </CardContent>
    </Card>
  );
}

function ActivityRow({ r }: { r: RecentActivityRow }) {
  const isMemory = r.action === "draft_payment_instruction" || r.action === "commit_edited_payment";
  return (
    <ListItem sx={{ px: 2.5, py: 1.5, alignItems: "flex-start", flexDirection: "column", gap: 0.5 }}>
      <Stack direction="row" alignItems="center" spacing={1} sx={{ width: "100%" }} flexWrap="wrap">
        <Chip
          label={ACTOR_LABEL[r.actor]}
          size="small"
          color={ACTOR_CHIP_COLOR[r.actor]}
          variant="outlined"
          sx={{ height: 22, fontSize: "0.7rem" }}
        />
        <Typography variant="caption" sx={{ fontFamily: "var(--font-geist-mono)", color: "text.secondary" }}>
          {r.action}
        </Typography>
        {r.vendor && (
          <Typography variant="caption" sx={{ color: "text.secondary" }} noWrap>
            · {r.vendor}
          </Typography>
        )}
        {isMemory && (
          <Chip
            icon={<PsychologyIcon sx={{ fontSize: 12 }} />}
            label="memory"
            size="small"
            color="secondary"
            variant="outlined"
            sx={{ height: 18, fontSize: "0.65rem", "& .MuiChip-label": { px: 0.75 } }}
          />
        )}
        <Typography
          variant="caption"
          sx={{ ml: "auto", fontFamily: "var(--font-geist-mono)", color: "text.disabled" }}
        >
          {ago(r.timestamp)}
        </Typography>
      </Stack>
      <Typography
        variant="body2"
        sx={{
          color: "text.primary",
          width: "100%",
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {r.reasoning}
      </Typography>
    </ListItem>
  );
}

function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1.5 }}>
      <Typography
        variant="overline"
        sx={{ color: "text.secondary", fontSize: "0.72rem", letterSpacing: "0.08em" }}
      >
        {children}
      </Typography>
      {action}
    </Stack>
  );
}

export default function DashboardPage() {
  const [mounted, setMounted] = useState(false);
  const [m, setM] = useState<Metrics | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
    let alive = true;
    const tick = async () => {
      try {
        const data = await api.metrics();
        if (alive) {
          setM(data);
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
  }, []);

  if (!mounted) {
    return (
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", flex: 1 }}>
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          Loading dashboard…
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
      <PageHeader
        title="Dashboard"
        subtitle={`Live operational metrics — refreshes every ${POLL_MS / 1000}s`}
      />

      <Box sx={{ flex: 1, overflowY: "auto", p: { xs: 2, md: 3 } }}>
        {error && (
          <Alert severity="error" sx={{ mb: 3 }}>
            {error}
          </Alert>
        )}

        {!m ? (
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            Loading metrics…
          </Typography>
        ) : (
          <Stack spacing={4}>
            {/* KPI tiles */}
            <Box>
              <SectionTitle>Today</SectionTitle>
              <Box
                sx={{
                  display: "grid",
                  gap: 2,
                  gridTemplateColumns: {
                    xs: "1fr",
                    sm: "repeat(2, 1fr)",
                    md: "repeat(3, 1fr)",
                    xl: "repeat(5, 1fr)",
                  },
                }}
              >
                <KpiCard
                  icon={<BoltIcon />}
                  label="Tasks Today"
                  value={m.tasks_today}
                  hint={`${m.awaiting_approval} awaiting · ${m.blocked_today} blocked`}
                  color="primary"
                />
                <KpiCard
                  icon={<CheckCircleIcon />}
                  label="Auto-Approved"
                  value={m.auto_approved_today}
                  hint={
                    m.tasks_today > 0
                      ? `${Math.round((m.auto_approved_today / m.tasks_today) * 100)}% of today`
                      : "—"
                  }
                  color="success"
                />
                <KpiCard
                  icon={<AttachMoneyIcon />}
                  label="$ Processed"
                  value={cents(m.total_processed_cents)}
                  hint="lifetime, approved only"
                  color="secondary"
                />
                <KpiCard
                  icon={<WarningAmberIcon />}
                  label="Anomalies Caught"
                  value={m.anomalies_caught_today}
                  hint={`${m.memory_accesses_today} memory lookups`}
                  color="warning"
                />
                <KpiCard
                  icon={<ScheduleIcon />}
                  label="Hours Saved"
                  value={`${m.hours_saved_estimate}h`}
                  hint="vs manual review"
                  color="info"
                />
              </Box>
            </Box>

            {/* Per-agent stats */}
            <Box>
              <SectionTitle>Agents</SectionTitle>
              <Box
                sx={{
                  display: "grid",
                  gap: 2,
                  gridTemplateColumns: { xs: "1fr", md: "repeat(3, 1fr)" },
                }}
              >
                {m.per_agent.map((a) => (
                  <AgentCard key={a.actor} a={a} />
                ))}
              </Box>
            </Box>

            {/* Recent activity */}
            <Box>
              <SectionTitle
                action={
                  <Typography
                    component={Link}
                    href="/audit"
                    variant="caption"
                    sx={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 0.5,
                      color: "primary.main",
                      textDecoration: "none",
                      "&:hover": { textDecoration: "underline" },
                    }}
                  >
                    View full audit log
                    <OpenInNewIcon sx={{ fontSize: 12 }} />
                  </Typography>
                }
              >
                Recent Activity
              </SectionTitle>
              <Card>
                {m.recent_activity.length === 0 ? (
                  <Typography
                    variant="body2"
                    sx={{ color: "text.secondary", fontStyle: "italic", p: 2 }}
                  >
                    No activity yet.
                  </Typography>
                ) : (
                  <List disablePadding>
                    {m.recent_activity.map((r, i) => (
                      <Box key={r.id}>
                        <ActivityRow r={r} />
                        {i < m.recent_activity.length - 1 && <Divider />}
                      </Box>
                    ))}
                  </List>
                )}
              </Card>
            </Box>
          </Stack>
        )}
      </Box>
    </Box>
  );
}
