"""Seed three demo invoices that exercise the three demo paths:
  1. Clean small invoice  -> straight through, no human gate
  2. Large invoice (>$5K) -> halts at human review for PE sign-off
  3. Missing W-9          -> blocked at compliance
"""
from sqlmodel import Session, select

from db import engine, init_db
from models import Invoice, InvoiceStatus

DEMO_INVOICES: list[dict] = [
    {
        "vendor": "Hartwell Surveying LLC",
        "vendor_w9_on_file": True,
        "project_code": "BLDG-2024-1142",
        "amount_cents": 142_500,
        "raw_text": (
            "INVOICE #HS-8842\n"
            "Bill to: Meridian Structural Consultants, Inc.\n"
            "Project: BLDG-2024-1142 (Fairview Mixed-Use)\n"
            "\n"
            "Topographic survey, 2.4-acre site, per scope letter dated 03/14:\n"
            "  - Field crew, 2 days @ $850/day            $1,700.00\n"
            "  - Drafting and deliverables                  $200.00\n"
            "  - Reimbursable mileage (94 mi @ $0.67)        $63.00\n"
            "                                  Total      $1,425.00\n"
            "Net 30 from invoice date.\n"
            "W-9 on file: yes."
        ),
    },
    {
        "vendor": "Cascade Geotechnical, PLLC",
        "vendor_w9_on_file": True,
        "project_code": "BLDG-2024-1098",
        "amount_cents": 742_500,
        "raw_text": (
            "INVOICE 2024-0418\n"
            "From: Cascade Geotechnical, PLLC\n"
            "To: Meridian Structural Consultants, Inc.\n"
            "Project BLDG-2024-1098 — Northgate Hospital Expansion\n"
            "\n"
            "Subsurface investigation, Phase II:\n"
            "  - Mobilization, drilling rig                $1,250.00\n"
            "  - 6 borings to 50 ft, $42/ft                $12,600.00\n"
            "  - Lab testing (Atterberg, consolidation)     $4,800.00\n"
            "  - Geotech report, sealed by PE              $25,500.00\n"
            "  - Less retainer applied                    -$18,725.00\n"
            "                                  Total      $7,425.00\n"
            "Payment terms: Net 45.\n"
            "W-9 on file: yes."
        ),
    },
    {
        "vendor": "Atlas MEP Drafting",
        "vendor_w9_on_file": False,
        "project_code": "BLDG-2024-1142",
        "amount_cents": 320_000,
        "raw_text": (
            "Atlas MEP Drafting — Invoice #A-2241\n"
            "Client: Meridian Structural Consultants\n"
            "Project: BLDG-2024-1142\n"
            "\n"
            "MEP coordination drawings, level 2 and 3       $3,200.00\n"
            "                                    Total     $3,200.00\n"
            "Note: New vendor — W-9 has not yet been provided.\n"
            "Please remit upon receipt."
        ),
    },
]


def seed_if_empty() -> int:
    init_db()
    inserted = 0
    with Session(engine) as session:
        existing = session.exec(select(Invoice)).first()
        if existing is not None:
            return 0
        for row in DEMO_INVOICES:
            session.add(Invoice(status=InvoiceStatus.PENDING, **row))
            inserted += 1
        session.commit()
    return inserted


if __name__ == "__main__":
    n = seed_if_empty()
    print(f"Inserted {n} demo invoices." if n else "Database already seeded.")
