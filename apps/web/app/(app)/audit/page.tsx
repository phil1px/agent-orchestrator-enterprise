"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Download, Search, ChevronRight } from "lucide-react";
import {
  api,
  ACTOR_LABEL,
  ACTOR_COLOR,
  getMemoryLookup,
  type Actor,
  type AuditEntry,
} from "../../../lib/api";
import MemoryPill from "../../components/MemoryPill";

const POLL_MS = 2000;
const SEARCH_DEBOUNCE_MS = 200;

const ACTOR_OPTIONS: ("all" | Actor)[] = [
  "all",
  "intake_agent",
  "compliance_agent",
  "finance_agent",
  "human",
  "orchestrator",
];

function formatTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString("en-US", {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

export default function AuditPage() {
  const [mounted, setMounted] = useState(false);
  const [actor, setActor] = useState<"all" | Actor>("all");
  const [searchInput, setSearchInput] = useState("");
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<AuditEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());

  useEffect(() => {
    setMounted(true);
  }, []);

  // Debounce search input → q
  useEffect(() => {
    const t = setTimeout(() => setQ(searchInput.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [searchInput]);

  // Poll the audit log with current filters
  useEffect(() => {
    if (!mounted) return;
    let alive = true;
    const tick = async () => {
      try {
        const data = await api.audit({ actor, q, limit: 500 });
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
  }, [mounted, actor, q]);

  const csvHref = useMemo(() => api.auditCsvUrl({ actor, q }), [actor, q]);

  const toggleExpanded = (id: number) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  if (!mounted) {
    return <main className="flex h-full items-center justify-center text-zinc-500 text-sm">Loading audit log…</main>;
  }

  return (
    <main className="flex h-full flex-col overflow-hidden">
      <header className="border-b border-zinc-800 px-6 py-4">
        <h1 className="text-base font-semibold text-zinc-100">Audit Log</h1>
        <p className="text-[11px] text-zinc-500">
          Append-only record of every agent action and human decision across all tasks
        </p>
      </header>

      {/* Filter row */}
      <div className="flex flex-wrap items-center gap-2 border-b border-zinc-800 bg-zinc-900/40 px-6 py-3">
        <select
          value={actor}
          onChange={(e) => setActor(e.target.value as "all" | Actor)}
          className="rounded border border-zinc-800 bg-zinc-950 px-2 py-1.5 text-sm text-zinc-100 outline-none focus:border-blue-500"
        >
          {ACTOR_OPTIONS.map((a) => (
            <option key={a} value={a}>
              {a === "all" ? "All actors" : ACTOR_LABEL[a]}
            </option>
          ))}
        </select>

        <div className="flex flex-1 items-center rounded border border-zinc-800 bg-zinc-950 px-2 focus-within:border-blue-500 max-w-md">
          <Search className="h-3.5 w-3.5 text-zinc-500" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search reasoning or action…"
            className="w-full bg-transparent px-2 py-1.5 text-sm text-zinc-100 outline-none placeholder:text-zinc-600"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput("")}
              className="text-[10px] text-zinc-500 hover:text-zinc-200 px-1"
            >
              clear
            </button>
          )}
        </div>

        <a
          href={csvHref}
          className="inline-flex items-center gap-1.5 rounded bg-zinc-800 px-3 py-1.5 text-sm font-medium text-zinc-200 hover:bg-zinc-700"
        >
          <Download className="h-3.5 w-3.5" />
          Export CSV
        </a>

        <span className="ml-auto text-[11px] text-zinc-500">
          {rows.length} {rows.length === 1 ? "entry" : "entries"}
        </span>
      </div>

      {error && (
        <div className="border-b border-rose-500/40 bg-rose-500/10 px-6 py-2 text-[12px] text-rose-200">
          {error}
        </div>
      )}

      {/* Table */}
      <div className="flex-1 overflow-y-auto">
        {rows.length === 0 ? (
          <p className="px-6 py-6 text-sm italic text-zinc-500">
            No entries match the current filters.
          </p>
        ) : (
          <ul className="divide-y divide-zinc-900">
            {rows.map((r) => {
              const isOpen = expanded.has(r.id);
              const memory = getMemoryLookup(r.payload);
              return (
                <li key={r.id} className="px-6 py-3 hover:bg-zinc-900/40">
                  <button
                    type="button"
                    onClick={() => toggleExpanded(r.id)}
                    className="flex w-full items-start gap-2 text-left"
                  >
                    <ChevronRight
                      className={`mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-500 transition-transform ${
                        isOpen ? "rotate-90" : ""
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span
                          className={`rounded px-1.5 py-0.5 font-semibold ${ACTOR_COLOR[r.actor]}`}
                        >
                          {ACTOR_LABEL[r.actor]}
                        </span>
                        <span className="font-mono text-zinc-400">{r.action}</span>
                        <Link
                          href={`/queue?task=${r.task_id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-zinc-300 hover:bg-zinc-700"
                        >
                          task #{r.task_id}
                        </Link>
                        <span className="ml-auto whitespace-nowrap font-mono text-zinc-600">
                          {formatTime(r.timestamp)}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[12.5px] leading-snug text-zinc-300">
                        {r.reasoning}
                      </p>
                      {memory && (
                        <div className="mt-1.5">
                          <MemoryPill memory={memory} compact />
                        </div>
                      )}
                    </div>
                  </button>
                  {isOpen && (
                    <pre className="ml-5 mt-2 max-h-72 overflow-auto rounded border border-zinc-800 bg-zinc-950 p-2 text-[10.5px] leading-snug text-zinc-300">
                      {JSON.stringify(r.payload, null, 2)}
                    </pre>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </main>
  );
}
