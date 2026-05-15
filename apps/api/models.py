from datetime import datetime
from enum import Enum
from typing import Any, Optional

from sqlalchemy import Column, JSON
from sqlmodel import Field, SQLModel


class InvoiceStatus(str, Enum):
    PENDING = "pending"
    RUNNING = "running"
    AWAITING_APPROVAL = "awaiting_approval"
    APPROVED = "approved"
    REJECTED = "rejected"
    BLOCKED = "blocked"


class WorkflowNode(str, Enum):
    INTAKE = "intake"
    COMPLIANCE = "compliance"
    HUMAN_REVIEW = "human_review"
    FINANCE = "finance"
    DONE = "done"


class Actor(str, Enum):
    INTAKE_AGENT = "intake_agent"
    COMPLIANCE_AGENT = "compliance_agent"
    FINANCE_AGENT = "finance_agent"
    ORCHESTRATOR = "orchestrator"
    HUMAN = "human"
    SYSTEM = "system"


class Invoice(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    vendor: str
    vendor_w9_on_file: bool = True
    project_code: str
    raw_text: str
    amount_cents: int
    status: InvoiceStatus = Field(default=InvoiceStatus.PENDING)
    created_at: datetime = Field(default_factory=datetime.utcnow)


class Task(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    invoice_id: int = Field(foreign_key="invoice.id", index=True)
    current_node: WorkflowNode = Field(default=WorkflowNode.INTAKE)
    status: InvoiceStatus = Field(default=InvoiceStatus.PENDING)
    state: dict[str, Any] = Field(default_factory=dict, sa_column=Column(JSON))
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)


class AuditEntry(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    task_id: int = Field(foreign_key="task.id", index=True)
    actor: Actor
    node: WorkflowNode
    action: str
    reasoning: str
    payload: dict[str, Any] = Field(default_factory=dict, sa_column=Column(JSON))
    timestamp: datetime = Field(default_factory=datetime.utcnow)


class ApprovalDecision(str, Enum):
    APPROVE = "approve"
    REJECT = "reject"
    EDIT = "edit"


class Approval(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    task_id: int = Field(foreign_key="task.id", index=True)
    decision: ApprovalDecision
    human_note: Optional[str] = None
    edited_payload: Optional[dict[str, Any]] = Field(default=None, sa_column=Column(JSON))
    approved_at: datetime = Field(default_factory=datetime.utcnow)


class PaymentHistory(SQLModel, table=True):
    """Historical payments a vendor has received from us. The Finance agent
    queries this as 'shared memory' before drafting a new payment, so it can
    cite prior amounts and flag anomalies."""

    id: Optional[int] = Field(default=None, primary_key=True)
    vendor: str = Field(index=True)
    amount_cents: int
    paid_at: datetime
    was_anomaly: bool = False
    note: Optional[str] = None
