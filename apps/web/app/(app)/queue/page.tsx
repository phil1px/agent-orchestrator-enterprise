"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";
import {
  api,
  cents,
  streamTask,
  STATUS_STYLES,
  type Actor,
  type ApprovalDecision,
  type AuditEntry,
  type Invoice,
  type InvoiceStatus,
  type Task,
  type WorkflowNode,
} from "../../../lib/api";
import Queue from "../../components/Queue";
import WorkflowGraph from "../../components/WorkflowGraph";
import AgentStream from "../../components/AgentStream";
import AuditLog from "../../components/AuditLog";
import ApprovalModal from "../../components/ApprovalModal";
import { useToast } from "../../components/Toast";
import PageHeader from "../../components/PageHeader";

const STATUS_COLOR: Record<InvoiceStatus, "default" | "info" | "warning" | "success" | "error"> = {
  pending: "default",
  running: "info",
  awaiting_approval: "warning",
  approved: "success",
  rejected: "error",
  blocked: "error",
};

const POLL_INTERVAL_MS = 1000;

export default function DashboardPage() {
  const toast = useToast();
  const [mounted, setMounted] = useState(false);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [starting, setStarting] = useState<number | null>(null);
  const [healthy, setHealthy] = useState<boolean | null>(null);
  const [showApproval, setShowApproval] = useState(false);

  const lastTaskIdsRef = useRef<Set<number>>(new Set());
  // Track which awaiting tasks the user has already dismissed without deciding
  // - so we don't keep re-opening the modal on every poll / re-render.
  const [dismissedTaskIds, setDismissedTaskIds] = useState<Set<number>>(new Set());

  // Live streaming state - the agent currently typing and the accumulated text
  // since the last bubble was finalized into an audit entry.
  const [liveActor, setLiveActor] = useState<Actor | null>(null);
  const [liveText, setLiveText] = useState<string>("");

  useEffect(() => {
    setMounted(true);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const [invs, tks] = await Promise.all([api.listInvoices(), api.listTasks()]);
      setInvoices(invs);
      setTasks(tks);
      setHealthy(true);

      // auto-select latest task if none selected
      if (selectedTaskId === null && tks.length > 0) {
        setSelectedTaskId(tks[0].id);
      }

      // detect newly created tasks for auto-select
      const currentIds = new Set(tks.map((t) => t.id));
      const newIds = [...currentIds].filter((id) => !lastTaskIdsRef.current.has(id));
      if (newIds.length > 0) {
        setSelectedTaskId(Math.max(...newIds));
      }
      lastTaskIdsRef.current = currentIds;
    } catch {
      // Don't toast - polling failures would spam. Sidebar's "API offline"
      // indicator already covers it.
      setHealthy(false);
    }
  }, [selectedTaskId]);

  // initial + polling
  useEffect(() => {
    refresh();
    const id = setInterval(refresh, POLL_INTERVAL_MS);
    return () => clearInterval(id);
  }, [refresh]);

  const selectedTask = useMemo(
    () => tasks.find((t) => t.id === selectedTaskId) ?? null,
    [tasks, selectedTaskId],
  );

  // Open an SSE stream for the selected task whenever it's actively running.
  // Tokens accumulate per-actor; finalized audit entries clear the live bubble.
  useEffect(() => {
    const id = selectedTask?.id;
    const status = selectedTask?.status;
    if (id == null || (status !== "running" && status !== "pending")) {
      return;
    }
    setLiveActor(null);
    setLiveText("");
    const close = streamTask(id, {
      onActive: (actor) => {
        // New actor took over - flush prior buffer.
        if (actor !== null) {
          setLiveActor(actor);
          setLiveText("");
        }
      },
      onToken: (chunk) => {
        setLiveActor(chunk.actor);
        setLiveText((prev) => prev + chunk.chunk);
      },
      onAudit: () => {
        // The matching audit entry will arrive via the next refresh() - clear
        // the streaming bubble so we don't double-render the same reasoning.
        setLiveActor(null);
        setLiveText("");
        refresh();
      },
      onTask: () => {
        refresh();
      },
      onDone: () => {
        setLiveActor(null);
        setLiveText("");
        refresh();
      },
    });
    return () => {
      close();
      setLiveActor(null);
      setLiveText("");
    };
  }, [selectedTask?.id, selectedTask?.status, refresh]);

  // Auto-open the modal when a task first becomes awaiting_approval, but
  // never re-open it after the user has explicitly dismissed it for that task.
  // The user can re-open via the "Review approval" banner in the center pane.
  useEffect(() => {
    const id = selectedTask?.id ?? null;
    if (
      selectedTask?.status === "awaiting_approval" &&
      id !== null &&
      !dismissedTaskIds.has(id)
    ) {
      setShowApproval(true);
    } else if (selectedTask?.status !== "awaiting_approval") {
      setShowApproval(false);
    }
  }, [selectedTask?.id, selectedTask?.status, dismissedTaskIds]);

  const dismissModal = () => {
    if (selectedTask) {
      setDismissedTaskIds((prev) => new Set(prev).add(selectedTask.id));
    }
    setShowApproval(false);
  };

  const reopenModal = () => {
    if (!selectedTask) return;
    setDismissedTaskIds((prev) => {
      const next = new Set(prev);
      next.delete(selectedTask.id);
      return next;
    });
    setShowApproval(true);
  };

  const handleStartInvoice = async (invoiceId: number) => {
    const inv = invoices.find((i) => i.id === invoiceId);
    setStarting(invoiceId);
    try {
      const newTask = await api.startInvoice(invoiceId);
      setSelectedTaskId(newTask.id);
      toast.info(`Workflow started for ${inv?.vendor ?? "invoice"} (task #${newTask.id})`);
      await refresh();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setStarting(null);
    }
  };

  const handleApprove = async (
    decision: ApprovalDecision,
    note: string,
    edited?: Record<string, unknown>,
  ) => {
    if (!selectedTask) return;
    try {
      await api.approve(selectedTask.id, {
        decision,
        human_note: note,
        edited_payload: edited,
      });
      // Mark this task as dismissed so the polling tick doesn't auto-reopen the
      // modal during the brief window when the backend is still resuming the
      // graph and `status` is still "awaiting_approval". Re-runs create new
      // task IDs, so this doesn't break the "Run again" flow.
      setDismissedTaskIds((prev) => new Set(prev).add(selectedTask.id));
      setShowApproval(false);
      const verb = decision === "approve" ? "Approved" : decision === "reject" ? "Rejected" : "Submitted";
      const vendor = selectedTask.vendor ?? `task #${selectedTask.id}`;
      toast.success(`${verb} ${vendor}${edited ? " with edits" : ""}`);
      await refresh();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  const audit = selectedTask?.audit ?? [];
  const visited = useMemo<Set<WorkflowNode>>(() => {
    const s = new Set<WorkflowNode>();
    audit.forEach((a) => s.add(a.node));
    return s;
  }, [audit]);
  const currentNode = selectedTask?.current_node ?? null;

  if (!mounted) {
    return (
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", flex: 1 }}>
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          Loading queue…
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
      <PageHeader
        title="Queue"
        subtitle="Live workflow view — agents collaborating on subcontractor invoices"
        actions={
          <Stack direction="row" spacing={1} alignItems="center">
            <Chip
              size="small"
              variant="outlined"
              color={healthy === false ? "error" : healthy ? "success" : "default"}
              label={
                healthy === false
                  ? "API offline"
                  : healthy
                  ? "API connected"
                  : "Connecting…"
              }
              sx={{ height: 24 }}
            />
            <Tooltip title="Refresh">
              <IconButton size="small" onClick={refresh} aria-label="Refresh">
                <RefreshIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Stack>
        }
      />

      {/* Three-pane body */}
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          display: "grid",
          gridTemplateColumns: { xs: "1fr", lg: "300px 1fr 360px" },
          gap: 2,
          p: 2,
        }}
      >
        <Queue
          invoices={invoices}
          tasks={tasks}
          selectedTaskId={selectedTaskId}
          onSelectTask={setSelectedTaskId}
          onStartInvoice={handleStartInvoice}
          starting={starting}
        />

        {/* Center: graph + stream */}
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5, minHeight: 0 }}>
          {selectedTask ? (
            <>
              {/* Task header card */}
              <Card sx={{ p: 1.75 }}>
                <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={2}>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                      Task #{selectedTask.id} · {selectedTask.vendor}
                    </Typography>
                    <Typography variant="caption" sx={{ color: "text.secondary" }}>
                      {selectedTask.project_code} · {cents(selectedTask.amount_cents)}
                    </Typography>
                  </Box>
                  <Chip
                    size="small"
                    color={STATUS_COLOR[selectedTask.status]}
                    label={STATUS_STYLES[selectedTask.status].label}
                    variant={
                      selectedTask.status === "approved" || selectedTask.status === "awaiting_approval"
                        ? "filled"
                        : "outlined"
                    }
                    sx={{ fontWeight: 600 }}
                  />
                </Stack>
              </Card>

              {/* Awaiting approval banner */}
              {selectedTask.status === "awaiting_approval" && !showApproval && (
                <Alert
                  severity="warning"
                  variant="outlined"
                  action={
                    <Button color="warning" size="small" variant="contained" onClick={reopenModal}>
                      Review approval
                    </Button>
                  }
                >
                  This task is paused and waiting for your approval.
                </Alert>
              )}

              <WorkflowGraph currentNode={currentNode} visited={visited} />

              <Box sx={{ minHeight: 0, flex: 1 }}>
                <AgentStream audit={audit} liveActor={liveActor} liveText={liveText} />
              </Box>
            </>
          ) : (
            <Card
              sx={{
                flex: 1,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                Select a task or start an invoice from the queue.
              </Typography>
            </Card>
          )}
        </Box>

        <AuditLog audit={audit} />
      </Box>

      {showApproval && selectedTask && (
        <ApprovalModal task={selectedTask} onSubmit={handleApprove} onClose={dismissModal} />
      )}
    </Box>
  );
}
