"""FastAPI app exposing the multi-agent workflow."""
import asyncio
import json
import os
from contextlib import asynccontextmanager
from typing import Any, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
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
    Task,
    WorkflowNode,
)
from orchestrator import graph
from seed import seed_if_empty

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


@app.post("/invoices/{invoice_id}/start")
def start_workflow(invoice_id: int):
    initial_state = _start_task_for(invoice_id)
    task_id = initial_state["task_id"]
    config = {"configurable": {"thread_id": str(task_id)}}
    graph.invoke(initial_state, config=config)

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
def approve_task(task_id: int, payload: ApprovalRequest):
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

    config = {"configurable": {"thread_id": str(task_id)}}
    graph.invoke(
        Command(
            resume={
                "decision": payload.decision.value,
                "human_note": payload.human_note,
                "edited_payload": payload.edited_payload,
            }
        ),
        config=config,
    )

    with Session(engine) as session:
        task = session.get(Task, task_id)
    return _serialize_task(task)


@app.get("/audit")
def audit_log(limit: int = 100):
    with Session(engine) as session:
        rows = session.exec(
            select(AuditEntry).order_by(AuditEntry.id.desc()).limit(limit)
        ).all()
    return [_serialize_audit(r) for r in rows]


@app.get("/tasks/{task_id}/stream")
async def stream_task(task_id: int):
    """Poll-based SSE: emit a snapshot whenever audit count or status changes.

    Simpler than wiring LangGraph's streaming through the persistence layer, and
    completely sufficient for the demo (each agent step lands as an audit entry).
    """

    async def event_gen():
        last_audit_id = -1
        last_status: Optional[str] = None
        last_node: Optional[str] = None

        while True:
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

            if task.current_node == WorkflowNode.DONE:
                yield {"event": "done", "data": json.dumps({"status": task.status.value})}
                return

            await asyncio.sleep(0.5)

    return EventSourceResponse(event_gen())
