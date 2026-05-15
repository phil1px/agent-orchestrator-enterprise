"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Building2, AlertTriangle, ArrowUpDown } from "lucide-react";
import { api, cents, type VendorRollup } from "../../../lib/api";

const POLL_MS = 5000;

type SortKey = "vendor" | "total_paid_cents" | "payment_count" | "anomaly_count";

function ago(iso: string | null): string {
  if (!iso) return "never";
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}

export default function VendorsPage() {
  const [mounted, setMounted] = useState(false);
  const [rows, setRows] = useState<VendorRollup[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>("total_paid_cents");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    let alive = true;
    const tick = async () => {
      try {
        const data = await api.vendors();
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

  const sorted = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (typeof av === "string" && typeof bv === "string") {
        return sortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
      }
      const an = (av as number) ?? 0;
      const bn = (bv as number) ?? 0;
      return sortDir === "asc" ? an - bn : bn - an;
    });
    return copy;
  }, [rows, sortKey, sortDir]);

  const toggleSort = (key: SortKey) => {
    if (key === sortKey) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "vendor" ? "asc" : "desc");
    }
  };

  if (!mounted) {
    return <main className="flex h-full items-center justify-center text-zinc-500 text-sm">Loading vendors…</main>;
  }

  return (
    <main className="flex h-full flex-col overflow-hidden">
      <header className="border-b border-zinc-800 px-6 py-4">
        <h1 className="text-base font-semibold text-zinc-100">Vendors</h1>
        <p className="text-[11px] text-zinc-500">
          Directory of subcontractors with payment history and anomaly tracking
        </p>
      </header>

      {error && (
        <div className="border-b border-rose-500/40 bg-rose-500/10 px-6 py-2 text-[12px] text-rose-200">
          {error}
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-6">
        <div className="overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900/40">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-800 bg-zinc-900/60 text-left text-[10.5px] uppercase tracking-wider text-zinc-500">
                <th className="px-4 py-2.5">
                  <SortHead label="Vendor" active={sortKey === "vendor"} dir={sortDir} onClick={() => toggleSort("vendor")} />
                </th>
                <th className="px-4 py-2.5">W-9</th>
                <th className="px-4 py-2.5">
                  <SortHead label="Payments" active={sortKey === "payment_count"} dir={sortDir} onClick={() => toggleSort("payment_count")} />
                </th>
                <th className="px-4 py-2.5 text-right">
                  <SortHead label="Total paid" active={sortKey === "total_paid_cents"} dir={sortDir} onClick={() => toggleSort("total_paid_cents")} align="right" />
                </th>
                <th className="px-4 py-2.5 text-right">
                  <SortHead label="Anomalies" active={sortKey === "anomaly_count"} dir={sortDir} onClick={() => toggleSort("anomaly_count")} align="right" />
                </th>
                <th className="px-4 py-2.5">Last paid</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-900">
              {sorted.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center italic text-zinc-500">
                    No vendors yet.
                  </td>
                </tr>
              ) : (
                sorted.map((v) => (
                  <tr key={v.vendor} className="hover:bg-zinc-900/60">
                    <td className="px-4 py-3">
                      <Link
                        href={`/vendors/${encodeURIComponent(v.vendor)}`}
                        className="inline-flex items-center gap-2 font-medium text-zinc-100 hover:text-blue-300"
                      >
                        <Building2 className="h-3.5 w-3.5 text-zinc-500" />
                        {v.vendor}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      {v.w9_on_file ? (
                        <span className="rounded bg-emerald-600/30 px-1.5 py-0.5 text-[10.5px] font-semibold text-emerald-200 ring-1 ring-emerald-500/40">
                          on file
                        </span>
                      ) : (
                        <span className="rounded bg-rose-600/30 px-1.5 py-0.5 text-[10.5px] font-semibold text-rose-200 ring-1 ring-rose-500/40">
                          missing
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-zinc-300 tabular-nums">{v.payment_count}</td>
                    <td className="px-4 py-3 text-right font-mono text-zinc-100 tabular-nums">
                      {cents(v.total_paid_cents)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {v.anomaly_count > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded bg-rose-600/30 px-1.5 py-0.5 text-[10.5px] font-semibold text-rose-200 ring-1 ring-rose-500/40">
                          <AlertTriangle className="h-3 w-3" />
                          {v.anomaly_count}
                        </span>
                      ) : (
                        <span className="text-zinc-500">0</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[11.5px] text-zinc-500">
                      {ago(v.last_paid_at)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}

function SortHead({
  label,
  active,
  dir,
  onClick,
  align = "left",
}: {
  label: string;
  active: boolean;
  dir: "asc" | "desc";
  onClick: () => void;
  align?: "left" | "right";
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1 ${align === "right" ? "justify-end" : ""} ${active ? "text-blue-300" : "text-zinc-500 hover:text-zinc-300"}`}
    >
      {label}
      <ArrowUpDown className={`h-3 w-3 ${active ? (dir === "asc" ? "rotate-180" : "") : "opacity-40"}`} />
    </button>
  );
}
