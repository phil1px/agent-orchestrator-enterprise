"""Shared memory access — wraps the PaymentHistory table behind a simple lookup
helper so the Finance agent can cite prior facts about a vendor.

In production this is where you'd add semantic retrieval over a vector store
(Pinecone/Weaviate). For the demo SQLite + a deterministic aggregation is
plenty — the goal is to *show* the pattern, not to over-engineer it.
"""
from __future__ import annotations

from typing import Any

from sqlmodel import Session, select

from db import engine
from models import PaymentHistory


def lookup_vendor_history(vendor: str) -> dict[str, Any]:
    """Aggregate the vendor's prior payments into a compact summary that fits
    inside an LLM prompt without bloating the context."""
    with Session(engine) as session:
        rows = session.exec(
            select(PaymentHistory).where(PaymentHistory.vendor == vendor)
        ).all()

    if not rows:
        return {
            "vendor": vendor,
            "count": 0,
            "total_cents": 0,
            "avg_cents": 0,
            "min_cents": 0,
            "max_cents": 0,
            "last_paid_at": None,
            "anomaly_count": 0,
            "is_new_vendor": True,
            "recent_payments": [],
        }

    rows_sorted = sorted(rows, key=lambda r: r.paid_at, reverse=True)
    amounts = [r.amount_cents for r in rows]
    total = sum(amounts)
    return {
        "vendor": vendor,
        "count": len(rows),
        "total_cents": total,
        "avg_cents": total // len(rows),
        "min_cents": min(amounts),
        "max_cents": max(amounts),
        "last_paid_at": rows_sorted[0].paid_at.isoformat(),
        "anomaly_count": sum(1 for r in rows if r.was_anomaly),
        "is_new_vendor": False,
        "recent_payments": [
            {
                "amount_cents": r.amount_cents,
                "paid_at": r.paid_at.date().isoformat(),
                "was_anomaly": r.was_anomaly,
                "note": r.note,
            }
            for r in rows_sorted[:3]  # top-3 most recent, for the prompt
        ],
    }
