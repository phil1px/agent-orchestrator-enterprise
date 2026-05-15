"""Finance agent: draft a payment instruction from approved data."""
from datetime import date, timedelta
from typing import Any

from langchain_core.callbacks import BaseCallbackHandler
from langchain_core.messages import HumanMessage, SystemMessage
from pydantic import BaseModel, Field

from agents.llm import get_llm, get_streaming_llm

SYSTEM_PROMPT = """You are a Finance Agent for a US building-industry consulting firm.
You produce a draft payment instruction for an approved subcontractor invoice.

Be concise and accurate. Reference the invoice number and project code.
Do not exceed the approved amount. Do not invent payment terms.
"""


class PaymentInstruction(BaseModel):
    payee: str
    amount_cents: int
    due_date: str = Field(description="ISO date YYYY-MM-DD.")
    memo: str = Field(description="Short payment memo: invoice number, project code, scope.")
    summary: str = Field(description="One sentence the approver can read at a glance.")


def _default_due_date(payment_terms: str | None) -> str:
    days = 30
    if payment_terms and "45" in payment_terms:
        days = 45
    elif payment_terms and "60" in payment_terms:
        days = 60
    return (date.today() + timedelta(days=days)).isoformat()


NARRATIVE_PROMPT = """Briefly narrate (2-4 short sentences) how you're drafting
this payment: who the payee is, what amount you'll authorize, and any timing
considerations from the payment terms. Speak in first person ("I'll authorize…",
"Net 30 means due…"). Do not output JSON."""


def draft(
    vendor: str,
    extracted: dict[str, Any],
    compliance: dict[str, Any],
    stream_callbacks: list[BaseCallbackHandler] | None = None,
) -> dict[str, Any]:
    """Produce a payment instruction. No side effects, no audit. Used by
    enter_review_node to pre-fill the human-approval modal.
    """
    if stream_callbacks:
        stream_llm = get_streaming_llm(stream_callbacks)
        stream_llm.invoke(
            [
                SystemMessage(content=NARRATIVE_PROMPT),
                HumanMessage(
                    content=(
                        f"Vendor: {vendor}\n"
                        f"Extracted: {extracted}\n"
                        f"Compliance: {compliance}"
                    )
                ),
            ]
        )

    llm = get_llm().with_structured_output(PaymentInstruction)
    result: PaymentInstruction = llm.invoke(
        [
            SystemMessage(content=SYSTEM_PROMPT),
            HumanMessage(
                content=(
                    f"Vendor: {vendor}\n"
                    f"Extracted: {extracted}\n"
                    f"Compliance: {compliance}\n"
                    f"Suggested due date: {_default_due_date(extracted.get('payment_terms'))}"
                )
            ),
        ]
    )
    return result.model_dump()


def run(
    vendor: str,
    extracted: dict[str, Any],
    compliance: dict[str, Any],
    human_edits: dict[str, Any] | None = None,
    proposed: dict[str, Any] | None = None,
    stream_callbacks: list[BaseCallbackHandler] | None = None,
) -> dict[str, Any]:
    """Produce the final payment for the audit log. If a `proposed` payment was
    pre-drafted (by enter_review_node), reuse it instead of calling the LLM
    again — keeps human edits coherent with what they actually saw on screen.
    """
    payment = (
        proposed
        if proposed is not None
        else draft(vendor, extracted, compliance, stream_callbacks=stream_callbacks)
    )
    if human_edits:
        payment = {**payment, **human_edits}

    return {
        "payment": payment,
        "reasoning": payment.get("summary") or "Payment drafted.",
    }
