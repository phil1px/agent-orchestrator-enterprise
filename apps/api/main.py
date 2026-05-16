"""FastAPI app exposing the multi-agent workflow."""
import asyncio
import json
import os
from contextlib import asynccontextmanager
from datetime import datetime, timedelta
from typing import Any, Optional

from dotenv import load_dotenv
from fastapi import BackgroundTasks, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from langgraph.types import Command
from pydantic import BaseModel
from sqlmodel import Session, select
from sse_starlette.sse import EventSourceResponse

from db import engine, init_db
from models import (
    Actor,
    Approval,
    ApprovalDecision,
    AuditEntry,
    Invoice,
    InvoiceStatus,
    PaymentHistory,
    Task,
    WorkflowNode,
)
from orchestrator import graph
from seed import seed_if_empty
import streaming

load_dotenv()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    inserted = seed_if_empty()
    if inserted:
        print(f"[startup] seeded {inserted} demo invoices")
    yield


app = FastAPI(title="Agent Orchestrator API", version="0.1.0", lifespan=lifespan)

allowed_origins = [
    o.strip() for o in os.getenv("ALLOWED_ORIGINS", "http://localhost:3000").split(",") if o.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------- request/response models ----------

class CreateInvoiceRequest(BaseModel):
    vendor: str
    project_code: str
    raw_text: str
    amount_cents: int
    vendor_w9_on_file: bool = True


class ApprovalRequest(BaseModel):
    decision: ApprovalDecision
    human_note: Optional[str] = None
    edited_payload: Optional[dict[str, Any]] = None


class StartFromInvoiceRequest(BaseModel):
    invoice_id: int


class LoginRequest(BaseModel):
    email: str
    password: str


# ---------- demo auth ----------
# Hardcoded single-user demo gate. Production would swap this for JWTs over a
# real users table - but for the proposal demo, a single approver is enough
# and keeps the auth surface ~10 lines.

DEMO_EMAIL = "demo@meridian.com"
DEMO_PASSWORD = "demo123"
DEMO_SESSION_TOKEN = "demo-session"


@app.post("/auth/login")
def auth_login(payload: LoginRequest):
    if payload.email.strip().lower() != DEMO_EMAIL or payload.password != DEMO_PASSWORD:
        raise HTTPException(401, "Invalid credentials")
    return {"ok": True, "session": DEMO_SESSION_TOKEN, "user": {"email": DEMO_EMAIL}}


@app.post("/auth/logout")
def auth_logout():
    # Cookie clearing happens client-side; this endpoint exists so the frontend
    # has a real audit-able sign-out call to make.
    return {"ok": True}


# ---------- helpers ----------

def _serialize_audit(entry: AuditEntry) -> dict[str, Any]:
    return {
        "id": entry.id,
        "task_id": entry.task_id,
        "actor": entry.actor.value,
        "node": entry.node.value,
        "action": entry.action,
        "reasoning": entry.reasoning,
        "payload": entry.payload,
        "timestamp": entry.timestamp.isoformat(),
    }


def _serialize_task(task: Task) -> dict[str, Any]:
    with Session(engine) as session:
        invoice = session.get(Invoice, task.invoice_id)
        audits = session.exec(
            select(AuditEntry).where(AuditEntry.task_id == task.id).order_by(AuditEntry.id)
        ).all()
    return {
        "id": task.id,
        "invoice_id": task.invoice_id,
        "current_node": task.current_node.value,
        "status": task.status.value,
        "state": task.state,
        "vendor": invoice.vendor if invoice else None,
        "amount_cents": invoice.amount_cents if invoice else None,
        "project_code": invoice.project_code if invoice else None,
        "audit": [_serialize_audit(a) for a in audits],
        "created_at": task.created_at.isoformat(),
        "updated_at": task.updated_at.isoformat(),
    }


def _start_task_for(invoice_id: int) -> dict[str, Any]:
    """Create a Task row, mark the invoice running, and return a primitive
    initial-state dict for the graph (no detached ORM objects leak out)."""
    with Session(engine) as session:
        invoice = session.get(Invoice, invoice_id)
        if invoice is None:
            raise HTTPException(404, "invoice not found")
        task = Task(invoice_id=invoice.id, status=InvoiceStatus.RUNNING)
        session.add(task)
        invoice.status = InvoiceStatus.RUNNING
        session.add(invoice)
        session.commit()
        session.refresh(task)
        return {
            "task_id": task.id,
            "invoice_id": invoice.id,
            "vendor": invoice.vendor,
            "w9_on_file": invoice.vendor_w9_on_file,
            "invoice_text": invoice.raw_text,
        }


# ---------- routes ----------

@app.get("/health")
def health():
    return {"status": "ok"}


# ---------- agents directory ----------

# Static metadata that maps each agent's identity (role, model, what it does).
# Counts are derived live from the audit log so the page always reflects reality.
AGENT_DIRECTORY: list[dict[str, str]] = [
    {
        "actor": Actor.INTAKE_AGENT.value,
        "name": "Intake Agent",
        "role": "Extracts structured invoice data - line items, totals, vendor, project - from raw text.",
        "model": os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile") + " via Groq",
        "tools": "with_structured_output(IntakeResult)",
    },
    {
        "actor": Actor.COMPLIANCE_AGENT.value,
        "name": "Compliance Agent",
        "role": "Applies deterministic policy rules (W-9, PE sign-off, subtotal mismatch) and writes the human-readable justification.",
        "model": os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile") + " via Groq",
        "tools": "with_structured_output(ComplianceJustification) + Python policy table",
    },
    {
        "actor": Actor.FINANCE_AGENT.value,
        "name": "Finance Agent",
        "role": "Drafts the payment instruction, citing vendor history. Re-uses the human's edits when an approver tweaks the draft.",
        "model": os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile") + " via Groq",
        "tools": "with_structured_output(PaymentInstruction) + lookup_vendor_history()",
    },
]


# ---------- policy directory ----------

# The actual rules live in agents/compliance.py (deterministic). This block
# describes them in plain English so the UI can present the SAME rules the
# Compliance Agent enforces - and the audit log shows when each one fired.
POLICIES: list[dict[str, Any]] = [
    {
        "policy": "VENDOR_ONBOARDING",
        "title": "Missing W-9 blocks payment",
        "description": (
            "Payment cannot be processed unless the vendor's IRS Form W-9 is on file. "
            "Required for 1099 reporting; without it the firm risks 24% backup withholding penalties."
        ),
        "severity": "blocking",
        "trigger_summary": "vendor.w9_on_file == false",
        "owner": "Accounts Payable",
    },
    {
        "policy": "PE_SIGNOFF_OVER_5K",
        "title": "Invoices over $5,000 need PE sign-off",
        "description": (
            "Any invoice with a subtotal at or above $5,000 must be reviewed and signed off by a "
            "Professional Engineer before payment is authorized."
        ),
        "severity": "review",
        "trigger_summary": "invoice.subtotal_cents >= 500_000",
        "owner": "Engineering Manager",
    },
    {
        "policy": "SUBTOTAL_MISMATCH",
        "title": "Stated total must match itemized lines",
        "description": (
            "When the printed Total on an invoice differs from the sum of the line items by more "
            "than $1.00, route the invoice to a human approver before paying."
        ),
        "severity": "review",
        "trigger_summary": "abs(invoice.stated_total - invoice.subtotal) > 100",
        "owner": "Accounts Payable",
    },
]


@app.get("/policies")
def list_policies():
    """Active policy rules with live hit counts derived from the audit log."""
    with Session(engine) as session:
        all_audits = session.exec(select(AuditEntry)).all()

    out: list[dict[str, Any]] = []
    for p in POLICIES:
        firings = []
        for a in all_audits:
            if a.actor != Actor.COMPLIANCE_AGENT:
                continue
            findings = (a.payload or {}).get("findings") or []
            if any(f.get("policy") == p["policy"] for f in findings):
                firings.append(a)
        last = max((a.timestamp for a in firings), default=None)
        out.append(
            {
                **p,
                "active": True,
                "hit_count": len(firings),
                "last_triggered_at": last.isoformat() if last else None,
            }
        )
    return out


@app.get("/agents")
def list_agents():
    """Each registered agent with live activity counts pulled from the audit log."""
    today = _today_utc_start()
    with Session(engine) as session:
        all_audits = session.exec(select(AuditEntry)).all()

    out: list[dict[str, Any]] = []
    for meta in AGENT_DIRECTORY:
        actor_audits = [a for a in all_audits if a.actor.value == meta["actor"]]
        last = max((a.timestamp for a in actor_audits), default=None)
        out.append(
            {
                **meta,
                "count_today": sum(1 for a in actor_audits if a.timestamp >= today),
                "total_actions": len(actor_audits),
                "last_active_at": last.isoformat() if last else None,
                "status": "online",  # always - the agent is just code, no daemon
            }
        )
    return out


# ---------- metrics ----------

def _today_utc_start() -> datetime:
    """Midnight UTC for the current day. We aggregate 'today' from this."""
    now = datetime.utcnow()
    return now.replace(hour=0, minute=0, second=0, microsecond=0)


# Number of days surfaced in the dashboard activity chart.
ACTIVITY_WINDOW_DAYS = 14


@app.get("/metrics")
def metrics():
    """Aggregate KPIs + per-agent stats + recent activity for the dashboard.

    All counts are 'today' (since UTC midnight). totals are lifetime - that
    feels right for $ processed because the demo session is short.
    """
    today = _today_utc_start()

    with Session(engine) as session:
        all_tasks = session.exec(select(Task)).all()
        all_audits = session.exec(select(AuditEntry).order_by(AuditEntry.id.desc())).all()
        all_approvals = session.exec(select(Approval)).all()
        invoices_by_id = {i.id: i for i in session.exec(select(Invoice)).all()}

    approvals_by_task: dict[int, Approval] = {}
    for ap in all_approvals:
        # If multiple approvals exist for a task (re-runs), keep the latest.
        existing = approvals_by_task.get(ap.task_id)
        if existing is None or ap.approved_at > existing.approved_at:
            approvals_by_task[ap.task_id] = ap

    tasks_today = sum(1 for t in all_tasks if t.created_at >= today)
    auto_approved_today = sum(
        1 for t in all_tasks
        if t.status == InvoiceStatus.APPROVED and t.created_at >= today
    )
    awaiting_approval = sum(1 for t in all_tasks if t.status == InvoiceStatus.AWAITING_APPROVAL)
    blocked_today = sum(
        1 for t in all_tasks
        if t.status == InvoiceStatus.BLOCKED and t.created_at >= today
    )

    # Sum the FINAL committed payment amount for tasks that ended approved.
    total_processed_cents = 0
    edited_approvals = 0
    for a in all_audits:
        if a.actor != Actor.FINANCE_AGENT:
            continue
        amount = (a.payload or {}).get("amount_cents")
        if isinstance(amount, int):
            total_processed_cents += amount
        if a.action == "commit_edited_payment":
            edited_approvals += 1

    # Heuristic: each auto-approved invoice saves ~6 min of human review,
    # each edited approval still saves ~2 min. Convert to hours.
    minutes_saved = auto_approved_today * 6 + edited_approvals * 2
    hours_saved_estimate = round(minutes_saved / 60, 1)

    anomalies_caught_today = sum(
        1 for a in all_audits
        if a.actor == Actor.COMPLIANCE_AGENT
        and a.timestamp >= today
        and any(
            f.get("policy") == "SUBTOTAL_MISMATCH"
            for f in (a.payload or {}).get("findings", []) or []
        )
    )

    memory_accesses_today = sum(
        1 for a in all_audits
        if a.timestamp >= today
        and (a.payload or {}).get("memory_lookup") is not None
    )

    # Per-agent activity
    per_agent: list[dict[str, Any]] = []
    for actor in (Actor.INTAKE_AGENT, Actor.COMPLIANCE_AGENT, Actor.FINANCE_AGENT):
        actor_audits = [a for a in all_audits if a.actor == actor]
        last = max((a.timestamp for a in actor_audits), default=None)
        per_agent.append(
            {
                "actor": actor.value,
                "count_today": sum(1 for a in actor_audits if a.timestamp >= today),
                "total_actions": len(actor_audits),
                "last_active_at": last.isoformat() if last else None,
            }
        )

    # Recent activity - newest first, joined to invoice for vendor context
    recent_activity: list[dict[str, Any]] = []
    for a in all_audits[:10]:
        task = next((t for t in all_tasks if t.id == a.task_id), None)
        invoice = invoices_by_id.get(task.invoice_id) if task else None
        recent_activity.append(
            {
                "id": a.id,
                "task_id": a.task_id,
                "vendor": invoice.vendor if invoice else None,
                "actor": a.actor.value,
                "action": a.action,
                "reasoning": a.reasoning,
                "timestamp": a.timestamp.isoformat(),
            }
        )

    # --- Chart datasets ---

    def classify_task(t: Task) -> str:
        """Bucket a task into one of: auto_approved, needs_review, blocked, in_progress."""
        if t.status == InvoiceStatus.BLOCKED:
            return "blocked"
        if t.status == InvoiceStatus.APPROVED:
            return "needs_review" if t.id in approvals_by_task else "auto_approved"
        if t.status == InvoiceStatus.REJECTED:
            return "needs_review"
        return "in_progress"

    # 1. Activity over time - last 14 days, by outcome.
    activity_series: list[dict[str, Any]] = []
    window_start = today - timedelta(days=ACTIVITY_WINDOW_DAYS - 1)
    for i in range(ACTIVITY_WINDOW_DAYS):
        day_start = window_start + timedelta(days=i)
        day_end = day_start + timedelta(days=1)
        bucket = {"auto_approved": 0, "needs_review": 0, "blocked": 0}
        for t in all_tasks:
            if day_start <= t.created_at < day_end:
                cat = classify_task(t)
                if cat in bucket:
                    bucket[cat] += 1
        activity_series.append({"date": day_start.date().isoformat(), **bucket})

    # 2. Per-agent action mix - lifetime action counts per agent.
    agent_action_mix = [
        {"actor": entry["actor"], "count": entry["total_actions"]}
        for entry in per_agent
    ]

    # 3. Approval outcomes - lifetime totals across all tasks.
    approval_outcomes = {"auto_approved": 0, "needs_review": 0, "blocked": 0, "in_progress": 0}
    for t in all_tasks:
        approval_outcomes[classify_task(t)] += 1

    # 4. Top vendors by $ processed - lifetime, finance-committed amounts only.
    vendor_totals: dict[str, int] = {}
    for a in all_audits:
        if a.actor != Actor.FINANCE_AGENT:
            continue
        amount = (a.payload or {}).get("amount_cents")
        if not isinstance(amount, int):
            continue
        task = next((t for t in all_tasks if t.id == a.task_id), None)
        invoice = invoices_by_id.get(task.invoice_id) if task else None
        if invoice is None:
            continue
        vendor_totals[invoice.vendor] = vendor_totals.get(invoice.vendor, 0) + amount
    top_vendors = [
        {"vendor": v, "total_cents": c}
        for v, c in sorted(vendor_totals.items(), key=lambda x: -x[1])[:5]
    ]

    return {
        "tasks_today": tasks_today,
        "auto_approved_today": auto_approved_today,
        "awaiting_approval": awaiting_approval,
        "blocked_today": blocked_today,
        "total_processed_cents": total_processed_cents,
        "hours_saved_estimate": hours_saved_estimate,
        "anomalies_caught_today": anomalies_caught_today,
        "memory_accesses_today": memory_accesses_today,
        "recent_activity": recent_activity,
        "activity_series": activity_series,
        "agent_action_mix": agent_action_mix,
        "approval_outcomes": approval_outcomes,
        "top_vendors": top_vendors,
    }


@app.get("/invoices")
def list_invoices():
    with Session(engine) as session:
        rows = session.exec(select(Invoice).order_by(Invoice.id)).all()
    return [
        {
            "id": r.id,
            "vendor": r.vendor,
            "project_code": r.project_code,
            "amount_cents": r.amount_cents,
            "vendor_w9_on_file": r.vendor_w9_on_file,
            "status": r.status.value,
            "raw_text": r.raw_text,
        }
        for r in rows
    ]


@app.post("/invoices")
def create_invoice(payload: CreateInvoiceRequest):
    with Session(engine) as session:
        invoice = Invoice(**payload.model_dump(), status=InvoiceStatus.PENDING)
        session.add(invoice)
        session.commit()
        session.refresh(invoice)
    return {"id": invoice.id, "status": invoice.status.value}


def _run_graph(initial_state: dict[str, Any], task_id: int) -> None:
    """Run the LangGraph workflow in a worker thread so /start can return
    immediately and /stream can emit tokens as they arrive."""
    config = {"configurable": {"thread_id": str(task_id)}}
    try:
        graph.invoke(initial_state, config=config)
    except Exception as e:  # noqa: BLE001 - surface errors but don't crash the worker
        print(f"[graph error task={task_id}] {e}")


def _resume_graph(task_id: int, resume_value: dict[str, Any]) -> None:
    """Resume a paused graph. If the in-memory checkpoint is gone (the server
    was restarted while the task was paused at human_review), fall back to
    finalizing the task directly so the human's decision still lands and the
    UI doesn't get stuck on a dead awaiting_approval row.
    """
    config = {"configurable": {"thread_id": str(task_id)}}
    snapshot = graph.get_state(config)
    has_checkpoint = bool(snapshot and snapshot.values)

    if not has_checkpoint:
        _finalize_orphan_task(task_id, resume_value)
        return

    try:
        graph.invoke(Command(resume=resume_value), config=config)
    except Exception as e:  # noqa: BLE001
        print(f"[graph resume error task={task_id}] {e}")


def _finalize_orphan_task(task_id: int, resume_value: dict[str, Any]) -> None:
    """The LangGraph checkpoint is gone (server restart). Write the human
    decision audit, mark the task as approved/rejected, and stamp a system
    note so the audit log is honest about the orphan path."""
    decision = resume_value.get("decision", "unknown")
    note = resume_value.get("human_note") or "(no note)"

    with Session(engine) as session:
        task = session.get(Task, task_id)
        if task is None:
            return

        # Write the human's decision row
        session.add(
            AuditEntry(
                task_id=task_id,
                actor=Actor.HUMAN,
                node=WorkflowNode.HUMAN_REVIEW,
                action=f"human_{decision}",
                reasoning=note,
                payload=resume_value,
            )
        )
        # System note explaining the orphan path
        session.add(
            AuditEntry(
                task_id=task_id,
                actor=Actor.SYSTEM,
                node=WorkflowNode.HUMAN_REVIEW,
                action="resume_after_restart",
                reasoning=(
                    "Workflow state was lost during a server restart. The human's "
                    "decision was recorded directly without re-running Finance. In "
                    "production this would not happen - checkpoints would persist."
                ),
                payload={},
            )
        )
        new_status = (
            InvoiceStatus.APPROVED if decision == "approve" else InvoiceStatus.REJECTED
        )
        task.current_node = WorkflowNode.DONE
        task.status = new_status
        task.updated_at = datetime.utcnow()
        session.add(task)

        session.add(
            AuditEntry(
                task_id=task_id,
                actor=Actor.ORCHESTRATOR,
                node=WorkflowNode.DONE,
                action="workflow_complete",
                reasoning=f"Workflow finished with status: {new_status.value}.",
                payload={"final_status": new_status.value},
            )
        )
        session.commit()
    streaming.clear(task_id)


@app.post("/invoices/{invoice_id}/start")
def start_workflow(invoice_id: int, background_tasks: BackgroundTasks):
    initial_state = _start_task_for(invoice_id)
    task_id = initial_state["task_id"]

    # Reset any leftover stream buffer from a prior run on this task_id
    streaming.clear(task_id)
    # Run the graph in the background - return the task immediately so the
    # frontend can open the SSE stream and watch tokens land in real time.
    background_tasks.add_task(_run_graph, initial_state, task_id)

    with Session(engine) as session:
        task = session.get(Task, task_id)
    return _serialize_task(task)


@app.get("/tasks")
def list_tasks():
    with Session(engine) as session:
        rows = session.exec(select(Task).order_by(Task.id.desc())).all()
    return [_serialize_task(r) for r in rows]


@app.get("/tasks/{task_id}")
def get_task(task_id: int):
    with Session(engine) as session:
        task = session.get(Task, task_id)
        if task is None:
            raise HTTPException(404, "task not found")
    return _serialize_task(task)


@app.post("/tasks/{task_id}/approve")
def approve_task(task_id: int, payload: ApprovalRequest, background_tasks: BackgroundTasks):
    with Session(engine) as session:
        task = session.get(Task, task_id)
        if task is None:
            raise HTTPException(404, "task not found")
        if task.status != InvoiceStatus.AWAITING_APPROVAL:
            raise HTTPException(409, f"task not awaiting approval (status={task.status.value})")

        approval = Approval(
            task_id=task_id,
            decision=payload.decision,
            human_note=payload.human_note,
            edited_payload=payload.edited_payload,
        )
        session.add(approval)
        session.commit()

    # Resume the graph in the background so the SSE stream can render any
    # finance-side narrative tokens that the resumed run emits.
    background_tasks.add_task(
        _resume_graph,
        task_id,
        {
            "decision": payload.decision.value,
            "human_note": payload.human_note,
            "edited_payload": payload.edited_payload,
        },
    )

    with Session(engine) as session:
        task = session.get(Task, task_id)
    return _serialize_task(task)


def _filter_audit_rows(
    actor: Optional[str],
    q: Optional[str],
    limit: Optional[int],
) -> list[AuditEntry]:
    """Apply actor + freetext filters to the audit log. Filters are case-
    insensitive substring on `reasoning` OR `action`.
    """
    with Session(engine) as session:
        stmt = select(AuditEntry).order_by(AuditEntry.id.desc())
        if actor:
            try:
                stmt = stmt.where(AuditEntry.actor == Actor(actor))
            except ValueError:
                # Unknown actor - return empty rather than 400 so the UI's
                # dropdown can't accidentally crash the page.
                return []
        if limit:
            stmt = stmt.limit(limit)
        rows = session.exec(stmt).all()

    if q:
        needle = q.lower()
        rows = [
            r for r in rows
            if needle in (r.reasoning or "").lower() or needle in (r.action or "").lower()
        ]
    return rows


# ---------- vendors ----------

def _vendor_rollup(
    vendor: str,
    invoices: list[Invoice],
    payments: list[PaymentHistory],
) -> dict[str, Any]:
    inv_for_vendor = [i for i in invoices if i.vendor == vendor]
    pay_for_vendor = [p for p in payments if p.vendor == vendor]
    last_paid = max((p.paid_at for p in pay_for_vendor), default=None)
    return {
        "vendor": vendor,
        # W-9 status comes from the latest invoice we have for them - the demo
        # only has one invoice per vendor today, but this generalises.
        "w9_on_file": (inv_for_vendor[-1].vendor_w9_on_file if inv_for_vendor else True),
        "payment_count": len(pay_for_vendor),
        "total_paid_cents": sum(p.amount_cents for p in pay_for_vendor),
        "anomaly_count": sum(1 for p in pay_for_vendor if p.was_anomaly),
        "last_paid_at": last_paid.isoformat() if last_paid else None,
        "invoice_count": len(inv_for_vendor),
    }


@app.get("/vendors")
def list_vendors():
    """List every vendor we know about, with summary KPIs."""
    with Session(engine) as session:
        invoices = session.exec(select(Invoice)).all()
        payments = session.exec(select(PaymentHistory)).all()
    # Union of vendor names across both tables
    names = sorted({i.vendor for i in invoices} | {p.vendor for p in payments})
    return [_vendor_rollup(n, invoices, payments) for n in names]


@app.get("/vendors/{vendor}/profile")
def vendor_profile(vendor: str):
    """Full profile: rollup + payment history + recent invoices."""
    with Session(engine) as session:
        invoices = session.exec(select(Invoice).where(Invoice.vendor == vendor)).all()
        payments = session.exec(
            select(PaymentHistory).where(PaymentHistory.vendor == vendor)
        ).all()
        all_invoices = session.exec(select(Invoice)).all()
        all_payments = session.exec(select(PaymentHistory)).all()
        # Find the most-recent task per invoice for status linking
        tasks_by_invoice: dict[int, Task] = {}
        for t in session.exec(select(Task).order_by(Task.id.desc())).all():
            tasks_by_invoice.setdefault(t.invoice_id, t)

    if not invoices and not payments:
        raise HTTPException(404, f"vendor '{vendor}' not found")

    rollup = _vendor_rollup(vendor, all_invoices, all_payments)

    payments_sorted = sorted(payments, key=lambda p: p.paid_at, reverse=True)
    invoices_sorted = sorted(invoices, key=lambda i: i.created_at, reverse=True)

    return {
        **rollup,
        "payments": [
            {
                "id": p.id,
                "amount_cents": p.amount_cents,
                "paid_at": p.paid_at.isoformat(),
                "was_anomaly": p.was_anomaly,
                "note": p.note,
            }
            for p in payments_sorted
        ],
        "recent_invoices": [
            {
                "id": i.id,
                "project_code": i.project_code,
                "amount_cents": i.amount_cents,
                "status": i.status.value,
                "task_id": tasks_by_invoice.get(i.id).id if tasks_by_invoice.get(i.id) else None,
                "created_at": i.created_at.isoformat(),
            }
            for i in invoices_sorted[:10]
        ],
    }


@app.get("/audit")
def audit_log(
    limit: int = 500,
    actor: Optional[str] = None,
    q: Optional[str] = None,
):
    rows = _filter_audit_rows(actor=actor, q=q, limit=limit)
    return [_serialize_audit(r) for r in rows]


@app.get("/audit/export.csv")
def audit_log_csv(actor: Optional[str] = None, q: Optional[str] = None):
    """Streaming CSV download of the (filtered) audit log."""
    import csv
    import io

    from fastapi.responses import StreamingResponse

    rows = _filter_audit_rows(actor=actor, q=q, limit=None)

    def gen():
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(
            ["id", "task_id", "timestamp", "actor", "node", "action", "reasoning", "payload_json"]
        )
        yield buf.getvalue()
        buf.seek(0)
        buf.truncate(0)
        for r in rows:
            writer.writerow(
                [
                    r.id,
                    r.task_id,
                    r.timestamp.isoformat(),
                    r.actor.value,
                    r.node.value,
                    r.action,
                    r.reasoning,
                    json.dumps(r.payload, default=str),
                ]
            )
            yield buf.getvalue()
            buf.seek(0)
            buf.truncate(0)

    filename = f"audit-meridian-{datetime.utcnow().strftime('%Y%m%d-%H%M')}.csv"
    return StreamingResponse(
        gen(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.get("/tasks/{task_id}/stream")
async def stream_task(task_id: int):
    """SSE: emit `token`, `audit`, `task`, and `done` events as the workflow runs.

    `token`  - each chunk pushed by the StreamCapture callback while an LLM is
               actively generating the agent's narrative pass.
    `audit`  - a finalized audit row (after the structured-output call lands).
    `task`   - task-level status / current_node changes.
    `done`   - workflow reached the DONE node (or paused for human approval).

    The frontend uses tokens for the live "typing" bubble and treats the
    matching audit entry as the canonical record once it arrives.
    """

    POLL_S = 0.1  # 10 Hz - fast enough to feel like real-time typing

    async def event_gen():
        last_audit_id = -1
        last_status: Optional[str] = None
        last_node: Optional[str] = None
        token_cursor = 0
        last_active_actor: Optional[str] = None

        while True:
            # ---- tokens (in-memory buffer, populated by StreamCapture) ----
            chunks, token_cursor = streaming.get_chunks_after(task_id, token_cursor)
            for c in chunks:
                yield {"event": "token", "data": json.dumps(c)}
            active = streaming.get_active_actor(task_id)
            if active != last_active_actor:
                yield {"event": "active", "data": json.dumps({"actor": active})}
                last_active_actor = active

            # ---- audit + task state (DB-backed) ----
            with Session(engine) as session:
                task = session.get(Task, task_id)
                if task is None:
                    yield {"event": "error", "data": json.dumps({"error": "task not found"})}
                    return
                audits = session.exec(
                    select(AuditEntry)
                    .where(AuditEntry.task_id == task_id)
                    .order_by(AuditEntry.id)
                ).all()

            new_audits = [a for a in audits if a.id > last_audit_id]
            if new_audits:
                for a in new_audits:
                    yield {"event": "audit", "data": json.dumps(_serialize_audit(a))}
                last_audit_id = audits[-1].id

            if task.status.value != last_status or task.current_node.value != last_node:
                yield {
                    "event": "task",
                    "data": json.dumps(
                        {
                            "status": task.status.value,
                            "current_node": task.current_node.value,
                        }
                    ),
                }
                last_status = task.status.value
                last_node = task.current_node.value

            # Terminal: workflow is done OR paused for human approval. In the
            # latter case the SSE closes; the frontend re-opens it after the
            # user submits a decision.
            terminal = task.current_node == WorkflowNode.DONE or task.status == InvoiceStatus.AWAITING_APPROVAL
            if terminal:
                # Drain any remaining tokens that arrived between the last poll
                # and now (the LLM call for finance.draft may finish a tick
                # after the task status flips to AWAITING_APPROVAL).
                await asyncio.sleep(POLL_S)
                tail_chunks, _ = streaming.get_chunks_after(task_id, token_cursor)
                for c in tail_chunks:
                    yield {"event": "token", "data": json.dumps(c)}
                yield {"event": "done", "data": json.dumps({"status": task.status.value})}
                return

            await asyncio.sleep(POLL_S)

    return EventSourceResponse(event_gen())
