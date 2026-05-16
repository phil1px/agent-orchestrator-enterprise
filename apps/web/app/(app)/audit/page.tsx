"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Alert,
  Box,
  Button,
  Chip,
  Collapse,
  IconButton,
  InputAdornment,
  List,
  ListItem,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import DownloadIcon from "@mui/icons-material/Download";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import ClearIcon from "@mui/icons-material/Clear";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import {
  api,
  ACTOR_CHIP_COLOR,
  ACTOR_LABEL,
  getMemoryLookup,
  type Actor,
  type AuditEntry,
} from "../../../lib/api";
import MemoryPill from "../../components/MemoryPill";
import PageHeader from "../../components/PageHeader";

const POLL_MS = 2000;
const SEARCH_DEBOUNCE_MS = 200;

const ACTOR_OPTIONS: ("all" | Actor)[] = [
  "all",
  "intake_agent",
  "compliance_agent",
  "finance_agent",
  "human",
  "orchestrator",
];

function formatTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString("en-US", {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

export default function AuditPage() {
  const [mounted, setMounted] = useState(false);
  const [actor, setActor] = useState<"all" | Actor>("all");
  const [searchInput, setSearchInput] = useState("");
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<AuditEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());

  useEffect(() => {
    setMounted(true);
  }, []);

  // Debounce search input -> q
  useEffect(() => {
    const t = setTimeout(() => setQ(searchInput.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [searchInput]);

  // Poll the audit log with current filters
  useEffect(() => {
    if (!mounted) return;
    let alive = true;
    const tick = async () => {
      try {
        const data = await api.audit({ actor, q, limit: 500 });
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
  }, [mounted, actor, q]);

  const csvHref = useMemo(() => api.auditCsvUrl({ actor, q }), [actor, q]);

  const toggleExpanded = (id: number) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  if (!mounted) {
    return (
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", flex: 1 }}>
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          Loading audit log…
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
      <PageHeader
        title="Audit Log"
        subtitle="Append-only record of every agent action and human decision across all tasks"
      />

      {/* Filter bar */}
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={1.5}
        alignItems={{ xs: "stretch", sm: "center" }}
        sx={{
          px: { xs: 2, md: 3 },
          py: 1.5,
          borderBottom: "1px solid",
          borderColor: "divider",
          bgcolor: "background.paper",
        }}
      >
        <TextField
          select
          size="small"
          value={actor}
          onChange={(e) => setActor(e.target.value as "all" | Actor)}
          sx={{ minWidth: 180 }}
        >
          {ACTOR_OPTIONS.map((a) => (
            <MenuItem key={a} value={a}>
              {a === "all" ? "All actors" : ACTOR_LABEL[a]}
            </MenuItem>
          ))}
        </TextField>

        <TextField
          size="small"
          fullWidth
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search reasoning or action…"
          sx={{ maxWidth: 480 }}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon sx={{ fontSize: 18, color: "text.secondary" }} />
                </InputAdornment>
              ),
              endAdornment: searchInput ? (
                <InputAdornment position="end">
                  <IconButton size="small" onClick={() => setSearchInput("")} aria-label="Clear search">
                    <ClearIcon sx={{ fontSize: 16 }} />
                  </IconButton>
                </InputAdornment>
              ) : null,
            },
          }}
        />

        <Button
          component="a"
          href={csvHref}
          variant="outlined"
          size="small"
          startIcon={<DownloadIcon sx={{ fontSize: 16 }} />}
        >
          Export CSV
        </Button>

        <Box sx={{ flex: 1, display: { xs: "none", sm: "block" } }} />

        <Typography variant="caption" sx={{ color: "text.secondary" }}>
          {rows.length} {rows.length === 1 ? "entry" : "entries"}
        </Typography>
      </Stack>

      {error && (
        <Alert severity="error" sx={{ borderRadius: 0 }}>
          {error}
        </Alert>
      )}

      {/* List */}
      <Box sx={{ flex: 1, overflowY: "auto" }}>
        {rows.length === 0 ? (
          <Typography
            variant="body2"
            sx={{ color: "text.secondary", fontStyle: "italic", px: 3, py: 4 }}
          >
            No entries match the current filters.
          </Typography>
        ) : (
          <List disablePadding>
            {rows.map((r) => {
              const isOpen = expanded.has(r.id);
              const memory = getMemoryLookup(r.payload);
              return (
                <ListItem
                  key={r.id}
                  disableGutters
                  sx={{
                    flexDirection: "column",
                    alignItems: "stretch",
                    px: { xs: 2, md: 3 },
                    py: 1.5,
                    borderBottom: "1px solid",
                    borderColor: "divider",
                    "&:hover": { bgcolor: "action.hover" },
                  }}
                >
                  <Box
                    component="button"
                    onClick={() => toggleExpanded(r.id)}
                    sx={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 1,
                      width: "100%",
                      textAlign: "left",
                      bgcolor: "transparent",
                      border: "none",
                      p: 0,
                      cursor: "pointer",
                      color: "inherit",
                      font: "inherit",
                    }}
                  >
                    <ChevronRightIcon
                      sx={{
                        fontSize: 16,
                        mt: 0.25,
                        color: "text.secondary",
                        transform: isOpen ? "rotate(90deg)" : "none",
                        transition: "transform 0.2s",
                        flexShrink: 0,
                      }}
                    />
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Stack
                        direction="row"
                        spacing={1}
                        alignItems="center"
                        flexWrap="wrap"
                      >
                        <Chip
                          size="small"
                          color={ACTOR_CHIP_COLOR[r.actor]}
                          variant="outlined"
                          label={ACTOR_LABEL[r.actor]}
                          sx={{
                            height: 20,
                            fontSize: "0.7rem",
                            "& .MuiChip-label": { px: 0.85 },
                          }}
                        />
                        <Typography
                          variant="caption"
                          sx={{ fontFamily: "var(--font-geist-mono)", color: "text.secondary" }}
                        >
                          {r.action}
                        </Typography>
                        <Chip
                          component={Link}
                          href={`/queue?task=${r.task_id}`}
                          onClick={(e) => e.stopPropagation()}
                          size="small"
                          variant="outlined"
                          clickable
                          icon={<OpenInNewIcon sx={{ fontSize: 12 }} />}
                          label={`task #${r.task_id}`}
                          sx={{
                            height: 20,
                            fontSize: "0.7rem",
                            fontFamily: "var(--font-geist-mono)",
                            "& .MuiChip-label": { px: 0.85 },
                          }}
                        />
                        <Typography
                          variant="caption"
                          sx={{
                            ml: "auto",
                            fontFamily: "var(--font-geist-mono)",
                            color: "text.disabled",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {formatTime(r.timestamp)}
                        </Typography>
                      </Stack>
                      <Typography
                        variant="body2"
                        sx={{
                          mt: 0.75,
                          color: "text.primary",
                          lineHeight: 1.45,
                          display: "-webkit-box",
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: "vertical",
                          overflow: "hidden",
                        }}
                      >
                        {r.reasoning}
                      </Typography>
                      {memory && (
                        <Box sx={{ mt: 1 }}>
                          <MemoryPill memory={memory} compact />
                        </Box>
                      )}
                    </Box>
                  </Box>
                  <Collapse in={isOpen}>
                    <Box
                      component="pre"
                      sx={{
                        m: 0,
                        ml: 3,
                        mt: 1.25,
                        maxHeight: 288,
                        overflow: "auto",
                        bgcolor: "background.default",
                        border: "1px solid",
                        borderColor: "divider",
                        borderRadius: 1,
                        p: 1.25,
                        fontSize: "0.7rem",
                        fontFamily: "var(--font-geist-mono)",
                        color: "text.secondary",
                        lineHeight: 1.5,
                      }}
                    >
                      {JSON.stringify(r.payload, null, 2)}
                    </Box>
                  </Collapse>
                </ListItem>
              );
            })}
          </List>
        )}
      </Box>
    </Box>
  );
}
