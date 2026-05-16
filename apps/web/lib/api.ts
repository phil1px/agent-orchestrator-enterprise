export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

// ---------- types ----------

export type InvoiceStatus =
  | "pending"
  | "running"
  | "awaiting_approval"
  | "approved"
  | "rejected"
  | "blocked";

export type WorkflowNode =
  | "intake"
  | "compliance"
  | "human_review"
  | "finance"
  | "done";

export type Actor =
  | "intake_agent"
  | "compliance_agent"
  | "finance_agent"
  | "orchestrator"
  | "human"
  | "system";

export type ApprovalDecision = "approve" | "reject" | "edit";

export interface Invoice {
  id: number;
  vendor: string;
  project_code: string;
  amount_cents: number;
  vendor_w9_on_file: boolean;
  status: InvoiceStatus;
  raw_text: string;
}

export interface AuditEntry {
  id: number;
  task_id: number;
  actor: Actor;
  node: WorkflowNode;
  action: string;
  reasoning: string;
  payload: Record<string, unknown>;
  timestamp: string;
}

export interface Task {
  id: number;
  invoice_id: number;
  current_node: WorkflowNode;
  status: InvoiceStatus;
  state: Record<string, unknown>;
  vendor: string | null;
  amount_cents: number | null;
  project_code: string | null;
  audit: AuditEntry[];
  created_at: string;
  updated_at: string;
}

// ---------- fetchers ----------

async function jsonOrThrow<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`${res.status} ${res.statusText}: ${body.slice(0, 200)}`);
  }
  return res.json() as Promise<T>;
}

// ---------- streaming ----------

export interface StreamChunk {
  actor: Actor;
  node: WorkflowNode;
  chunk: string;
}

export interface StreamHandlers {
  onToken?: (chunk: StreamChunk) => void;
  onActive?: (actor: Actor | null) => void;
  onAudit?: (entry: AuditEntry) => void;
  onTask?: (snapshot: { status: InvoiceStatus; current_node: WorkflowNode }) => void;
  onDone?: (info: { status: InvoiceStatus }) => void;
  onError?: (err: unknown) => void;
}

/** Open an SSE connection for one task. Returns a closer fn. */
export function streamTask(taskId: number, handlers: StreamHandlers): () => void {
  const es = new EventSource(`${API_URL}/tasks/${taskId}/stream`);

  es.addEventListener("token", (e) => {
    try {
      handlers.onToken?.(JSON.parse((e as MessageEvent).data));
    } catch {/* ignore malformed */}
  });
  es.addEventListener("active", (e) => {
    try {
      const { actor } = JSON.parse((e as MessageEvent).data) as { actor: Actor | null };
      handlers.onActive?.(actor);
    } catch {/* ignore */}
  });
  es.addEventListener("audit", (e) => {
    try {
      handlers.onAudit?.(JSON.parse((e as MessageEvent).data));
    } catch {/* ignore */}
  });
  es.addEventListener("task", (e) => {
    try {
      handlers.onTask?.(JSON.parse((e as MessageEvent).data));
    } catch {/* ignore */}
  });
  es.addEventListener("done", (e) => {
    try {
      handlers.onDone?.(JSON.parse((e as MessageEvent).data));
    } catch {/* ignore */}
    es.close();
  });
  es.addEventListener("error", (e) => {
    handlers.onError?.(e);
  });

  return () => es.close();
}

