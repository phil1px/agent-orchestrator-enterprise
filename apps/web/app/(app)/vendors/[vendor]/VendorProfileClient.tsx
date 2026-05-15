"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, AlertTriangle, Building2 } from "lucide-react";
import {
  api,
  cents,
  STATUS_STYLES,
  type VendorProfile,
} from "../../../../lib/api";

const POLL_MS = 5000;

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}

interface Props {
  vendor: string;
}

export default function VendorProfileClient({ vendor }: Props) {
  const [mounted, setMounted] = useState(false);
  const [profile, setProfile] = useState<VendorProfile | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    let alive = true;
    const tick = async () => {
      try {
        const data = await api.vendorProfile(vendor);
        if (alive) {
          setProfile(data);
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
  }, [mounted, vendor]);

  if (!mounted) {
    return <main className="flex h-full items-center justify-center text-zinc-500 text-sm">Loading…</main>;
  }

  return (
    <main className="flex h-full flex-col overflow-hidden">
      <header className="border-b border-zinc-800 px-6 py-4">
        <Link
          href="/vendors"
          className="inline-flex items-center gap-1 text-[11px] text-zinc-500 hover:text-zinc-200"
        >
          <ArrowLeft className="h-3 w-3" /> All vendors
        </Link>
        <div className="mt-1 flex items-center gap-2">
          <Building2 className="h-4 w-4 text-zinc-500" />
          <h1 className="text-base font-semibold text-zinc-100">{vendor}</h1>
          {profile && (
            profile.w9_on_file ? (
              <span className="rounded bg-emerald-600/30 px-1.5 py-0.5 text-[10.5px] font-semibold text-emerald-200 ring-1 ring-emerald-500/40">
                W-9 on file
              </span>
            ) : (
              <span className="rounded bg-rose-600/30 px-1.5 py-0.5 text-[10.5px] font-semibold text-rose-200 ring-1 ring-rose-500/40">
                W-9 missing
              </span>
            )
          )}
        </div>
      </header>

      {error && (
        <div className="border-b border-rose-500/40 bg-rose-500/10 px-6 py-2 text-[12px] text-rose-200">
          {error}
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-6">
        {!profile ? (
          <p className="text-sm text-zinc-500">Loading…</p>
        ) : (
          <div className="space-y-6">
            {/* KPI tiles */}
            <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Tile label="Payments" value={profile.payment_count} />
              <Tile label="Total paid" value={cents(profile.total_paid_cents)} mono />
              <Tile
                label="Average"
                value={
                  profile.payment_count > 0
                    ? cents(Math.round(profile.total_paid_cents / profile.payment_count))
                    : "-"
                }
                mono
              />
              <Tile
                label="Anomalies"
                value={profile.anomaly_count}
                accent={profile.anomaly_count > 0 ? "text-rose-300" : "text-zinc-100"}
              />
            </section>

            {/* Payment history */}
            <section>
              <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Payment history
              </h2>
              <div className="overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900/40">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-zinc-800 bg-zinc-900/60 text-left text-[10.5px] uppercase tracking-wider text-zinc-500">
                      <th className="px-4 py-2">Paid</th>
                      <th className="px-4 py-2 text-right">Amount</th>
                      <th className="px-4 py-2">Note</th>
                      <th className="px-4 py-2">Flag</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-900">
                    {profile.payments.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-4 py-4 text-center italic text-zinc-500">
                          No payments on file. New vendor.
                        </td>
                      </tr>
                    ) : (
                      profile.payments.map((p) => (
                        <tr
                          key={p.id}
                          className={
                            p.was_anomaly
                              ? "bg-rose-500/5 hover:bg-rose-500/10"
                              : "hover:bg-zinc-900/60"
                          }
                        >
                          <td className="px-4 py-2.5 font-mono text-[12px] text-zinc-300">
                            {formatDate(p.paid_at)}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono text-zinc-100 tabular-nums">
                            {cents(p.amount_cents)}
                          </td>
                          <td className="px-4 py-2.5 text-[12.5px] text-zinc-400">
                            {p.note ?? "-"}
                          </td>
                          <td className="px-4 py-2.5">
                            {p.was_anomaly && (
                              <span className="inline-flex items-center gap-1 rounded bg-rose-600/30 px-1.5 py-0.5 text-[10.5px] font-semibold text-rose-200 ring-1 ring-rose-500/40">
                                <AlertTriangle className="h-3 w-3" />
                                anomaly
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Recent invoices */}
            <section>
              <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Recent invoices
              </h2>
              <div className="overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900/40">
                {profile.recent_invoices.length === 0 ? (
                  <p className="px-4 py-4 text-center italic text-zinc-500">
                    No invoices for this vendor yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-zinc-900">
                    {profile.recent_invoices.map((inv) => (
                      <li
                        key={inv.id}
                        className="flex items-center gap-3 px-4 py-2.5 hover:bg-zinc-900/60"
                      >
                        <span className="font-mono text-[11.5px] text-zinc-400">
                          {inv.project_code}
                        </span>
                        <span className="font-mono text-zinc-100 tabular-nums">
                          {cents(inv.amount_cents)}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10.5px] font-medium ${STATUS_STYLES[inv.status].cls}`}
                        >
                          {STATUS_STYLES[inv.status].label}
                        </span>
                        {inv.task_id != null && (
                          <Link
                            href={`/queue?task=${inv.task_id}`}
                            className="ml-auto text-[11px] text-blue-300 hover:text-blue-200 underline-offset-2 hover:underline"
                          >
                            view task #{inv.task_id} →
                          </Link>
                        )}
                      </li>
                    ))}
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

function Tile({
  label,
  value,
  mono,
  accent = "text-zinc-100",
}: {
  label: string;
  value: string | number;
  mono?: boolean;
  accent?: string;
}) {
  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-3">
      <div className="text-[10.5px] font-semibold uppercase tracking-wider text-zinc-500">
        {label}
      </div>
      <div
        className={`mt-1 text-xl font-semibold tabular-nums ${accent} ${mono ? "font-mono" : ""}`}
      >
        {value}
      </div>
    </div>
  );
}
