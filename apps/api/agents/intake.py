"""Intake agent: parse raw invoice text into structured line items + totals."""
from typing import Any

from langchain_core.messages import HumanMessage, SystemMessage
from pydantic import BaseModel, Field

from agents.llm import get_llm

SYSTEM_PROMPT = """You are an Intake Agent for a US building-industry consulting firm.
You receive raw subcontractor invoice text and extract structured data.

Be conservative: if a value is ambiguous or missing, set it to null and note it
in `extraction_notes`. Do not invent data.

All currency values must be returned as integer cents (e.g. $1,425.00 -> 142500).

For totals, distinguish between two values:
  - subtotal_cents: the sum YOU compute by adding the line item amounts you
    extracted. Always equals exactly sum(line_items[*].amount_cents).
  - stated_total_cents: the total printed on the invoice document itself
    (whatever string follows "Total", "Total Due", "Amount Due", etc.).

These can differ — e.g. when the vendor "padded" the total above the sum of
items. Report both honestly; downstream policy will compare them.
"""


class LineItem(BaseModel):
    description: str
    amount_cents: int


class IntakeResult(BaseModel):
    invoice_number: str | None = Field(description="Invoice number string from the document.")
    project_code: str | None = Field(description="Project code referenced on the invoice.")
    line_items: list[LineItem]
    subtotal_cents: int = Field(
        description="Sum of line_items amounts, computed by you. Must equal sum(line_items[*].amount_cents)."
    )
    stated_total_cents: int = Field(
        description="Total amount printed on the invoice document, even if it differs from the sum of line items."
    )
    payment_terms: str | None = Field(description="Net terms phrasing, e.g. 'Net 30'.")
    w9_referenced: bool = Field(description="Does the invoice text reference a W-9 on file?")
    extraction_notes: str = Field(
        description="Anything ambiguous, missing, or unusual. Empty string if clean."
    )


def run(invoice_text: str) -> dict[str, Any]:
    llm = get_llm().with_structured_output(IntakeResult)
    result: IntakeResult = llm.invoke(
        [
            SystemMessage(content=SYSTEM_PROMPT),
            HumanMessage(content=f"Invoice text:\n\n{invoice_text}"),
        ]
    )
    mismatch = abs(result.stated_total_cents - result.subtotal_cents)
    parts = [
        f"Extracted {len(result.line_items)} line items summing to ${result.subtotal_cents/100:,.2f}.",
        f"Document states total of ${result.stated_total_cents/100:,.2f}.",
    ]
    if mismatch > 100:
        parts.append(
            f"NOTE: stated total differs from the sum of items by ${mismatch/100:,.2f} — flagging for downstream review."
        )
    if result.extraction_notes:
        parts.append(f"Notes: {result.extraction_notes}")

    return {
        "extracted": result.model_dump(),
        "reasoning": " ".join(parts),
    }
