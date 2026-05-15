# Agent Orchestrator - Enterprise Multi-Agent Demo

A working demonstration of multi-agent collaboration for enterprise back-office workflows, built around a single concrete domain: a US building-industry consulting firm processing subcontractor invoices.

**Three specialist agents** - Intake, Compliance, and Finance - collaborate under a checkpointed orchestrator with **shared memory**, **plain-English policy enforcement**, **human-in-the-loop approval with edits**, **token-by-token streaming**, and a **SOC2-grade audit log**.

---

## Why it exists

AI agents that act on financial data are powerful and risky. A single hallucinated "approve payment" or missed compliance check can cost a firm money, reputation, or its W-9 standing with the IRS.

This system is built around one principle: **AI prepares, humans approve.** Every payment instruction is drafted by the Finance agent, every invoice is checked by the Compliance agent, and every action is logged. Nothing leaves the building until either (a) policy says it's auto-approvable or (b) a human clicks Approve.

---

## Architecture

```mermaid
flowchart TB
    User([Approver]):::user
    UI[Next.js dashboard<br/>8 pages: Dashboard / New Invoice / Queue<br/>Audit / Vendors / Agents / Policies / Settings]:::ui
    API[FastAPI backend<br/>auth, metrics, invoices, tasks<br/>audit, vendors, agents, policies]:::api
    Orch[LangGraph orchestrator<br/>checkpointed via MemorySaver]:::orch
    Intake[Intake Agent]:::agent
    Compliance[Compliance Agent]:::agent
    Finance[Finance Agent]:::agent
    Policies[(Policy rules<br/>VENDOR_ONBOARDING<br/>PE_SIGNOFF_OVER_5K<br/>SUBTOTAL_MISMATCH)]:::data
    Memory[(Vendor payment history<br/>shared memory)]:::data
    Audit[(Audit log<br/>append-only)]:::data
    Stream[[Token buffer<br/>per-task SSE]]:::stream

    User -->|browser| UI
    UI -->|REST + SSE| API
    API -->|graph.invoke| Orch
    Orch --> Intake
    Orch --> Compliance
    Orch --> Finance
    Compliance -. reads .-> Policies
    Finance -. reads .-> Memory
    Intake -.->|tokens| Stream
    Compliance -.->|tokens| Stream
    Finance -.->|tokens| Stream
    Stream -.->|SSE events| UI
    Orch -->|every step| Audit
    Audit --> UI

    classDef user fill:#dcfce7,stroke:#22c55e,color:#166534
    classDef ui fill:#dbeafe,stroke:#3b82f6,color:#1e3a8a
    classDef api fill:#e0e7ff,stroke:#6366f1,color:#3730a3
    classDef orch fill:#fce7f3,stroke:#ec4899,color:#831843
    classDef agent fill:#cffafe,stroke:#06b6d4,color:#0e7490
    classDef data fill:#fef3c7,stroke:#f59e0b,color:#78350f
    classDef stream fill:#f5d0fe,stroke:#a855f7,color:#581c87
```

---

## Workflow

The LangGraph state machine each invoice traverses. The human-review pause is split into three nodes (`enter_review` then `wait_for_decision` then `record_decision`) so resume from `interrupt()` doesn't double-execute side effects.

```mermaid
flowchart LR
    Start([Invoice arrives]):::start --> Intake[Intake<br/>extract line items + totals]:::agent
    Intake --> Compliance[Compliance<br/>apply policy rules]:::agent
    Compliance -->|W-9 missing| BlockedDone[Done<br/>BLOCKED]:::done
    Compliance -->|">=$5K or<br/>subtotal mismatch"| EnterReview[Enter Review<br/>pre-draft payment]:::human
    Compliance -->|"clean &<br/>under $5K"| Finance[Finance<br/>draft payment + cite history]:::agent
    EnterReview --> Wait{{Wait for human<br/>interrupt}}:::human
    Wait -->|approve / approve with edits| Finance
    Wait -->|reject| RejectedDone[Done<br/>REJECTED]:::done
    Finance --> ApprovedDone[Done<br/>APPROVED]:::done

    classDef start fill:#dcfce7,stroke:#22c55e,color:#166534
    classDef agent fill:#cffafe,stroke:#06b6d4,color:#0e7490
    classDef human fill:#fef3c7,stroke:#f59e0b,color:#78350f
    classDef done fill:#e5e7eb,stroke:#6b7280,color:#374151
```

