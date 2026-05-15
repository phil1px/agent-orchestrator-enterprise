"""Compliance agent: apply policy rules and decide if human review is required.

Rules are deterministic (Python) - the LLM only writes the human-readable
justification. This is the right division of labor: policy must be auditable and
testable, narrative must be readable.
"""
from typing import Any

from langchain_core.callbacks import BaseCallbackHandler
from langchain_core.messages import HumanMessage, SystemMessage
from pydantic import BaseModel, Field

from agents.llm import get_llm, get_streaming_llm

PE_SIGNOFF_THRESHOLD_CENTS = 500_000  # $5,000
SUBTOTAL_MISMATCH_TOLERANCE_CENTS = 100  # $1.00 - anything beyond this is a real discrepancy

SYSTEM_PROMPT = """You are a Compliance Agent for a US building-industry consulting firm.
You will be given:
  - Extracted invoice data
  - The deterministic findings already produced by policy code

Your job is to write a clear, professional one-paragraph justification of those
findings for the audit log. Do not contradict the findings. Do not add new
findings. Cite specific policies by name when relevant.
"""


class ComplianceJustification(BaseModel):
    justification: str = Field(description="One paragraph, professional tone, plain English.")


def _evaluate_policy(extracted: dict[str, Any], w9_on_file: bool) -> dict[str, Any]:
    findings: list[dict[str, str]] = []
    blocking = False
    requires_human = False

    if not w9_on_file:
        findings.append(
            {
                "policy": "VENDOR_ONBOARDING",
                "severity": "blocking",
                "summary": "Vendor W-9 is not on file. Payment cannot be processed.",
            }
        )
        blocking = True

    subtotal = int(extracted.get("subtotal_cents") or 0)
    stated_total = int(extracted.get("stated_total_cents") or subtotal)
    mismatch = abs(stated_total - subtotal)

    if mismatch > SUBTOTAL_MISMATCH_TOLERANCE_CENTS:
        findings.append(
            {
                "policy": "SUBTOTAL_MISMATCH",
                "severity": "review",
                "summary": (
                    f"Stated invoice total ${stated_total/100:,.2f} does not match the "
                    f"sum of itemized lines ${subtotal/100:,.2f} "
                    f"(off by ${mismatch/100:,.2f}). Requires human review before payment."
                ),
            }
        )
        requires_human = True

    if subtotal >= PE_SIGNOFF_THRESHOLD_CENTS:
        findings.append(
            {
                "policy": "PE_SIGNOFF_OVER_5K",
                "severity": "review",
                "summary": (
                    f"Invoice subtotal ${subtotal/100:,.2f} meets or exceeds the "
                    f"${PE_SIGNOFF_THRESHOLD_CENTS/100:,.0f} threshold and requires "
                    "Professional Engineer sign-off before payment."
                ),
            }
        )
        requires_human = True

    if not findings:
        findings.append(
            {
                "policy": "STANDARD_REVIEW",
                "severity": "info",
                "summary": "No policy exceptions detected. Eligible for standard processing.",
            }
        )

    return {
        "findings": findings,
        "requires_human_review": requires_human,
        "is_blocked": blocking,
    }


NARRATIVE_PROMPT = """Briefly narrate (2-4 short sentences) what you're about
to do as you apply policy to this invoice: name the rules you're checking,
flag any concerns, and indicate whether you'll need a human. Speak in first
person ("I'll check…", "I notice…"). Do not output JSON. Do not invent rules
beyond the deterministic findings you'll be given."""


def run(
    extracted: dict[str, Any],
    w9_on_file: bool,
    stream_callbacks: list[BaseCallbackHandler] | None = None,
) -> dict[str, Any]:
    policy = _evaluate_policy(extracted, w9_on_file)

    narrative = ""
    if stream_callbacks:
        stream_llm = get_streaming_llm(stream_callbacks)
        msg = stream_llm.invoke(
            [
                SystemMessage(content=NARRATIVE_PROMPT),
                HumanMessage(
                    content=(
                        f"Extracted invoice data:\n{extracted}\n\n"
                        f"Deterministic findings:\n{policy['findings']}"
                    )
                ),
            ]
        )
        narrative = (msg.content or "").strip() if hasattr(msg, "content") else str(msg)

    llm = get_llm().with_structured_output(ComplianceJustification)
    result: ComplianceJustification = llm.invoke(
        [
            SystemMessage(content=SYSTEM_PROMPT),
            HumanMessage(
                content=(
                    f"Extracted invoice data:\n{extracted}\n\n"
                    f"Policy findings (deterministic):\n{policy['findings']}"
                )
            ),
        ]
    )

    reasoning = (
        f"{narrative}\n\n{result.justification}" if narrative else result.justification
    )

    return {
        "compliance": {
            **policy,
            "justification": result.justification,
        },
        "reasoning": reasoning,
    }
