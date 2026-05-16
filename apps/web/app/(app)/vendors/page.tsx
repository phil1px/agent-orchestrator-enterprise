"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Alert,
  Box,
  Card,
  Chip,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
  Typography,
} from "@mui/material";
import BusinessIcon from "@mui/icons-material/Business";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import { api, cents, type VendorRollup } from "../../../lib/api";
import PageHeader from "../../components/PageHeader";

const POLL_MS = 5000;

type SortKey = "vendor" | "total_paid_cents" | "payment_count" | "anomaly_count";

function ago(iso: string | null): string {
  if (!iso) return "never";
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}

export default function VendorsPage() {
  const [mounted, setMounted] = useState(false);
  const [rows, setRows] = useState<VendorRollup[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>("total_paid_cents");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    let alive = true;
    const tick = async () => {
      try {
        const data = await api.vendors();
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

  const sorted = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (typeof av === "string" && typeof bv === "string") {
        return sortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
      }
      const an = (av as number) ?? 0;
      const bn = (bv as number) ?? 0;
      return sortDir === "asc" ? an - bn : bn - an;
    });
    return copy;
  }, [rows, sortKey, sortDir]);

  const toggleSort = (key: SortKey) => {
    if (key === sortKey) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "vendor" ? "asc" : "desc");
    }
  };

  if (!mounted) {
    return (
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", flex: 1 }}>
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          Loading vendors…
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
      <PageHeader
        title="Vendors"
        subtitle="Directory of subcontractors with payment history and anomaly tracking"
      />

      {error && (
        <Alert severity="error" sx={{ borderRadius: 0 }}>
          {error}
        </Alert>
      )}

      <Box sx={{ flex: 1, overflowY: "auto", p: { xs: 2, md: 3 } }}>
        <Card sx={{ overflow: "hidden" }}>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ "& th": { fontSize: "0.7rem", letterSpacing: "0.08em", textTransform: "uppercase", color: "text.secondary", borderBottom: "1px solid", borderColor: "divider" } }}>
                  <TableCell sortDirection={sortKey === "vendor" ? sortDir : false}>
                    <TableSortLabel
                      active={sortKey === "vendor"}
                      direction={sortKey === "vendor" ? sortDir : "asc"}
                      onClick={() => toggleSort("vendor")}
                    >
                      Vendor
                    </TableSortLabel>
                  </TableCell>
                  <TableCell>W-9</TableCell>
                  <TableCell sortDirection={sortKey === "payment_count" ? sortDir : false}>
                    <TableSortLabel
                      active={sortKey === "payment_count"}
                      direction={sortKey === "payment_count" ? sortDir : "asc"}
                      onClick={() => toggleSort("payment_count")}
                    >
                      Payments
                    </TableSortLabel>
                  </TableCell>
                  <TableCell align="right" sortDirection={sortKey === "total_paid_cents" ? sortDir : false}>
                    <TableSortLabel
                      active={sortKey === "total_paid_cents"}
                      direction={sortKey === "total_paid_cents" ? sortDir : "asc"}
                      onClick={() => toggleSort("total_paid_cents")}
                    >
                      Total paid
                    </TableSortLabel>
                  </TableCell>
                  <TableCell align="right" sortDirection={sortKey === "anomaly_count" ? sortDir : false}>
                    <TableSortLabel
                      active={sortKey === "anomaly_count"}
                      direction={sortKey === "anomaly_count" ? sortDir : "asc"}
                      onClick={() => toggleSort("anomaly_count")}
                    >
                      Anomalies
                    </TableSortLabel>
                  </TableCell>
                  <TableCell>Last paid</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {sorted.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ py: 4 }}>
                      <Typography variant="body2" sx={{ color: "text.secondary", fontStyle: "italic" }}>
                        No vendors yet.
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  sorted.map((v) => (
                    <TableRow
                      key={v.vendor}
                      hover
                      sx={{ "&:last-child td": { borderBottom: 0 } }}
                    >
                      <TableCell>
                        <Stack
                          direction="row"
                          spacing={1}
                          alignItems="center"
                          component={Link}
                          href={`/vendors/${encodeURIComponent(v.vendor)}`}
                          sx={{
                            color: "text.primary",
                            textDecoration: "none",
                            fontWeight: 600,
                            "&:hover": { color: "primary.main" },
                          }}
                        >
                          <BusinessIcon sx={{ fontSize: 16, color: "text.secondary" }} />
                          {v.vendor}
                        </Stack>
                      </TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          label={v.w9_on_file ? "on file" : "missing"}
                          color={v.w9_on_file ? "success" : "error"}
                          variant={v.w9_on_file ? "outlined" : "filled"}
                          sx={{ height: 22, fontSize: "0.7rem", fontWeight: 600 }}
                        />
                      </TableCell>
                      <TableCell sx={{ fontVariantNumeric: "tabular-nums" }}>
                        {v.payment_count}
                      </TableCell>
                      <TableCell
                        align="right"
                        sx={{
                          fontFamily: "var(--font-geist-mono)",
                          fontVariantNumeric: "tabular-nums",
                          fontWeight: 600,
                        }}
                      >
                        {cents(v.total_paid_cents)}
                      </TableCell>
                      <TableCell align="right">
                        {v.anomaly_count > 0 ? (
                          <Chip
                            size="small"
                            color="error"
                            icon={<WarningAmberIcon sx={{ fontSize: 14 }} />}
                            label={v.anomaly_count}
                            sx={{ height: 22, fontSize: "0.7rem", fontWeight: 600 }}
                          />
                        ) : (
                          <Typography variant="caption" sx={{ color: "text.disabled" }}>
                            0
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        <Typography variant="caption" sx={{ color: "text.secondary" }}>
                          {ago(v.last_paid_at)}
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      </Box>
    </Box>
  );
}
