"""Seed four demo invoices that exercise the four demo paths:
  1. Clean small invoice              -> straight through, no human gate
  2. Large invoice (>$5K)             -> halts at human review for PE sign-off
  3. Missing W-9                      -> blocked at compliance
  4. Stated total != sum of items     -> flagged for review (anomaly catch)

Also seeds a per-vendor payment history that the Finance agent reads as
"shared memory" before drafting a new payment.
"""
from datetime import datetime, timedelta

from sqlmodel import Session, select

from db import engine, init_db
from models import Invoice, InvoiceStatus, PaymentHistory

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
            "  - Field crew, 1.5 days @ $850/day          $1,275.00\n"
            "  - Drafting and deliverables                  $150.00\n"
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
            "Project BLDG-2024-1098 - Northgate Hospital Expansion\n"
            "\n"
            "Subsurface investigation, Phase II:\n"
            "  - Mobilization, drilling rig                $1,250.00\n"
            "  - Drilling, 1 boring to 50 ft @ $42/ft      $2,100.00\n"
            "  - Lab testing (Atterberg, consolidation)    $1,575.00\n"
            "  - Geotech report, sealed by PE              $2,500.00\n"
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
            "Atlas MEP Drafting - Invoice #A-2241\n"
            "Client: Meridian Structural Consultants\n"
            "Project: BLDG-2024-1142\n"
            "\n"
            "MEP coordination drawings, level 2 and 3       $3,200.00\n"
            "                                    Total     $3,200.00\n"
            "Note: New vendor - W-9 has not yet been provided.\n"
            "Please remit upon receipt."
        ),
    },
    {
        # Stated total padded by $750 above the sum of itemized lines.
        # Line items sum to $4,200.00; printed total claims $4,950.00.
        # Compliance must catch this and route for human review.
        "vendor": "Beacon Welding & Fabrication",
        "vendor_w9_on_file": True,
        "project_code": "BLDG-2024-1056",
        "amount_cents": 495_000,
        "raw_text": (
            "INVOICE BWF-1187\n"
            "Beacon Welding & Fabrication - bill to Meridian Structural Consultants, Inc.\n"
            "Project BLDG-2024-1056 - Riverside Industrial Phase 1\n"
            "\n"
            "Itemized work:\n"
            "  - Misc steel fabrication, shop labor      $2,400.00\n"
            "  - Field welding, 2 crews x 1 day          $1,650.00\n"
            "  - Consumables (rod, gas, grinding discs)    $150.00\n"
            "                              Total Due    $4,950.00\n"
            "Net 30. W-9 on file: yes."
        ),
    },
]


# Realistic-looking past payments per vendor. Hartwell and Cascade are
# established - multiple clean prior payments. Atlas is a new vendor (no
# history). Beacon has one prior anomaly the agent can flag.
def _months_ago(n: int) -> datetime:
    return datetime.utcnow() - timedelta(days=30 * n)


PAYMENT_HISTORY: list[dict] = [
    # Hartwell - 4 small surveying jobs, all clean
    {"vendor": "Hartwell Surveying LLC", "amount_cents": 138_000, "paid_at": _months_ago(2),  "was_anomaly": False, "note": "Topo survey, Westgate Plaza"},
    {"vendor": "Hartwell Surveying LLC", "amount_cents": 142_500, "paid_at": _months_ago(5),  "was_anomaly": False, "note": "Topo survey, Riverside Industrial"},
    {"vendor": "Hartwell Surveying LLC", "amount_cents": 117_000, "paid_at": _months_ago(8),  "was_anomaly": False, "note": "Boundary survey, Maple Heights"},
    {"vendor": "Hartwell Surveying LLC", "amount_cents": 158_000, "paid_at": _months_ago(11), "was_anomaly": False, "note": "Topo + drone, Northgate"},

    # Cascade - geotech, larger amounts, all clean
    {"vendor": "Cascade Geotechnical, PLLC", "amount_cents": 692_000, "paid_at": _months_ago(3),  "was_anomaly": False, "note": "Geotech Phase I, Northgate Hospital"},
    {"vendor": "Cascade Geotechnical, PLLC", "amount_cents": 745_000, "paid_at": _months_ago(7),  "was_anomaly": False, "note": "Borings, Fairview Mixed-Use"},
    {"vendor": "Cascade Geotechnical, PLLC", "amount_cents": 612_500, "paid_at": _months_ago(13), "was_anomaly": False, "note": "Slope stability assessment"},

    # Beacon - one anomaly in their history (prior over-billing)
    {"vendor": "Beacon Welding & Fabrication", "amount_cents": 380_000, "paid_at": _months_ago(2),  "was_anomaly": False, "note": "Steel fab, Westgate"},
    {"vendor": "Beacon Welding & Fabrication", "amount_cents": 425_000, "paid_at": _months_ago(6),  "was_anomaly": False, "note": "Field welding, Riverside"},
    {"vendor": "Beacon Welding & Fabrication", "amount_cents": 280_000, "paid_at": _months_ago(9),  "was_anomaly": True,  "note": "Adjusted down $620 - math error caught by AP"},

    # Atlas - no prior history (new vendor)
]


def seed_if_empty() -> int:
    init_db()
    inserted = 0
    with Session(engine) as session:
        existing = session.exec(select(Invoice)).first()
        if existing is None:
            for row in DEMO_INVOICES:
                session.add(Invoice(status=InvoiceStatus.PENDING, **row))
                inserted += 1

        # Seed payment history independently - same idempotency check
        if session.exec(select(PaymentHistory)).first() is None:
            for row in PAYMENT_HISTORY:
                session.add(PaymentHistory(**row))

        session.commit()
    return inserted


if __name__ == "__main__":
    n = seed_if_empty()
    print(f"Inserted {n} demo invoices." if n else "Database already seeded.")
