"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  List,
  ListItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import BusinessIcon from "@mui/icons-material/Business";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { api, cents, STATUS_STYLES, type InvoiceStatus, type VendorProfile } from "../../../../lib/api";

const POLL_MS = 5000;

const STATUS_COLOR: Record<InvoiceStatus, "default" | "info" | "warning" | "success" | "error"> = {
  pending: "default",
  running: "info",
  awaiting_approval: "warning",
  approved: "success",
  rejected: "error",
  blocked: "error",
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}

interface Props {
  vendor: string;
}

function KpiTile({
  label,
  value,
  mono,
  accent = "text.primary",
}: {
  label: string;
  value: string | number;
  mono?: boolean;
  accent?: string;
}) {
  return (
    <Card>
      <CardContent sx={{ p: 2 }}>
        <Typography
          variant="overline"
          sx={{ color: "text.secondary", fontSize: "0.65rem", letterSpacing: "0.08em", display: "block" }}
        >
          {label}
        </Typography>
        <Typography
          variant="h5"
          sx={{
            fontWeight: 700,
            mt: 0.5,
            color: accent,
            fontVariantNumeric: "tabular-nums",
            fontFamily: mono ? "var(--font-geist-mono)" : undefined,
          }}
        >
          {value}
        </Typography>
      </CardContent>
    </Card>
  );
}

