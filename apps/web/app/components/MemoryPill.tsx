"use client";

import { useState } from "react";
import { Brain } from "lucide-react";
import type { MemoryLookup } from "../../lib/api";
import { cents } from "../../lib/api";

interface Props {
  memory: MemoryLookup;
  /** Compact = small inline pill in audit log; default = pill + expanded summary in agent stream. */
  compact?: boolean;
}

export default function MemoryPill({ memory, compact = false }: Props) {
  const [open, setOpen] = useState(false);

  if (memory.is_new_vendor) {
    return (
      <span className="inline-flex items-center gap-1 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10.5px] font-medium text-amber-200 ring-1 ring-amber-500/40">
        <Brain className="h-3 w-3" />
        Memory: new vendor — no history
      </span>
    );
  }

  const label = `Memory accessed: ${memory.count} prior payment${memory.count === 1 ? "" : "s"} (avg ${cents(memory.avg_cents)})`;

  if (compact) {
    return (
      <span className="inline-flex items-center gap-1 rounded bg-fuchsia-600/20 px-1.5 py-0.5 text-[10.5px] font-medium text-fuchsia-200 ring-1 ring-fuchsia-500/40">
        <Brain className="h-3 w-3" />
        {label}
      </span>
    );
  }

  return (
    <div className="rounded border border-fuchsia-500/30 bg-fuchsia-600/10 p-2">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between text-left"
      >
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-fuchsia-200">
          <Brain className="h-3.5 w-3.5" />
          {label}
          {memory.anomaly_count > 0 && (
            <span className="ml-1 rounded bg-rose-500/30 px-1 py-0.5 text-[9.5px] text-rose-200 ring-1 ring-rose-500/40">
              {memory.anomaly_count} prior anomaly
            </span>
          )}
        </span>
        <span className="text-[10px] text-fuchsia-300/70">{open ? "hide" : "show"}</span>
      </button>
      {open && (
        <div className="mt-2 space-y-1 text-[11px] text-zinc-300">
          <div>
            Range: <span className="font-mono">{cents(memory.min_cents)}</span> –{" "}
            <span className="font-mono">{cents(memory.max_cents)}</span>
          </div>
          {memory.last_paid_at && (
            <div>Last paid: <span className="font-mono">{memory.last_paid_at.slice(0, 10)}</span></div>
          )}
          {memory.recent_payments.length > 0 && (
            <div>
              <div className="mb-0.5 text-zinc-500 uppercase tracking-wider text-[10px]">Recent</div>
              <ul className="space-y-0.5">
                {memory.recent_payments.map((p, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <span className="font-mono">{cents(p.amount_cents)}</span>
                    <span className="text-zinc-500">·</span>
                    <span className="text-zinc-500 font-mono">{p.paid_at}</span>
                    {p.was_anomaly && (
                      <span className="rounded bg-rose-500/30 px-1 text-[9.5px] text-rose-200">anomaly</span>
                    )}
                    {p.note && <span className="truncate text-zinc-500">{p.note}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
