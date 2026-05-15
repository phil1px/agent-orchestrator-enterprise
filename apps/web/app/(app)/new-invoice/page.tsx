"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Send, Sparkles, FilePlus2 } from "lucide-react";
import { api } from "../../../lib/api";
import { useToast } from "../../components/Toast";

interface Template {
  label: string;
  vendor: string;
  project_code: string;
  amount_dollars: string;
  vendor_w9_on_file: boolean;
  raw_text: string;
}

const TEMPLATES: Template[] = [
  {
    label: "Clean topo survey",
    vendor: "Hartwell Surveying LLC",
    project_code: "BLDG-2025-2018",
    amount_dollars: "1875.00",
    vendor_w9_on_file: true,
    raw_text:
      "INVOICE #HS-9112\n" +
      "Bill to: Meridian Structural Consultants, Inc.\n" +
      "Project: BLDG-2025-2018 (Lakeshore Mixed-Use)\n" +
      "\n" +
      "Topographic survey, 3.1-acre site:\n" +
      "  - Field crew, 2 days @ $850/day            $1,700.00\n" +
      "  - Drafting and deliverables                  $175.00\n" +
      "                                  Total      $1,875.00\n" +
      "Net 30 from invoice date.\n" +
      "W-9 on file: yes.",
  },
  {
    label: "Padded total (anomaly)",
    vendor: "Beacon Welding & Fabrication",
    project_code: "BLDG-2025-1099",
    amount_dollars: "5400.00",
    vendor_w9_on_file: true,
    raw_text:
      "INVOICE BWF-1244\n" +
      "Beacon Welding & Fabrication - Meridian Structural Consultants\n" +
      "Project BLDG-2025-1099 - Civic Plaza Phase II\n" +
      "\n" +
      "  - Steel fabrication, shop labor      $2,800.00\n" +
      "  - Field welding, 1 crew x 2 days     $1,600.00\n" +
      "  - Consumables                          $200.00\n" +
      "                       Total Due      $5,400.00\n" +
      "Net 30. W-9 on file: yes.",
  },
  {
    label: "Missing W-9 (blocked)",
    vendor: "Polaris Drafting LLC",
    project_code: "BLDG-2025-1142",
    amount_dollars: "2150.00",
    vendor_w9_on_file: false,
    raw_text:
      "Polaris Drafting LLC - Invoice #PD-0089\n" +
      "Client: Meridian Structural Consultants\n" +
      "Project: BLDG-2025-1142\n" +
      "\n" +
      "Foundation detail drawings, 12 sheets       $2,150.00\n" +
      "                                Total      $2,150.00\n" +
      "Note: New vendor - W-9 has not yet been provided.\n" +
      "Please remit upon receipt.",
  },
];

function isFormValid(vendor: string, amount: string, raw: string) {
  return vendor.trim().length > 0 && parseFloat(amount) > 0 && raw.trim().length > 0;
}

