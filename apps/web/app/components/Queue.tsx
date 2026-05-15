"use client";

import { Building2, Play } from "lucide-react";
import type { Invoice, Task } from "../../lib/api";
import { STATUS_STYLES, cents } from "../../lib/api";

interface Props {
  invoices: Invoice[];
  tasks: Task[];
  selectedTaskId: number | null;
  onSelectTask: (id: number) => void;
  onStartInvoice: (id: number) => void;
  starting: number | null;
}

export default function Queue({
  invoices,
  tasks,
  selectedTaskId,
  onSelectTask,
  onStartInvoice,
  starting,
}: Props) {
  const tasksByInvoice = new Map<number, Task[]>();
  for (const t of tasks) {
    if (!tasksByInvoice.has(t.invoice_id)) tasksByInvoice.set(t.invoice_id, []);
    tasksByInvoice.get(t.invoice_id)!.push(t);
  }

  const pendingApprovals = tasks.filter((t) => t.status === "awaiting_approval").length;

  return (
    <aside className="flex h-full flex-col border-r border-zinc-800 bg-zinc-950/60">
      <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
          Invoice Queue
        </h2>
        {pendingApprovals > 0 && (
          <span className="rounded-full bg-amber-500/30 px-2 py-0.5 text-[11px] font-semibold text-amber-200 ring-1 ring-amber-500/40">
            {pendingApprovals} need approval
          </span>
        )}
      </div>

      <div className="flex-1 overflow-y-auto">
        {invoices.map((inv) => {
          const invTasks = tasksByInvoice.get(inv.id) ?? [];
          const latest = invTasks[0];
          const status = latest?.status ?? inv.status;
          const isStarting = starting === inv.id;

          return (
            <div
              key={inv.id}
              className="border-b border-zinc-900 px-4 py-3 transition hover:bg-zinc-900/50"
            >
              <div className="flex items-start gap-2">
                <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-zinc-100">
                    {inv.vendor}
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-zinc-500">
                    <span>{inv.project_code}</span>
                    <span>•</span>
                    <span className="font-mono text-zinc-300">{cents(inv.amount_cents)}</span>
                    {!inv.vendor_w9_on_file && (
                      <span className="rounded bg-rose-900/40 px-1 text-[10px] font-semibold text-rose-300 ring-1 ring-rose-500/30">
                        no W-9
                      </span>
                    )}
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${STATUS_STYLES[status].cls}`}
                    >
                      {STATUS_STYLES[status].label}
                    </span>

                    <button
                      onClick={() => onStartInvoice(inv.id)}
                      disabled={isStarting}
                      className="inline-flex items-center gap-1 rounded bg-blue-600/20 px-2 py-0.5 text-[11px] font-medium text-blue-200 ring-1 ring-blue-500/40 transition hover:bg-blue-600/40 disabled:opacity-50"
                    >
                      <Play className="h-3 w-3" />
                      {isStarting ? "Starting…" : latest ? "Run again" : "Start workflow"}
                    </button>

                    {latest && (
                      <button
                        onClick={() => onSelectTask(latest.id)}
                        className={`text-[11px] font-medium underline-offset-2 hover:underline ${
                          selectedTaskId === latest.id ? "text-blue-400" : "text-zinc-400"
                        }`}
                      >
                        view #{latest.id}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
