# Backend - Agent Orchestrator API

FastAPI + LangGraph + Groq (Llama 3.3 70B) + SQLite.

## Setup
```bash
cd apps/api
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # then add your GROQ_API_KEY
```

Get a free Groq key at https://console.groq.com (no card required).

## Run
```bash
uvicorn main:app --reload
```
- API at http://localhost:8000
- Interactive docs at http://localhost:8000/docs

## Endpoints
| Method | Path | Purpose |
|---|---|---|
| `POST` | `/invoices` | Create invoice and start workflow |
| `GET`  | `/tasks` | List all tasks with current node |
| `GET`  | `/tasks/{id}` | Full task state including audit trail |
| `GET`  | `/tasks/{id}/stream` | SSE stream of agent outputs |
| `POST` | `/tasks/{id}/approve` | Submit human approval/rejection/edit |
| `GET`  | `/audit` | Paginated audit log |
| `GET`  | `/health` | Liveness probe |

## Layout
```
main.py           FastAPI app + endpoints
db.py             SQLModel engine + init
models.py         Invoice, Task, AuditEntry, Approval
seed.py           3 demo invoices (clean / >$5K / missing-W9)
agents/
  llm.py          Provider-agnostic LLM factory
  intake.py       Extract structured data from invoice
  compliance.py   Apply policy rules
  finance.py      Draft payment instruction
orchestrator.py   LangGraph StateGraph
```
