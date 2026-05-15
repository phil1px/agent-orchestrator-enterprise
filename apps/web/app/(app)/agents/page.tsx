"use client";

import { useEffect, useState } from "react";
import { Bot, Cpu, Wrench, Plus } from "lucide-react";
import { api, ACTOR_COLOR, type AgentInfo } from "../../../lib/api";

const POLL_MS = 5000;

function ago(iso: string | null): string {
  if (!iso) return "never";
  const diff = Date.now() - new Date(iso).getTime();
  const sec = Math.floor(diff / 1000);
  if (sec < 5) return "just now";
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  return `${Math.floor(hr / 24)}d ago`;
}

export default function AgentsPage() {
  const [mounted, setMounted] = useState(false);
  const [rows, setRows] = useState<AgentInfo[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    let alive = true;
    const tick = async () => {
      try {
        const data = await api.agents();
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
  }, [mounted]);

  if (!mounted) {
    return <main className="flex h-full items-center justify-center text-zinc-500 text-sm">Loading agents…</main>;
  }

  return (
    <main className="flex h-full flex-col overflow-hidden">
      <header className="border-b border-zinc-800 px-6 py-4">
        <h1 className="text-base font-semibold text-zinc-100">Agents</h1>
        <p className="text-[11px] text-zinc-500">
          Specialist agents collaborating in the workflow - each is a single Python file
        </p>
      </header>

      {error && (
        <div className="border-b border-rose-500/40 bg-rose-500/10 px-6 py-2 text-[12px] text-rose-200">
          {error}
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-6">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {rows.map((a) => (
            <article
              key={a.actor}
              className="flex flex-col rounded-lg border border-zinc-800 bg-zinc-900/40 p-4"
            >
              <header className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-md ${ACTOR_COLOR[a.actor]}`}
                  >
                    <Bot className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-zinc-100 leading-none">
                      {a.name}
                    </div>
                    <div className="mt-1 font-mono text-[10px] text-zinc-500">{a.actor}</div>
                  </div>
                </div>
                <span className="flex items-center gap-1.5 text-[10.5px] text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  {a.status}
                </span>
              </header>

              <p className="mt-3 text-[12.5px] leading-snug text-zinc-300">{a.role}</p>

              <div className="mt-3 space-y-1.5 text-[11px] text-zinc-400">
                <div className="flex items-start gap-1.5">
                  <Cpu className="mt-0.5 h-3 w-3 shrink-0 text-zinc-500" />
                  <span className="font-mono">{a.model}</span>
                </div>
                <div className="flex items-start gap-1.5">
                  <Wrench className="mt-0.5 h-3 w-3 shrink-0 text-zinc-500" />
                  <span className="font-mono break-all">{a.tools}</span>
                </div>
              </div>

              <div className="mt-auto grid grid-cols-2 gap-2 border-t border-zinc-800/80 pt-3 text-[11px]">
                <div>
                  <div className="text-zinc-500">Today</div>
                  <div className="mt-0.5 text-base font-semibold text-zinc-100 tabular-nums">
                    {a.count_today}
                  </div>
                </div>
                <div>
                  <div className="text-zinc-500">Lifetime</div>
                  <div className="mt-0.5 text-base font-semibold text-zinc-100 tabular-nums">
                    {a.total_actions}
                  </div>
                </div>
              </div>
              <div className="mt-2 text-[10.5px] text-zinc-500">
                Last active {ago(a.last_active_at)}
              </div>
            </article>
          ))}
        </div>

        {/* Extensibility footer */}
        <div className="mt-6 rounded-lg border border-dashed border-zinc-700 bg-zinc-900/20 p-5">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-blue-600/20 ring-1 ring-blue-500/40">
              <Plus className="h-4 w-4 text-blue-300" />
            </div>
            <div className="flex-1 text-[13px] leading-snug text-zinc-300">
              <div className="font-semibold text-zinc-100">Add a fourth agent</div>
              <p className="mt-1 text-[12.5px] text-zinc-400">
                Drop a file in <code className="rounded bg-zinc-900 px-1 py-0.5 font-mono text-[11.5px] text-zinc-200">apps/api/agents/&lt;name&gt;.py</code>{" "}
                exposing a <code className="rounded bg-zinc-900 px-1 py-0.5 font-mono text-[11.5px] text-zinc-200">run()</code> function and a{" "}
                <code className="rounded bg-zinc-900 px-1 py-0.5 font-mono text-[11.5px] text-zinc-200">with_structured_output()</code> schema. Wire it as a node in{" "}
                <code className="rounded bg-zinc-900 px-1 py-0.5 font-mono text-[11.5px] text-zinc-200">orchestrator.py</code>{" "}
                - the audit log, streaming, and approval gate work for free.
              </p>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
