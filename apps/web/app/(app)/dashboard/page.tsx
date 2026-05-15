"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Ban,
  DollarSign,
  Timer,
  AlertTriangle,
  Brain,
  Activity,
} from "lucide-react";
import { api, ACTOR_LABEL, ACTOR_COLOR, cents, type Metrics } from "../../../lib/api";

const POLL_MS = 2000;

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
  const day = Math.floor(hr / 24);
  return `${day}d ago`;
}

function Tile({
  icon: Icon,
  label,
  value,
  hint,
  accent,
}: {
  icon: typeof CheckCircle2;
  label: string;
  value: string | number;
  hint?: string;
  accent: string;
}) {
  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-4">
      <div className="flex items-center justify-between">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
          {label}
        </div>
        <div className={`flex h-7 w-7 items-center justify-center rounded ${accent}`}>
          <Icon className="h-3.5 w-3.5" />
        </div>
      </div>
      <div className="mt-2 text-2xl font-semibold text-zinc-100 tabular-nums">{value}</div>
      {hint && <div className="mt-1 text-[11px] text-zinc-500">{hint}</div>}
    </div>
  );
}

export default function DashboardPage() {
  const [mounted, setMounted] = useState(false);
  const [m, setM] = useState<Metrics | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
    let alive = true;
    const tick = async () => {
      try {
        const data = await api.metrics();
        if (alive) {
          setM(data);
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
  }, []);

  if (!mounted) {
    return <main className="flex h-full items-center justify-center text-zinc-500 text-sm">Loading dashboard…</main>;
  }

  return (
    <main className="flex h-full flex-col overflow-hidden">
      <header className="border-b border-zinc-800 px-6 py-4">
        <h1 className="text-base font-semibold text-zinc-100">Dashboard</h1>
        <p className="text-[11px] text-zinc-500">
          Live operational metrics - refreshes every {POLL_MS / 1000}s
        </p>
      </header>

      <div className="flex-1 overflow-y-auto p-6">
        {error && (
          <div className="mb-4 rounded border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-[12px] text-rose-200">
            {error}
          </div>
        )}

        {!m ? (
          <p className="text-sm text-zinc-500">Loading metrics…</p>
        ) : (
          <div className="space-y-6">
            {/* KPI tiles */}
            <section>
              <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Today
              </h2>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
                <Tile
                  icon={Activity}
                  label="Tasks Today"
                  value={m.tasks_today}
                  hint={`${m.awaiting_approval} awaiting · ${m.blocked_today} blocked`}
                  accent="bg-blue-600/30 text-blue-200 ring-1 ring-blue-500/40"
                />
                <Tile
                  icon={CheckCircle2}
                  label="Auto-Approved"
                  value={m.auto_approved_today}
                  hint={
                    m.tasks_today > 0
                      ? `${Math.round((m.auto_approved_today / m.tasks_today) * 100)}% of today`
                      : "-"
                  }
                  accent="bg-emerald-600/30 text-emerald-200 ring-1 ring-emerald-500/40"
                />
                <Tile
                  icon={DollarSign}
                  label="$ Processed"
                  value={cents(m.total_processed_cents)}
                  hint="lifetime, approved only"
                  accent="bg-violet-600/30 text-violet-200 ring-1 ring-violet-500/40"
                />
                <Tile
                  icon={AlertTriangle}
                  label="Anomalies Caught"
                  value={m.anomalies_caught_today}
                  hint={`${m.memory_accesses_today} memory lookups`}
                  accent="bg-amber-500/30 text-amber-200 ring-1 ring-amber-500/40"
                />
                <Tile
                  icon={Timer}
                  label="Hours Saved"
                  value={`${m.hours_saved_estimate}h`}
                  hint="vs manual review"
                  accent="bg-cyan-600/30 text-cyan-200 ring-1 ring-cyan-500/40"
                />
              </div>
            </section>

            {/* Per-agent stats */}
            <section>
              <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Agents
              </h2>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {m.per_agent.map((a) => (
                  <div
                    key={a.actor}
                    className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-4"
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`rounded px-2 py-0.5 text-[10.5px] font-semibold ${ACTOR_COLOR[a.actor]}`}
                      >
                        {ACTOR_LABEL[a.actor]}
                      </span>
                      <span className="flex items-center gap-1 text-[10.5px] text-emerald-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        online
                      </span>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2 text-[11.5px]">
                      <div>
                        <div className="text-zinc-500">Today</div>
                        <div className="mt-0.5 text-lg font-semibold text-zinc-100 tabular-nums">
                          {a.count_today}
                        </div>
                      </div>
                      <div>
                        <div className="text-zinc-500">Lifetime</div>
                        <div className="mt-0.5 text-lg font-semibold text-zinc-100 tabular-nums">
                          {a.total_actions}
                        </div>
                      </div>
                    </div>
                    <div className="mt-2 text-[11px] text-zinc-500">
                      Last active {ago(a.last_active_at)}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Recent activity */}
            <section>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  Recent Activity
                </h2>
                <Link
                  href="/audit"
                  className="text-[11px] text-blue-300 hover:text-blue-200 underline-offset-2 hover:underline"
                >
                  View full audit log →
                </Link>
              </div>
              <div className="rounded-lg border border-zinc-800 bg-zinc-900/40">
                {m.recent_activity.length === 0 ? (
                  <p className="px-4 py-3 text-xs italic text-zinc-500">No activity yet.</p>
                ) : (
                  <ul className="divide-y divide-zinc-800">
                    {m.recent_activity.map((r) => {
                      const isMemory =
                        // crude flag - ‘Memory’ pill happens when the audit had a memory_lookup
                        // but recent_activity doesn’t carry payload, so infer from the action.
                        r.action === "draft_payment_instruction" ||
                        r.action === "commit_edited_payment";
                      return (
                        <li key={r.id} className="px-4 py-2.5">
                          <div className="flex items-center gap-2 text-[11px]">
                            <span
                              className={`rounded px-1.5 py-0.5 font-semibold ${ACTOR_COLOR[r.actor]}`}
                            >
                              {ACTOR_LABEL[r.actor]}
                            </span>
                            <span className="font-mono text-zinc-400">{r.action}</span>
                            {r.vendor && (
                              <span className="truncate text-zinc-500">· {r.vendor}</span>
                            )}
                            {isMemory && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-fuchsia-600/20 px-1.5 py-0.5 text-[9.5px] text-fuchsia-200 ring-1 ring-fuchsia-500/40">
                                <Brain className="h-2.5 w-2.5" />
                                memory
                              </span>
                            )}
                            <span className="ml-auto whitespace-nowrap font-mono text-zinc-600">
                              {ago(r.timestamp)}
                            </span>
                          </div>
                          <p className="mt-1 line-clamp-1 text-[12px] leading-snug text-zinc-300">
                            {r.reasoning}
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
