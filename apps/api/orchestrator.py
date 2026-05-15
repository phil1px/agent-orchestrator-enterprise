"""LangGraph orchestrator wiring the agents together with a human-in-the-loop pause.

Flow:
    intake -> compliance -> [conditional]
        if blocked      -> done (status=blocked)
        if needs human  -> wait_for_human (interrupt)  -> finance -> done
        else            -> finance -> done

The graph is checkpointed so we can pause at human_review and resume after the
user submits an approval.
"""
import threading
import time
from collections import defaultdict
from datetime import datetime
from typing import Annotated, Any, TypedDict
from uuid import uuid4

from langchain_core.callbacks import BaseCallbackHandler
from langgraph.checkpoint.memory import MemorySaver
from langgraph.graph import END, START, StateGraph
from langgraph.types import interrupt
from sqlmodel import Session

from agents import compliance, finance, intake
from db import engine
from models import Actor, AuditEntry, InvoiceStatus, Task, WorkflowNode
from streaming import StreamCapture


def _merge(_left: dict | None, right: dict | None) -> dict:
    return {**(_left or {}), **(right or {})}


def _append(left: list, right: list) -> list:
    return [*(left or []), *(right or [])]


class WorkflowState(TypedDict, total=False):
    task_id: int
    invoice_id: int
    vendor: str
    w9_on_file: bool
    invoice_text: str

    extracted: Annotated[dict[str, Any], _merge]
    compliance_result: Annotated[dict[str, Any], _merge]
    proposed_payment: Annotated[dict[str, Any], _merge]
    payment: Annotated[dict[str, Any], _merge]

    human_decision: Annotated[dict[str, Any], _merge]
    audit: Annotated[list[dict[str, Any]], _append]

    final_status: str


# ---------- audit helpers ----------

def _persist_audit(
    task_id: int,
    actor: Actor,
    node: WorkflowNode,
    action: str,
    reasoning: str,
    payload: dict[str, Any],
) -> dict[str, Any]:
    entry = AuditEntry(
        task_id=task_id,
        actor=actor,
        node=node,
        action=action,
        reasoning=reasoning,
        payload=payload,
    )
    with Session(engine) as session:
        session.add(entry)
        session.commit()
        session.refresh(entry)
    return {
        "id": entry.id,
        "actor": entry.actor.value,
        "node": entry.node.value,
        "action": entry.action,
        "reasoning": entry.reasoning,
        "payload": entry.payload,
        "timestamp": entry.timestamp.isoformat(),
    }


def _update_task(task_id: int, *, current_node: WorkflowNode, status: InvoiceStatus) -> None:
    with Session(engine) as session:
        task = session.get(Task, task_id)
        if task is None:
            return
        task.current_node = current_node
        task.status = status
        task.updated_at = datetime.utcnow()
        session.add(task)
        session.commit()


def _patch_task_state(task_id: int, patch: dict[str, Any]) -> None:
    """Merge keys into Task.state so the frontend can read transient workflow
    artifacts (e.g. the pre-drafted payment shown in the approval modal)."""
    with Session(engine) as session:
        task = session.get(Task, task_id)
        if task is None:
            return
        task.state = {**(task.state or {}), **patch}
        task.updated_at = datetime.utcnow()
        session.add(task)
        session.commit()


# ---------- nodes ----------

def intake_node(state: WorkflowState) -> WorkflowState:
    task_id = state["task_id"]
    _update_task(task_id, current_node=WorkflowNode.INTAKE, status=InvoiceStatus.RUNNING)

    capture = StreamCapture(task_id, actor="intake_agent", node="intake")
    result = intake.run(state["invoice_text"], stream_callbacks=[capture])
    audit = _persist_audit(
        task_id,
        Actor.INTAKE_AGENT,
        WorkflowNode.INTAKE,
        action="extract_invoice_data",
        reasoning=result["reasoning"],
        payload=result["extracted"],
    )
    return {"extracted": result["extracted"], "audit": [audit]}