export const api = {
  health: () => fetch(`${API_URL}/health`).then(jsonOrThrow<{ status: string }>),

  listInvoices: () =>
    fetch(`${API_URL}/invoices`, { cache: "no-store" }).then(jsonOrThrow<Invoice[]>),

  listTasks: () =>
    fetch(`${API_URL}/tasks`, { cache: "no-store" }).then(jsonOrThrow<Task[]>),

  getTask: (id: number) =>
    fetch(`${API_URL}/tasks/${id}`, { cache: "no-store" }).then(jsonOrThrow<Task>),

  startInvoice: (id: number) =>
    fetch(`${API_URL}/invoices/${id}/start`, { method: "POST" }).then(jsonOrThrow<Task>),

  createInvoice: (body: {
    vendor: string;
    project_code: string;
    raw_text: string;
    amount_cents: number;
    vendor_w9_on_file: boolean;
  }) =>
    fetch(`${API_URL}/invoices`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then(jsonOrThrow<{ id: number; status: InvoiceStatus }>),

  approve: (
    taskId: number,
    body: {
      decision: ApprovalDecision;
      human_note?: string;
      edited_payload?: Record<string, unknown>;
    },
  ) =>
    fetch(`${API_URL}/tasks/${taskId}/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then(jsonOrThrow<Task>),

  login: (email: string, password: string) =>
    fetch(`${API_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    }).then(jsonOrThrow<{ ok: boolean; session: string; user: { email: string } }>),

  logout: () =>
    fetch(`${API_URL}/auth/logout`, { method: "POST" }).then(jsonOrThrow<{ ok: boolean }>),

  metrics: () =>
    fetch(`${API_URL}/metrics`, { cache: "no-store" }).then(jsonOrThrow<Metrics>),

  audit: (opts?: { actor?: Actor | "all"; q?: string; limit?: number }) => {
    const p = new URLSearchParams();
    if (opts?.actor && opts.actor !== "all") p.set("actor", opts.actor);
    if (opts?.q) p.set("q", opts.q);
    if (opts?.limit != null) p.set("limit", String(opts.limit));
    const qs = p.toString();
    return fetch(`${API_URL}/audit${qs ? `?${qs}` : ""}`, { cache: "no-store" }).then(
      jsonOrThrow<AuditEntry[]>,
    );
  },

  auditCsvUrl: (opts?: { actor?: Actor | "all"; q?: string }) => {
    const p = new URLSearchParams();
    if (opts?.actor && opts.actor !== "all") p.set("actor", opts.actor);
    if (opts?.q) p.set("q", opts.q);
    const qs = p.toString();
    return `${API_URL}/audit/export.csv${qs ? `?${qs}` : ""}`;
  },

  vendors: () =>
    fetch(`${API_URL}/vendors`, { cache: "no-store" }).then(jsonOrThrow<VendorRollup[]>),

  vendorProfile: (vendor: string) =>
    fetch(`${API_URL}/vendors/${encodeURIComponent(vendor)}/profile`, {
      cache: "no-store",
    }).then(jsonOrThrow<VendorProfile>),

  agents: () =>
    fetch(`${API_URL}/agents`, { cache: "no-store" }).then(jsonOrThrow<AgentInfo[]>),

  policies: () =>
    fetch(`${API_URL}/policies`, { cache: "no-store" }).then(jsonOrThrow<Policy[]>),
};

// ---------- policies ----------

export interface Policy {
  policy: string;            // machine name, e.g. "PE_SIGNOFF_OVER_5K"
  title: string;             // plain-English headline
  description: string;       // one-paragraph rationale
  severity: "blocking" | "review";
  trigger_summary: string;   // pseudo-code rule body
  owner: string;             // role responsible
  active: boolean;
  hit_count: number;
  last_triggered_at: string | null;
}

// ---------- agents ----------

export interface AgentInfo {
  actor: Actor;
  name: string;
  role: string;
  model: string;
  tools: string;
  count_today: number;
  total_actions: number;
  last_active_at: string | null;
  status: "online" | "offline";
}

// ---------- vendors ----------

export interface VendorRollup {
  vendor: string;
  w9_on_file: boolean;
  payment_count: number;
  total_paid_cents: number;
  anomaly_count: number;
  last_paid_at: string | null;
  invoice_count: number;
}

export interface VendorPaymentRow {
  id: number;
  amount_cents: number;
  paid_at: string;
  was_anomaly: boolean;
  note: string | null;
}

export interface VendorRecentInvoice {
  id: number;
  project_code: string;
  amount_cents: number;
  status: InvoiceStatus;
  task_id: number | null;
  created_at: string;
}

export interface VendorProfile extends VendorRollup {
  payments: VendorPaymentRow[];
  recent_invoices: VendorRecentInvoice[];
}

// ---------- metrics ----------

export interface RecentActivityRow {
  id: number;
  task_id: number;
  vendor: string | null;
  actor: Actor;
  action: string;
  reasoning: string;
  timestamp: string;
}

export interface ActivityDay {
  date: string; // ISO date (yyyy-mm-dd)
  auto_approved: number;
  needs_review: number;
  blocked: number;
}

export interface AgentActionMix {
  actor: Actor;
  count: number;
}

export interface ApprovalOutcomes {
  auto_approved: number;
  needs_review: number;
  blocked: number;
  in_progress: number;
}

export interface TopVendor {
  vendor: string;
  total_cents: number;
}

export interface Metrics {
  tasks_today: number;
  auto_approved_today: number;
  awaiting_approval: number;
  blocked_today: number;
  total_processed_cents: number;
  hours_saved_estimate: number;
  anomalies_caught_today: number;
  memory_accesses_today: number;
  recent_activity: RecentActivityRow[];
  activity_series: ActivityDay[];
  agent_action_mix: AgentActionMix[];
  approval_outcomes: ApprovalOutcomes;
  top_vendors: TopVendor[];
}

// ---------- formatting helpers ----------

export const cents = (n: number | null | undefined) =>
  n == null ? "-" : `$${(n / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const STATUS_STYLES: Record<InvoiceStatus, { label: string; cls: string }> = {
  pending:           { label: "Pending",            cls: "bg-zinc-700 text-zinc-200" },
  running:           { label: "Running",            cls: "bg-blue-600/30 text-blue-200 ring-1 ring-blue-500/40" },
  awaiting_approval: { label: "Awaiting approval",  cls: "bg-amber-500/30 text-amber-200 ring-1 ring-amber-500/40" },
  approved:          { label: "Approved",           cls: "bg-emerald-600/30 text-emerald-200 ring-1 ring-emerald-500/40" },
  rejected:          { label: "Rejected",           cls: "bg-rose-600/30 text-rose-200 ring-1 ring-rose-500/40" },
  blocked:           { label: "Blocked",            cls: "bg-rose-700/40 text-rose-100 ring-1 ring-rose-500/50" },
};

export const ACTOR_LABEL: Record<Actor, string> = {
  intake_agent:     "Intake",
  compliance_agent: "Compliance",
  finance_agent:    "Finance",
  orchestrator:     "Orchestrator",
  human:            "Human",
  system:           "System",
};

export const ACTOR_COLOR: Record<Actor, string> = {
  intake_agent:     "bg-cyan-600/30 text-cyan-100 ring-1 ring-cyan-500/40",
  compliance_agent: "bg-violet-600/30 text-violet-100 ring-1 ring-violet-500/40",
  finance_agent:    "bg-emerald-600/30 text-emerald-100 ring-1 ring-emerald-500/40",
  orchestrator:     "bg-zinc-600/30 text-zinc-100 ring-1 ring-zinc-500/40",
  human:            "bg-amber-500/30 text-amber-100 ring-1 ring-amber-500/40",
  system:           "bg-zinc-700 text-zinc-200",
};

// MUI Chip color name per actor — used by every chip that labels an actor.
// Picks visually distinct colors from the theme so the audit log + agent
// stream + dashboard activity feed don't become a wall of blue.
export type ActorChipColor =
  | "primary"
  | "secondary"
  | "success"
  | "info"
  | "warning"
  | "error"
  | "default";

export const ACTOR_CHIP_COLOR: Record<Actor, ActorChipColor> = {
  intake_agent:     "info",       // light blue — entry point
  compliance_agent: "warning",    // amber     — applies rules
  finance_agent:    "success",    // teal      — moves money
  orchestrator:     "default",    // grey      — plumbing
  human:            "primary",    // brand blue — human-in-the-loop
  system:           "default",
};

export const NODE_LABEL: Record<WorkflowNode, string> = {
  intake:       "Intake",
  compliance:   "Compliance",
  human_review: "Human Review",
  finance:      "Finance",
  done:         "Done",
};

// ---------- shared memory helpers ----------

export interface MemoryLookup {
  vendor: string;
  count: number;
  total_cents: number;
  avg_cents: number;
  min_cents: number;
  max_cents: number;
  last_paid_at: string | null;
  anomaly_count: number;
  is_new_vendor: boolean;
  recent_payments: Array<{
    amount_cents: number;
    paid_at: string;
    was_anomaly: boolean;
    note: string | null;
  }>;
}

export function getMemoryLookup(payload: Record<string, unknown> | undefined): MemoryLookup | null {
  if (!payload) return null;
  const m = payload["memory_lookup"];
  if (!m || typeof m !== "object") return null;
  return m as MemoryLookup;
}
