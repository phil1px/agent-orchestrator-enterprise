# Agent Orchestrator — Enterprise Multi-Agent Demo

A working demonstration of multi-agent collaboration for enterprise back-office workflows, built for US building-industry consulting firms processing subcontractor invoices.

Three specialist agents — **Intake**, **Compliance**, and **Finance** — collaborate under an orchestrator with **shared memory**, **policy enforcement**, **human-in-the-loop approval**, and a **full audit trail**.

## Demo scenario
A subcontractor invoice arrives. The Intake agent extracts structured line items. The Compliance agent applies policy rules (e.g. invoices >$5,000 require PE sign-off, missing W-9 blocks payment). When human review is required, the workflow pauses for an approval decision. The Finance agent then drafts the payment instruction. Every step is recorded in an immutable audit log.

## Architecture
- **Backend:** Python · FastAPI · LangGraph · `langchain-groq` (Llama 3.3 70B Versatile) · SQLite
- **Frontend:** Next.js 15 · Tailwind · shadcn/ui · React Flow
- **Streaming:** Server-Sent Events
- **LLM provider:** swappable via `agents/llm.py` factory — Groq today, Claude / GPT-4 / Gemini one line away

## Repo layout
```
apps/
  api/    FastAPI backend, agents, orchestrator, SQLite
  web/    Next.js dashboard
docs/     Architecture diagram, scaling plan, proposal
```

## Live demo
_Loom + live URL coming after Phase 3._

## Running locally
See [apps/api/README.md](apps/api/README.md) and [apps/web/README.md](apps/web/README.md).