def compliance_node(state: WorkflowState) -> WorkflowState:
    task_id = state["task_id"]
    _update_task(task_id, current_node=WorkflowNode.COMPLIANCE, status=InvoiceStatus.RUNNING)

    capture = StreamCapture(task_id, actor="compliance_agent", node="compliance")
    result = compliance.run(state["extracted"], state["w9_on_file"], stream_callbacks=[capture])
    audit = _persist_audit(
        task_id,
        Actor.COMPLIANCE_AGENT,
        WorkflowNode.COMPLIANCE,
        action="apply_policy",
        reasoning=result["reasoning"],
        payload=result["compliance"],
    )
    return {"compliance_result": result["compliance"], "audit": [audit]}


def enter_review_node(state: WorkflowState) -> WorkflowState:
    """Mark the task awaiting approval, pre-draft the payment, write the
    request audit. Runs once."""
    task_id = state["task_id"]
    _update_task(
        task_id,
        current_node=WorkflowNode.HUMAN_REVIEW,
        status=InvoiceStatus.AWAITING_APPROVAL,
    )

    # Pre-draft the payment so the human can review and edit it in the modal
    # before approving. The same draft is reused by finance_node - we don't
    # call the LLM twice. Stream the narrative so the user sees Finance
    # "thinking" before the modal opens.
    capture = StreamCapture(task_id, actor="finance_agent", node="human_review")
    proposed_with_memory = finance.draft(
        vendor=state["vendor"],
        extracted=state["extracted"],
        compliance=state.get("compliance_result", {}),
        stream_callbacks=[capture],
    )
    # Keep the memory_lookup on the LangGraph state so finance_node can also
    # surface it later, but strip it from the payment we patch into task.state
    # - that one's read by the approval modal and shouldn't show internals.
    memory_lookup = proposed_with_memory.get("_memory_lookup")
    proposed_clean = {k: v for k, v in proposed_with_memory.items() if not k.startswith("_")}
    _patch_task_state(task_id, {"proposed_payment": proposed_clean})

    audit_payload: dict[str, Any] = {
        "compliance": state.get("compliance_result"),
        "extracted": state.get("extracted"),
        "proposed_payment": proposed_clean,
    }
    if memory_lookup is not None:
        audit_payload["memory_lookup"] = memory_lookup

    audit = _persist_audit(
        task_id,
        Actor.ORCHESTRATOR,
        WorkflowNode.HUMAN_REVIEW,
        action="request_human_approval",
        reasoning="Compliance flagged this invoice for human review. Workflow paused.",
        payload=audit_payload,
    )
    # Pass the WITH-memory version through the LangGraph state so finance_node
    # can re-surface the lookup in its own audit entry.
    return {"audit": [audit], "proposed_payment": proposed_with_memory}


def wait_for_decision_node(state: WorkflowState) -> WorkflowState:
    """Pause for the human. Re-runs entirely on resume - kept side-effect-free
    so re-execution is harmless. Just returns the decision into state."""
    decision: dict[str, Any] = interrupt(
        {
            "reason": "human_review_required",
            "compliance": state.get("compliance_result"),
            "extracted": state.get("extracted"),
        }
    )
    return {"human_decision": decision}


def record_decision_node(state: WorkflowState) -> WorkflowState:
    """Write the human's decision to the audit log. Runs once."""
    task_id = state["task_id"]
    decision = state.get("human_decision") or {}
    audit = _persist_audit(
        task_id,
        Actor.HUMAN,
        WorkflowNode.HUMAN_REVIEW,
        action=f"human_{decision.get('decision', 'unknown')}",
        reasoning=decision.get("human_note") or "(no note provided)",
        payload=decision,
    )
    return {"audit": [audit]}