export default function VendorProfileClient({ vendor }: Props) {
  const [mounted, setMounted] = useState(false);
  const [profile, setProfile] = useState<VendorProfile | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    let alive = true;
    const tick = async () => {
      try {
        const data = await api.vendorProfile(vendor);
        if (alive) {
          setProfile(data);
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
  }, [mounted, vendor]);

  if (!mounted) {
    return (
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", flex: 1 }}>
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          Loading…
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
      {/* Header */}
      <Box
        sx={{
          px: { xs: 3, lg: 4 },
          py: 2,
          borderBottom: "1px solid",
          borderColor: "divider",
          bgcolor: "background.default",
        }}
      >
        <Button
          component={Link}
          href="/vendors"
          size="small"
          startIcon={<ArrowBackIcon sx={{ fontSize: 14 }} />}
          sx={{ color: "text.secondary", px: 0, mb: 0.5, textTransform: "none" }}
        >
          All vendors
        </Button>
        <Stack direction="row" alignItems="center" spacing={1.25}>
          <BusinessIcon sx={{ fontSize: 22, color: "text.secondary" }} />
          <Typography variant="h6" sx={{ fontSize: "1.1rem", fontWeight: 600 }}>
            {vendor}
          </Typography>
          {profile && (
            <Chip
              size="small"
              color={profile.w9_on_file ? "success" : "error"}
              variant={profile.w9_on_file ? "outlined" : "filled"}
              label={profile.w9_on_file ? "W-9 on file" : "W-9 missing"}
              sx={{ fontWeight: 600 }}
            />
          )}
        </Stack>
      </Box>

      {error && (
        <Alert severity="error" sx={{ borderRadius: 0 }}>
          {error}
        </Alert>
      )}

      <Box sx={{ flex: 1, overflowY: "auto", p: { xs: 2, md: 3 } }}>
        {!profile ? (
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            Loading…
          </Typography>
        ) : (
          <Stack spacing={4}>
            {/* KPI tiles */}
            <Box
              sx={{
                display: "grid",
                gap: 2,
                gridTemplateColumns: { xs: "repeat(2, 1fr)", md: "repeat(4, 1fr)" },
              }}
            >
              <KpiTile label="Payments" value={profile.payment_count} />
              <KpiTile label="Total paid" value={cents(profile.total_paid_cents)} mono />
              <KpiTile
                label="Average"
                value={
                  profile.payment_count > 0
                    ? cents(Math.round(profile.total_paid_cents / profile.payment_count))
                    : "-"
                }
                mono
              />
              <KpiTile
                label="Anomalies"
                value={profile.anomaly_count}
                accent={profile.anomaly_count > 0 ? "error.main" : "text.primary"}
              />
            </Box>

            {/* Payment history */}
            <Box>
              <Typography
                variant="overline"
                sx={{ color: "text.secondary", fontSize: "0.72rem", letterSpacing: "0.08em", display: "block", mb: 1.5 }}
              >
                Payment history
              </Typography>
              <Card sx={{ overflow: "hidden" }}>
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow
                        sx={{
                          "& th": {
                            fontSize: "0.7rem",
                            letterSpacing: "0.08em",
                            textTransform: "uppercase",
                            color: "text.secondary",
                            borderBottom: "1px solid",
                            borderColor: "divider",
                          },
                        }}
                      >
                        <TableCell>Paid</TableCell>
                        <TableCell align="right">Amount</TableCell>
                        <TableCell>Note</TableCell>
                        <TableCell>Flag</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {profile.payments.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={4} align="center" sx={{ py: 3 }}>
                            <Typography
                              variant="body2"
                              sx={{ color: "text.secondary", fontStyle: "italic" }}
                            >
                              No payments on file. New vendor.
                            </Typography>
                          </TableCell>
                        </TableRow>
                      ) : (
                        profile.payments.map((p) => (
                          <TableRow
                            key={p.id}
                            hover
                            sx={{
                              "&:last-child td": { borderBottom: 0 },
                              ...(p.was_anomaly && {
                                bgcolor: "rgba(250,137,107,0.08)",
                                "&:hover": { bgcolor: "rgba(250,137,107,0.12)" },
                              }),
                            }}
                          >
                            <TableCell sx={{ fontFamily: "var(--font-geist-mono)" }}>
                              {formatDate(p.paid_at)}
                            </TableCell>
                            <TableCell
                              align="right"
                              sx={{
                                fontFamily: "var(--font-geist-mono)",
                                fontWeight: 600,
                                fontVariantNumeric: "tabular-nums",
                              }}
                            >
                              {cents(p.amount_cents)}
                            </TableCell>
                            <TableCell sx={{ color: "text.secondary" }}>{p.note ?? "-"}</TableCell>
                            <TableCell>
                              {p.was_anomaly && (
                                <Chip
                                  size="small"
                                  color="error"
                                  icon={<WarningAmberIcon sx={{ fontSize: 14 }} />}
                                  label="anomaly"
                                  sx={{ height: 22, fontSize: "0.7rem", fontWeight: 600 }}
                                />
                              )}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Card>
            </Box>

            {/* Recent invoices */}
            <Box>
              <Typography
                variant="overline"
                sx={{ color: "text.secondary", fontSize: "0.72rem", letterSpacing: "0.08em", display: "block", mb: 1.5 }}
              >
                Recent invoices
              </Typography>
              <Card>
                {profile.recent_invoices.length === 0 ? (
                  <Typography
                    variant="body2"
                    sx={{ color: "text.secondary", fontStyle: "italic", p: 2.5, textAlign: "center" }}
                  >
                    No invoices for this vendor yet.
                  </Typography>
                ) : (
                  <List disablePadding>
                    {profile.recent_invoices.map((inv) => (
                      <ListItem
                        key={inv.id}
                        sx={{
                          borderBottom: "1px solid",
                          borderColor: "divider",
                          "&:last-child": { borderBottom: 0 },
                          gap: 1.5,
                        }}
                      >
                        <Typography
                          variant="caption"
                          sx={{ fontFamily: "var(--font-geist-mono)", color: "text.secondary", minWidth: 130 }}
                        >
                          {inv.project_code}
                        </Typography>
                        <Typography
                          variant="body2"
                          sx={{
                            fontFamily: "var(--font-geist-mono)",
                            fontWeight: 600,
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {cents(inv.amount_cents)}
                        </Typography>
                        <Chip
                          size="small"
                          color={STATUS_COLOR[inv.status]}
                          label={STATUS_STYLES[inv.status].label}
                          variant={
                            inv.status === "approved" || inv.status === "awaiting_approval"
                              ? "filled"
                              : "outlined"
                          }
                          sx={{ height: 22, fontSize: "0.7rem", fontWeight: 600 }}
                        />
                        {inv.task_id != null && (
                          <Button
                            component={Link}
                            href={`/queue?task=${inv.task_id}`}
                            size="small"
                            endIcon={<OpenInNewIcon sx={{ fontSize: 12 }} />}
                            sx={{ ml: "auto", textTransform: "none" }}
                          >
                            view task #{inv.task_id}
                          </Button>
                        )}
                      </ListItem>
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