---

## Demo scenarios

Each seeded invoice exercises a different policy path:

| Invoice | Amount | What it demonstrates |
|---|---|---|
| **Hartwell Surveying LLC** | $1,425 | Happy path - agents auto-approve, no human needed. Finance cites *"4 prior clean payments averaging $1,388.75"* from shared memory. |
| **Cascade Geotechnical, PLLC** | $7,425 | Human-in-the-loop pause for **PE sign-off** (>$5K threshold). Modal opens with the Finance draft pre-filled - approver can edit due date / amount / memo before approving. |
| **Atlas MEP Drafting** | $3,200 | **Blocked at Compliance** - vendor missing W-9. The agent refuses payment and cites IRS backup-withholding risk. |
| **Beacon Welding & Fabrication** | $4,950 | **Anomaly catch** - printed total ($4,950) doesn't match the sum of itemized lines ($4,200). Compliance flags `SUBTOTAL_MISMATCH` and routes for human review. The vendor memory pill also surfaces a prior anomaly on this vendor. |

A **+ New Invoice** page lets you submit your own invoice or pick one of three quick-fill templates that reproduce the scenarios above.

---

## Pages

| Route | Purpose |
|---|---|
| `/login` | Sign-in (`demo@meridian.com` / `demo123`) |
| `/dashboard` | Live KPI tiles (today's tasks, $ processed, anomalies caught), per-agent stats, recent activity feed |
| `/new-invoice` | Submit a custom invoice (vendor / amount / W-9 / raw text) with templates that exercise each demo path |
| `/queue` | Live workflow view: invoice queue + workflow graph + agent reasoning stream + per-task audit + approval modal |
| `/audit` | Cross-task audit log with actor + freetext filters and CSV export |
| `/vendors` | Vendor directory + per-vendor profile (payment history, anomaly tracking, recent invoices) |
| `/agents` | Per-agent role / model / live action counts; extensibility note for adding a fourth agent |
| `/policies` | Active compliance rules with hit counts and last-triggered timestamps from the audit log |
| `/settings` | Empty placeholder |

---

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| Backend | Python 3.11 · **FastAPI** · **LangGraph** · SQLModel · SQLite · SSE-Starlette | LangGraph's checkpointed state machine fits the human-pause pattern; SQLModel + SQLite is enough for the demo and trivially swaps to Postgres |
| LLM | **Llama 3.3 70B** via Groq (`langchain-groq`) | 500 tok/s for visible streaming; provider-agnostic via `agents/llm.py` - swap to Claude / GPT-4 / Gemini in one line |
| Frontend | **Next.js 16** (App Router, Turbopack) · TypeScript · **Tailwind v4** · React Flow · lucide-react | Server components for the auth gate, client components for the live polling / streaming surfaces |
| Streaming | **Server-Sent Events** | Token-by-token agent narration into the UI, plus task / audit / done events |
| Auth | Cookie-based fake auth | One demo user; production swaps for JWT or OAuth |

---

## Running locally

Backend:
```bash
cd apps/api
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # add your free GROQ_API_KEY from console.groq.com
.venv/bin/uvicorn main:app --reload   # http://localhost:8000
```

Frontend:
```bash
cd apps/web
npm install
npm run dev   # http://localhost:3000
```

Open `http://localhost:3000`, sign in with `demo@meridian.com` / `demo123`, then click **+ New Invoice** in the sidebar (or hit the seeded invoices in the Queue) and watch the agents collaborate.

See [apps/api/README.md](apps/api/README.md) for backend details.

---

## Repo layout

```
apps/
  api/         FastAPI backend, agents, LangGraph orchestrator, SQLite, streaming buffer
  web/         Next.js 16 dashboard, 8 pages under (app)/, login outside the auth gate
render.yaml    Render Blueprint for one-click backend deploy (Python 3.11, free tier)
```

---

## Deployment

The repo is wired for split free-tier hosting:

- **Backend on Render** — `render.yaml` at the repo root is a Blueprint. Pointing a Render account at the repo provisions the FastAPI service automatically; the only secret you paste is `GROQ_API_KEY`.
- **Frontend on Vercel** — Next.js auto-detects. Set `NEXT_PUBLIC_API_URL` to your Render URL in Vercel's project env vars.

Local `.env.local` keeps `NEXT_PUBLIC_API_URL=http://localhost:8000` so `npm run dev` still talks to your local backend.
