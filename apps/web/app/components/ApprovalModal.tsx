"use client";

import { useState } from "react";
import { Check, X, Pencil } from "lucide-react";
import type { Task, ApprovalDecision } from "../../lib/api";
import { ACTOR_COLOR, ACTOR_LABEL, cents } from "../../lib/api";

interface Props {
  task: Task;
  onSubmit: (decision: ApprovalDecision, note: string, edited?: Record<string, unknown>) => Promise<void>;
  onClose: () => void;
}

export default function ApprovalModal({ task, onSubmit, onClose }: Props) {
  const [note, setNote] = useState("PE Sarah Chen reviewed and signed off.");
  const [editing, setEditing] = useState(false);
  const [submitting, setSubmitting] = useState<ApprovalDecision | null>(null);

  // Find the latest compliance audit + extracted data
  const compliance = [...task.audit].reverse().find((a) => a.actor === "compliance_agent");
  const intake = [...task.audit].reverse().find((a) => a.actor === "intake_agent");
  const findings = ((compliance?.payload as Record<string, unknown> | undefined)?.findings ?? []) as Array<{
    policy: string;
    severity: string;
    summary: string;
  }>;

  const submit = async (d: ApprovalDecision) => {
    setSubmitting(d);
    try {
      await onSubmit(d, note);
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl rounded-xl border border-zinc-800 bg-zinc-950 shadow-2xl">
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

        <div className="space-y-4 px-5 py-4">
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