def finance_node(state: WorkflowState) -> WorkflowState:
    task_id = state["task_id"]
    _update_task(task_id, current_node=WorkflowNode.FINANCE, status=InvoiceStatus.RUNNING)

    human_edits = (state.get("human_decision") or {}).get("edited_payload")
    proposed = state.get("proposed_payment")  # pre-drafted in enter_review_node, if any

    # Only stream the narrative when we're actually drafting fresh (auto-approve
    # path). When `proposed` is present, the user already watched it stream in
    # enter_review_node - re-streaming would feel duplicated.
    # Truthy check - see note in finance.run(): LangGraph initialises
    # Annotated[dict] state fields to {} so we can't rely on `is None`.
    capture = (
        [StreamCapture(task_id, actor="finance_agent", node="finance")]
        if not proposed
        else None
    )

    result = finance.run(
        vendor=state["vendor"],
        extracted=state["extracted"],
        compliance=state.get("compliance_result", {}),
        human_edits=human_edits,
        proposed=proposed,
        stream_callbacks=capture,
    )

    edited = bool(human_edits)
    action = "commit_edited_payment" if edited else "draft_payment_instruction"
    reasoning = result["reasoning"]
    if edited:
        reasoning = (
            f"Applied human edits to the proposed payment: "
            f"{', '.join(human_edits.keys())}. " + reasoning
        )

    payment = dict(result["payment"])
    memory_lookup = payment.pop("_memory_lookup", None)
    payload = {**payment, "human_edits": human_edits or {}}
    if memory_lookup is not None:
        payload["memory_lookup"] = memory_lookup

    audit = _persist_audit(
        task_id,
        Actor.FINANCE_AGENT,
        WorkflowNode.FINANCE,
        action=action,
        reasoning=reasoning,
        payload=payload,
    )
    return {"payment": payment, "audit": [audit]}


def done_node(state: WorkflowState) -> WorkflowState:
    task_id = state["task_id"]
    compliance_result = state.get("compliance_result") or {}
    decision = (state.get("human_decision") or {}).get("decision")

    if compliance_result.get("is_blocked"):
        status = InvoiceStatus.BLOCKED
    elif decision == "reject":
        status = InvoiceStatus.REJECTED
    else:
        status = InvoiceStatus.APPROVED

    _update_task(task_id, current_node=WorkflowNode.DONE, status=status)

    audit = _persist_audit(
        task_id,
        Actor.ORCHESTRATOR,
        WorkflowNode.DONE,
        action="workflow_complete",
        reasoning=f"Workflow finished with status: {status.value}.",
        payload={"final_status": status.value},
    )
    return {"final_status": status.value, "audit": [audit]}


# ---------- routing ----------

def route_after_compliance(state: WorkflowState) -> str:
    comp = state.get("compliance_result") or {}
    if comp.get("is_blocked"):
        return "done"
    if comp.get("requires_human_review"):
        return "human_review"
    return "finance"


def route_after_human(state: WorkflowState) -> str:
    decision = (state.get("human_decision") or {}).get("decision")
    if decision == "reject":
        return "done"
    return "finance"


# ---------- graph build ----------

_checkpointer = MemorySaver()


def build_graph():
    g = StateGraph(WorkflowState)
    g.add_node("intake", intake_node)
    g.add_node("compliance", compliance_node)
    g.add_node("enter_review", enter_review_node)
    g.add_node("wait_for_decision", wait_for_decision_node)
    g.add_node("record_decision", record_decision_node)
    g.add_node("finance", finance_node)
    g.add_node("done", done_node)

    g.add_edge(START, "intake")
    g.add_edge("intake", "compliance")
    g.add_conditional_edges(
        "compliance",
        route_after_compliance,
        {"done": "done", "human_review": "enter_review", "finance": "finance"},
    )
    g.add_edge("enter_review", "wait_for_decision")
    g.add_edge("wait_for_decision", "record_decision")
    g.add_conditional_edges(
        "record_decision",
        route_after_human,
        {"done": "done", "finance": "finance"},
    )
    g.add_edge("finance", "done")
    g.add_edge("done", END)

    return g.compile(checkpointer=_checkpointer)


graph = build_graph()
