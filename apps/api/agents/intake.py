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
"""


class LineItem(BaseModel):
    description: str
    amount_cents: int


class IntakeResult(BaseModel):
    invoice_number: str | None = Field(description="Invoice number string from the document.")
    project_code: str | None = Field(description="Project code referenced on the invoice.")
    line_items: list[LineItem]
    subtotal_cents: int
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
    return {
        "extracted": result.model_dump(),
        "reasoning": (
            f"Extracted {len(result.line_items)} line items totaling "
            f"${result.subtotal_cents/100:,.2f}. "
            f"Notes: {result.extraction_notes or 'none'}."
        ),
    }
