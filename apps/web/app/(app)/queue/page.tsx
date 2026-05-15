"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";

// Skip SSR entirely so the initial HTML is empty - that way browser extensions
// (Dark Reader, Grammarly, etc.) can't introduce hydration mismatches by
// modifying the DOM before React hydrates.
import {
  api,
  cents,
  streamTask,
  STATUS_STYLES,
  type Actor,
  type ApprovalDecision,
  type AuditEntry,
  type Invoice,
  type Task,
  type WorkflowNode,
} from "../../../lib/api";
import Queue from "../../components/Queue";
import WorkflowGraph from "../../components/WorkflowGraph";
import AgentStream from "../../components/AgentStream";
import AuditLog from "../../components/AuditLog";
import ApprovalModal from "../../components/ApprovalModal";
import { useToast } from "../../components/Toast";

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

  // Render an empty shell on the server so extensions can't poison hydration.
  if (!mounted) {
    return <main className="flex h-screen items-center justify-center text-zinc-500 text-sm">Loading dashboard…</main>;
  }

  return (
    <main className="flex h-full flex-col">
      {/* Page header - sidebar handles brand, this is the page identity */}
      <header className="flex shrink-0 items-center justify-between border-b border-zinc-800 bg-zinc-950 px-6 py-3">
        <div>
          <h1 className="text-base font-semibold text-zinc-100">Queue</h1>
          <p className="text-[11px] text-zinc-500">
            Live workflow view - agents collaborating on subcontractor invoices
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span
            className={`flex items-center gap-1.5 rounded px-2 py-1 ${
              healthy === false
                ? "bg-rose-900/40 text-rose-200 ring-1 ring-rose-500/40"
                : healthy === true
                ? "bg-emerald-900/40 text-emerald-200 ring-1 ring-emerald-500/40"
                : "bg-zinc-800 text-zinc-400"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                healthy === false ? "bg-rose-400" : healthy ? "bg-emerald-400" : "bg-zinc-500"
              }`}
            />
            {healthy === false ? "API offline" : healthy ? "API connected" : "Connecting…"}
          </span>
          <button
            onClick={refresh}
            className="inline-flex items-center gap-1 rounded bg-zinc-800 px-2 py-1 text-zinc-300 hover:bg-zinc-700"
          >
            <RefreshCw className="h-3 w-3" /> Refresh
          </button>
        </div>
      </header>

      {/* Three-pane body */}
      <div className="grid min-h-0 flex-1 grid-cols-[280px_1fr_360px]">
        <Queue
          invoices={invoices}
          tasks={tasks}
          selectedTaskId={selectedTaskId}
          onSelectTask={setSelectedTaskId}
          onStartInvoice={handleStartInvoice}
          starting={starting}
        />

        {/* Center: graph + stream */}
        <section className="flex min-h-0 flex-col gap-3 p-4">
          {selectedTask ? (
            <>
              <div className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900/40 px-4 py-2.5">
                <div>
                  <div className="text-sm font-semibold text-zinc-100">
                    Task #{selectedTask.id} · {selectedTask.vendor}
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    {selectedTask.project_code} · {cents(selectedTask.amount_cents)}
                  </div>
                </div>
                <span
                  className={`rounded px-2 py-0.5 text-xs font-medium ${
                    STATUS_STYLES[selectedTask.status].cls
                  }`}
                >
                  {STATUS_STYLES[selectedTask.status].label}
                </span>
              </div>

              {selectedTask.status === "awaiting_approval" && !showApproval && (
                <div className="flex items-center justify-between rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2.5">
                  <div className="flex items-center gap-2 text-sm text-amber-100">
                    <span className="text-base">⚠</span>
                    <span>This task is paused and waiting for your approval.</span>
                  </div>
                  <button
                    onClick={reopenModal}
                    className="rounded bg-amber-500/30 px-3 py-1 text-xs font-semibold text-amber-100 ring-1 ring-amber-500/50 hover:bg-amber-500/50"
                  >
                    Review approval
                  </button>
                </div>
              )}

              <WorkflowGraph currentNode={currentNode} visited={visited} />

              <div className="min-h-0 flex-1">
                <AgentStream audit={audit} liveActor={liveActor} liveText={liveText} />
              </div>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900/40 text-sm text-zinc-500">
              Select a task or start an invoice from the queue.
            </div>
          )}
        </section>

        <AuditLog audit={audit} />
      </div>

      {showApproval && selectedTask && (
        <ApprovalModal
          task={selectedTask}
          onSubmit={handleApprove}
          onClose={dismissModal}
        />
      )}
    </main>
  );
}
