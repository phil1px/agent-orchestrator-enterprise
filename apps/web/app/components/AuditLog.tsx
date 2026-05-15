"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import type { AuditEntry } from "../../lib/api";
import { ACTOR_COLOR, ACTOR_LABEL, getMemoryLookup } from "../../lib/api";
import MemoryPill from "./MemoryPill";

interface Props {
  audit: AuditEntry[];
}

function formatTime(ts: string) {
  const d = new Date(ts);
  return d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
}

function isFresh(ts: string) {
  return Date.now() - new Date(ts).getTime() < 5000;
}

export default function AuditLog({ audit }: Props) {
  const [expanded, setExpanded] = useState<Set<number>>(new Set());

  // newest first
  const sorted = [...audit].sort((a, b) => b.id - a.id);

  return (
    <aside className="flex h-full flex-col border-l border-zinc-800 bg-zinc-950/60">
      <div className="border-b border-zinc-800 px-4 py-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
          Audit log
        </h2>
        <p className="mt-0.5 text-[11px] text-zinc-500">
          Immutable, append-only. {audit.length} entr{audit.length === 1 ? "y" : "ies"}.
        </p>
      </div>

      <div className="flex-1 overflow-y-auto">
        {sorted.length === 0 && (
          <p className="px-4 py-3 text-xs italic text-zinc-500">No audit entries yet.</p>
        )}
        {sorted.map((a) => {
          const isOpen = expanded.has(a.id);
          const fresh = isFresh(a.timestamp);
          return (
            <div
              key={a.id}
              className={`border-b border-zinc-900 px-4 py-2.5 transition ${
                fresh ? "bg-blue-500/5" : ""
              }`}
            >
              <div className="flex items-start gap-2">
                <button
                  onClick={() => {
                    const next = new Set(expanded);
                    next.has(a.id) ? next.delete(a.id) : next.add(a.id);
                    setExpanded(next);
                  }}
                  className="mt-0.5"
                >
                  <ChevronRight
                    className={`h-3.5 w-3.5 text-zinc-500 transition-transform ${
                      isOpen ? "rotate-90" : ""
                    }`}
                  />
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-[11px]">
                    <span
                      className={`rounded px-1.5 py-0.5 font-semibold ${ACTOR_COLOR[a.actor]}`}
                    >
                      {ACTOR_LABEL[a.actor]}
                    </span>
                    <span className="font-mono text-zinc-400">{a.action}</span>
                    <span className="ml-auto font-mono text-zinc-600">
                      {formatTime(a.timestamp)}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[12px] leading-snug text-zinc-300">
                    {a.reasoning}
                  </p>
                  {(() => {
                    const memory = getMemoryLookup(a.payload);
                    return memory ? (
                      <div className="mt-1.5">
                        <MemoryPill memory={memory} compact />
                      </div>
                    ) : null;
                  })()}
                  {isOpen && (
                    <pre className="mt-2 max-h-64 overflow-auto rounded bg-zinc-900 p-2 text-[10.5px] leading-snug text-zinc-300">
                      {JSON.stringify(a.payload, null, 2)}
                    </pre>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
