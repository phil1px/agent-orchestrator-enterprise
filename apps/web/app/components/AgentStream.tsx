"use client";

import { useEffect, useRef } from "react";
import type { AuditEntry } from "../../lib/api";
import { ACTOR_COLOR, ACTOR_LABEL } from "../../lib/api";

interface Props {
  audit: AuditEntry[];
}

export default function AgentStream({ audit }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  // auto-scroll to bottom on new entries
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [audit.length]);

  return (
    <div className="flex h-full flex-col rounded-lg border border-zinc-800 bg-zinc-900/40">
      <div className="border-b border-zinc-800 px-3 py-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
          Agent reasoning stream
        </h3>
      </div>
      <div ref={ref} className="flex-1 overflow-y-auto p-3 text-sm space-y-3">
        {audit.length === 0 ? (
          <p className="text-zinc-500 italic text-xs">
            Select a running task or start an invoice to see agents reason here.
          </p>
        ) : (
          audit.map((a) => (
            <div key={a.id} className="rounded border border-zinc-800/60 bg-zinc-950/60 p-2.5">
              <div className="mb-1 flex items-center gap-2">
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${ACTOR_COLOR[a.actor]}`}
                >
                  {ACTOR_LABEL[a.actor]}
                </span>
                <span className="font-mono text-[10px] text-zinc-500">{a.action}</span>
              </div>
              <p className="text-[13px] leading-snug text-zinc-200">{a.reasoning}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