export default function NewInvoicePage() {
  const router = useRouter();
  const toast = useToast();

  const [mounted, setMounted] = useState(false);
  const [vendor, setVendor] = useState("");
  const [projectCode, setProjectCode] = useState("");
  const [amountDollars, setAmountDollars] = useState("");
  const [w9, setW9] = useState(true);
  const [rawText, setRawText] = useState("");
  const [autostart, setAutostart] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const applyTemplate = (t: Template) => {
    setVendor(t.vendor);
    setProjectCode(t.project_code);
    setAmountDollars(t.amount_dollars);
    setW9(t.vendor_w9_on_file);
    setRawText(t.raw_text);
  };

  const reset = () => {
    setVendor("");
    setProjectCode("");
    setAmountDollars("");
    setW9(true);
    setRawText("");
    setAutostart(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid(vendor, amountDollars, rawText)) return;
    setSubmitting(true);
    try {
      const created = await api.createInvoice({
        vendor: vendor.trim(),
        project_code: projectCode.trim(),
        raw_text: rawText,
        amount_cents: Math.round(parseFloat(amountDollars) * 100),
        vendor_w9_on_file: w9,
      });
      toast.success(`Invoice created for ${vendor.trim()}`);
      if (autostart) {
        const task = await api.startInvoice(created.id);
        toast.info(`Workflow started (task #${task.id})`);
        router.push(`/queue?task=${task.id}`);
      } else {
        reset();
        router.push("/queue");
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (!mounted) {
    return <main className="flex h-full items-center justify-center text-zinc-500 text-sm">Loading…</main>;
  }

  return (
    <main className="flex h-full flex-col overflow-hidden">
      <header className="border-b border-zinc-800 px-6 py-4">
        <div className="flex items-center gap-2">
          <FilePlus2 className="h-4 w-4 text-zinc-400" />
          <h1 className="text-base font-semibold text-zinc-100">New Invoice</h1>
        </div>
        <p className="mt-0.5 text-[11px] text-zinc-500">
          Submit a subcontractor invoice for the agents to process.
        </p>
      </header>

      <div className="flex-1 overflow-y-auto p-6">
        <form onSubmit={submit} className="mx-auto max-w-2xl space-y-5">
          {/* Templates */}
          <section>
            <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Quick templates
            </h2>
            <div className="flex flex-wrap gap-2">
              {TEMPLATES.map((t) => (
                <button
                  key={t.label}
                  type="button"
                  onClick={() => applyTemplate(t)}
                  className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-zinc-900/40 px-2.5 py-1.5 text-[12px] text-zinc-300 hover:border-blue-500/40 hover:text-zinc-100"
                >
                  <Sparkles className="h-3 w-3 text-blue-300" />
                  {t.label}
                </button>
              ))}
            </div>
          </section>

          {/* Vendor + project */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-[11px] uppercase tracking-wider text-zinc-500">Vendor</span>
              <input
                type="text"
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
                placeholder="e.g. Hartwell Surveying LLC"
                className="mt-1 w-full rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-sm text-zinc-100 outline-none focus:border-blue-500"
              />
            </label>
            <label className="block">
              <span className="text-[11px] uppercase tracking-wider text-zinc-500">Project code</span>
              <input
                type="text"
                value={projectCode}
                onChange={(e) => setProjectCode(e.target.value)}
                placeholder="BLDG-2025-XXXX"
                className="mt-1 w-full rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-sm font-mono text-zinc-100 outline-none focus:border-blue-500"
              />
            </label>
          </div>

          {/* Amount + W-9 */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-[11px] uppercase tracking-wider text-zinc-500">Amount (USD)</span>
              <div className="mt-1 flex items-center rounded border border-zinc-800 bg-zinc-950 px-2.5 focus-within:border-blue-500">
                <span className="text-sm text-zinc-500 pr-1">$</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={amountDollars}
                  onChange={(e) => setAmountDollars(e.target.value)}
                  placeholder="0.00"
                  className="w-full bg-transparent py-1.5 text-sm font-mono text-zinc-100 outline-none"
                />
              </div>
            </label>
            <label className="flex flex-col justify-end">
              <span className="text-[11px] uppercase tracking-wider text-zinc-500">Vendor W-9</span>
              <div className="mt-1 flex h-[34px] items-center rounded border border-zinc-800 bg-zinc-950 px-2.5">
                <label className="flex items-center gap-2 text-sm text-zinc-200">
                  <input
                    type="checkbox"
                    checked={w9}
                    onChange={(e) => setW9(e.target.checked)}
                    className="h-3.5 w-3.5 accent-blue-500"
                  />
                  On file
                </label>
              </div>
            </label>
          </div>

          {/* Raw text */}
          <label className="block">
            <span className="text-[11px] uppercase tracking-wider text-zinc-500">
              Invoice text (what the Intake Agent reads)
            </span>
            <textarea
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              rows={12}
              placeholder="Paste the invoice text here. Include vendor, project code, line items, total, and W-9 reference."
              className="mt-1 w-full rounded border border-zinc-800 bg-zinc-950 px-3 py-2 text-[12.5px] font-mono leading-snug text-zinc-100 outline-none focus:border-blue-500"
            />
          </label>

          {/* Auto-start */}
          <label className="flex items-center gap-2 text-[12.5px] text-zinc-300">
            <input
              type="checkbox"
              checked={autostart}
              onChange={(e) => setAutostart(e.target.checked)}
              className="h-3.5 w-3.5 accent-blue-500"
            />
            Start the workflow immediately and jump to the Queue
          </label>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 border-t border-zinc-800 pt-4">
            <button
              type="button"
              onClick={reset}
              disabled={submitting}
              className="rounded px-3 py-1.5 text-sm text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 disabled:opacity-50"
            >
              Reset
            </button>
            <button
              type="submit"
              disabled={submitting || !isFormValid(vendor, amountDollars, rawText)}
              className="inline-flex items-center gap-1.5 rounded bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {autostart ? "Starting…" : "Saving…"}
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  {autostart ? "Submit & process" : "Save invoice"}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
