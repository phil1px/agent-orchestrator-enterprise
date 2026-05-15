"use client";

import { useEffect, useRef } from "react";
import type { Actor, AuditEntry } from "../../lib/api";
import { ACTOR_COLOR, ACTOR_LABEL, getMemoryLookup } from "../../lib/api";
import MemoryPill from "./MemoryPill";

interface Props {
  audit: AuditEntry[];
  /** Live, in-progress narrative tokens from the agent currently "thinking".
   * Cleared once the matching audit entry arrives. */
  liveText?: string;
  liveActor?: Actor | null;
}

export default function AgentStream({ audit, liveText, liveActor }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  // auto-scroll to bottom on new entries OR new live tokens
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [audit.length, liveText]);

  const hasLive = !!liveActor && !!liveText && liveText.length > 0;

  return (
    <div className="flex h-full flex-col rounded-lg border border-zinc-800 bg-zinc-900/40">
      <div className="border-b border-zinc-800 px-3 py-2 flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
          Agent reasoning stream
        </h3>
        {hasLive && (
          <span className="flex items-center gap-1.5 text-[11px] text-zinc-500">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            {liveActor && ACTOR_LABEL[liveActor]} thinking…
          </span>
        )}
      </div>
      <div ref={ref} className="flex-1 overflow-y-auto p-3 text-sm space-y-3">
        {audit.length === 0 && !hasLive ? (
          <p className="text-zinc-500 italic text-xs">
            Select a running task or start an invoice to see agents reason here.
          </p>
        ) : (
          <>
            {audit.map((a) => {
              const memory = getMemoryLookup(a.payload);
              return (
                <div key={a.id} className="rounded border border-zinc-800/60 bg-zinc-950/60 p-2.5">
                  <div className="mb-1 flex items-center gap-2">
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${ACTOR_COLOR[a.actor]}`}
                    >
                      {ACTOR_LABEL[a.actor]}
                    </span>
                    <span className="font-mono text-[10px] text-zinc-500">{a.action}</span>
                  </div>
                  {memory && (
                    <div className="mb-2">
                      <MemoryPill memory={memory} />
                    </div>
                  )}
                  <p className="text-[13px] leading-snug text-zinc-200 whitespace-pre-wrap">{a.reasoning}</p>
                </div>
              );
            })}
            {hasLive && liveActor && (
              <div className="rounded border border-emerald-500/40 bg-emerald-500/5 p-2.5">
                <div className="mb-1 flex items-center gap-2">
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${ACTOR_COLOR[liveActor]}`}
                  >
                    {ACTOR_LABEL[liveActor]}
                  </span>
                  <span className="font-mono text-[10px] text-emerald-400">streaming…</span>
                </div>
                <p className="text-[13px] leading-snug text-zinc-100 whitespace-pre-wrap">
                  {liveText}
                  <span className="inline-block w-1.5 h-3.5 align-middle bg-emerald-400 ml-0.5 animate-pulse" />
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
