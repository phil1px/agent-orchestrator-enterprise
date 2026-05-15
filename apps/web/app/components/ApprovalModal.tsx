"use client";

import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import type { Task, ApprovalDecision } from "../../lib/api";
import { cents } from "../../lib/api";

interface Props {
  task: Task;
  onSubmit: (decision: ApprovalDecision, note: string, edited?: Record<string, unknown>) => Promise<void>;
  onClose: () => void;
}

interface ProposedPayment {
  payee?: string;
  amount_cents?: number;
  due_date?: string;
  memo?: string;
  summary?: string;
}

export default function ApprovalModal({ task, onSubmit, onClose }: Props) {
  const [note, setNote] = useState("PE Sarah Chen reviewed and signed off.");
  const [submitting, setSubmitting] = useState<ApprovalDecision | null>(null);

  const compliance = [...task.audit].reverse().find((a) => a.actor === "compliance_agent");
  const intake = [...task.audit].reverse().find((a) => a.actor === "intake_agent");
  const findings = ((compliance?.payload as Record<string, unknown> | undefined)?.findings ?? []) as Array<{
    policy: string;
    severity: string;
    summary: string;
  }>;

  // Pre-drafted payment from enter_review_node, surfaced via task.state
  const proposed = (task.state?.proposed_payment ?? {}) as ProposedPayment;

  // Editable form state - initialised from the proposed draft, kept in sync
  // when the task or its proposed_payment changes (e.g. on re-runs)
  const [amountDollars, setAmountDollars] = useState<string>("");
  const [dueDate, setDueDate] = useState<string>("");
  const [memo, setMemo] = useState<string>("");

  useEffect(() => {
    setAmountDollars(
      typeof proposed.amount_cents === "number"
        ? (proposed.amount_cents / 100).toFixed(2)
        : "",
    );
    setDueDate(proposed.due_date ?? "");
    setMemo(proposed.memo ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task.id]);

  const submit = async (d: ApprovalDecision) => {
    setSubmitting(d);
    try {
      let edited: Record<string, unknown> | undefined;
      if (d === "approve") {
        const editedFields: Record<string, unknown> = {};
        const parsedAmount = Math.round(parseFloat(amountDollars || "0") * 100);
        if (Number.isFinite(parsedAmount) && parsedAmount !== proposed.amount_cents) {
          editedFields.amount_cents = parsedAmount;
        }
        if (dueDate && dueDate !== proposed.due_date) {
          editedFields.due_date = dueDate;
        }
        if (memo !== (proposed.memo ?? "")) {
          editedFields.memo = memo;
        }
        if (Object.keys(editedFields).length > 0) {
          edited = editedFields;
        }
      }
      await onSubmit(d, note, edited);
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl max-h-[92vh] flex flex-col rounded-xl border border-zinc-800 bg-zinc-950 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <div>
            <h3 className="text-base font-semibold text-zinc-100">Approval required</h3>
            <p className="mt-0.5 text-xs text-zinc-400">
              {task.vendor} · {task.project_code} · {cents(task.amount_cents)}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded p-1 text-zinc-500 hover:bg-zinc-900 hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto px-5 py-4">
          {/* Compliance findings */}
          <section>
            <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Compliance findings
            </h4>
            <div className="space-y-1.5">
              {findings.map((f, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2 rounded border border-zinc-800 bg-zinc-900/40 px-3 py-2 text-sm"
                >
                  <span
                    className={`mt-0.5 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      f.severity === "blocking"
                        ? "bg-rose-700/40 text-rose-100"
                        : f.severity === "review"
                        ? "bg-amber-500/30 text-amber-200"
                        : "bg-zinc-700/50 text-zinc-200"
                    }`}
                  >
                    {f.policy}
                  </span>
                  <p className="flex-1 text-zinc-200">{f.summary}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Proposed payment - editable */}
          {proposed.amount_cents !== undefined && (
            <section>
              <div className="mb-2 flex items-center justify-between">
                <h4 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  Proposed payment (drafted by Finance agent - edit if needed)
                </h4>
              </div>
              <div className="rounded border border-zinc-800 bg-zinc-900/40 p-3 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-[11px] uppercase tracking-wider text-zinc-500">Amount (USD)</span>
                    <div className="mt-1 flex items-center rounded border border-zinc-800 bg-zinc-950/80 px-2 focus-within:border-blue-500">
                      <span className="text-zinc-500 text-sm pr-1">$</span>
                      <input
                        type="number"
                        step="0.01"
                        value={amountDollars}
                        onChange={(e) => setAmountDollars(e.target.value)}
                        className="w-full bg-transparent py-1.5 text-sm text-zinc-100 outline-none font-mono"
                      />
                    </div>
                  </label>
                  <label className="block">
                    <span className="text-[11px] uppercase tracking-wider text-zinc-500">Due date</span>
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="mt-1 w-full rounded border border-zinc-800 bg-zinc-950/80 px-2 py-1.5 text-sm text-zinc-100 outline-none focus:border-blue-500"
                    />
                  </label>
                </div>
                <label className="block">
                  <span className="text-[11px] uppercase tracking-wider text-zinc-500">Memo</span>
                  <input
                    type="text"
                    value={memo}
                    onChange={(e) => setMemo(e.target.value)}
                    className="mt-1 w-full rounded border border-zinc-800 bg-zinc-950/80 px-2 py-1.5 text-sm text-zinc-100 outline-none focus:border-blue-500"
                  />
                </label>
                {proposed.payee && (
                  <p className="text-[11px] text-zinc-500">
                    Payee: <span className="text-zinc-300">{proposed.payee}</span>
                  </p>
                )}
                {proposed.summary && (
                  <p className="text-[12px] italic text-zinc-400 leading-snug">
                    Agent's rationale: {proposed.summary}
                  </p>
                )}
              </div>
            </section>
          )}

          {/* Agent reasoning */}
          {compliance && (
            <section>
              <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Compliance agent reasoning
              </h4>
              <p className="rounded border border-zinc-800 bg-zinc-900/40 px-3 py-2 text-sm leading-snug text-zinc-200">
                {compliance.reasoning}
              </p>
            </section>
          )}

          {/* Extracted snapshot */}
          {intake && (
            <section>
              <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Extracted by Intake agent
              </h4>
              <pre className="max-h-40 overflow-auto rounded border border-zinc-800 bg-zinc-900/40 p-3 text-[11px] leading-snug text-zinc-300">
                {JSON.stringify(intake.payload, null, 2)}
              </pre>
            </section>
          )}

          {/* Approver note */}
          <section>
            <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Your note (will appear in audit log)
            </h4>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              className="w-full rounded border border-zinc-800 bg-zinc-900/60 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-blue-500"
            />
          </section>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-zinc-800 px-5 py-3">
          <button
            onClick={() => submit("reject")}
            disabled={submitting !== null}
            className="inline-flex items-center gap-1.5 rounded bg-rose-600/20 px-3 py-1.5 text-sm font-medium text-rose-200 ring-1 ring-rose-500/40 hover:bg-rose-600/40 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
            {submitting === "reject" ? "Rejecting…" : "Reject"}
          </button>
          <button
            onClick={() => submit("approve")}
            disabled={submitting !== null}
            className="inline-flex items-center gap-1.5 rounded bg-emerald-600/30 px-3 py-1.5 text-sm font-medium text-emerald-100 ring-1 ring-emerald-500/40 hover:bg-emerald-600/50 disabled:opacity-50"
          >
            <Check className="h-4 w-4" />
            {submitting === "approve" ? "Approving…" : "Approve"}
          </button>
        </div>
      </div>
    </div>
  );
}
