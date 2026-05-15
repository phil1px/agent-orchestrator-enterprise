"use client";

import { useEffect, useState } from "react";
import {
  ShieldCheck,
  ShieldAlert,
  Plus,
  CheckCircle2,
  Clock,
} from "lucide-react";
import { api, type Policy } from "../../../lib/api";

const POLL_MS = 5000;

function ago(iso: string | null): string {
  if (!iso) return "never";
  const diff = Date.now() - new Date(iso).getTime();
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return "just now";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  return `${Math.floor(hr / 24)}d ago`;
}

export default function PoliciesPage() {
  const [mounted, setMounted] = useState(false);
  const [rows, setRows] = useState<Policy[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    let alive = true;
    const tick = async () => {
      try {
        const data = await api.policies();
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
    return <main className="flex h-full items-center justify-center text-zinc-500 text-sm">Loading policies…</main>;
  }

  return (
    <main className="flex h-full flex-col overflow-hidden">
      <header className="border-b border-zinc-800 px-6 py-4">
        <h1 className="text-base font-semibold text-zinc-100">Policies</h1>
        <p className="text-[11px] text-zinc-500">
          Compliance rules the Compliance Agent enforces on every invoice.
          Hits and last-triggered timestamps are derived live from the audit log.
        </p>
      </header>

      {error && (
        <div className="border-b border-rose-500/40 bg-rose-500/10 px-6 py-2 text-[12px] text-rose-200">
          {error}
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-6">
        <div className="space-y-3">
          {rows.map((p) => {
            const SeverityIcon = p.severity === "blocking" ? ShieldAlert : ShieldCheck;
            const sevCls =
              p.severity === "blocking"
                ? "bg-rose-600/30 text-rose-200 ring-1 ring-rose-500/40"
                : "bg-amber-500/30 text-amber-200 ring-1 ring-amber-500/40";
            return (
              <article
                key={p.policy}
                className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-4"
              >
                <header className="flex items-start gap-3">
                  <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${sevCls}`}>
                    <SeverityIcon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-zinc-100">{p.title}</h3>
                      <span className={`rounded px-1.5 py-0.5 text-[10.5px] font-semibold ${sevCls}`}>
                        {p.severity}
                      </span>
                      {p.active && (
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10.5px] font-medium text-emerald-200 ring-1 ring-emerald-500/40">
                          <CheckCircle2 className="h-3 w-3" />
                          active
                        </span>
                      )}
                      <span className="ml-auto font-mono text-[10.5px] text-zinc-500">
                        {p.policy}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[12.5px] leading-snug text-zinc-300">
                      {p.description}
                    </p>
                    <div className="mt-2 flex items-center gap-3 text-[10.5px] text-zinc-500">
                      <span>
                        Owner: <span className="text-zinc-300">{p.owner}</span>
                      </span>
                      <span>·</span>
                      <code className="rounded bg-zinc-950 px-1.5 py-0.5 font-mono text-[10.5px] text-zinc-300">
                        {p.trigger_summary}
                      </code>
                    </div>
                  </div>
                </header>

                <footer className="mt-3 flex items-center justify-between gap-2 border-t border-zinc-800/80 pt-3 text-[11px] text-zinc-400">
                  <div className="flex items-center gap-4">
                    <span>
                      <span className="text-zinc-500">Hits:</span>{" "}
                      <span className="font-semibold text-zinc-100 tabular-nums">{p.hit_count}</span>
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3 text-zinc-500" />
                      <span className="text-zinc-500">Last triggered:</span>{" "}
                      <span className="text-zinc-300">{ago(p.last_triggered_at)}</span>
                    </span>
                  </div>
                </footer>
              </article>
            );
          })}
        </div>

        {/* Phase 2 invitation card */}
        <div className="mt-6 rounded-lg border border-dashed border-zinc-700 bg-zinc-900/20 p-5">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-blue-600/20 ring-1 ring-blue-500/40">
              <Plus className="h-4 w-4 text-blue-300" />
            </div>
            <div className="flex-1 text-[13px] leading-snug text-zinc-300">
              <div className="font-semibold text-zinc-100">Plain-English policy editor</div>
              <p className="mt-1 text-[12.5px] text-zinc-400">
                Phase 2: type a rule like{" "}
                <em className="text-zinc-300">
                  &ldquo;Block any invoice from a vendor we haven&rsquo;t paid in the last 18 months&rdquo;
                </em>{" "}
                and have an LLM parse it into a structured trigger the Compliance Agent picks up
                automatically - no engineer required.
              </p>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
