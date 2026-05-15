"""In-memory token buffer + LangChain callback that fills it.

Why in-memory: this is per-process state shared between the worker thread that
runs `graph.invoke` and the SSE handler that streams events to the browser.
A real deployment would put this on Redis (or use LangServe). For the demo,
a module-level dict + Lock is plenty.
"""
from __future__ import annotations

from collections import defaultdict
from threading import Lock
from typing import Any, TypedDict

from langchain_core.callbacks import BaseCallbackHandler


class StreamChunk(TypedDict):
    actor: str   # e.g. "intake_agent"
    node: str    # e.g. "intake"
    chunk: str   # the actual token text


# task_id -> append-only list of chunks, in order received
_buffers: dict[int, list[StreamChunk]] = defaultdict(list)
# task_id -> "intake" | "compliance" | "finance" | None  (which actor is currently emitting)
_active_actors: dict[int, str | None] = {}
_lock = Lock()


class StreamCapture(BaseCallbackHandler):
    """Routes the LLM's streamed tokens into the per-task buffer.

    One instance per LLM call - built fresh by the orchestrator before each
    agent runs and torn down after. This way each chunk knows which actor +
    node it belongs to without having to inspect callstack or LangGraph state.
    """

    def __init__(self, task_id: int, actor: str, node: str) -> None:
        self.task_id = task_id
        self.actor = actor
        self.node = node

    def on_llm_start(self, *args: Any, **kwargs: Any) -> None:
        with _lock:
            _active_actors[self.task_id] = self.node

    def on_llm_new_token(self, token: str, **kwargs: Any) -> None:
        if not token:
            return
        with _lock:
            _buffers[self.task_id].append(
                {"actor": self.actor, "node": self.node, "chunk": token}
            )

    def on_llm_end(self, *args: Any, **kwargs: Any) -> None:
        with _lock:
            if _active_actors.get(self.task_id) == self.node:
                _active_actors[self.task_id] = None


# ---------- read APIs (used by the SSE endpoint) ----------

def get_chunks_after(task_id: int, after_index: int) -> tuple[list[StreamChunk], int]:
    """Return new chunks since `after_index` plus the new total length."""
    with _lock:
        buf = _buffers.get(task_id, [])
        return buf[after_index:], len(buf)


def get_active_actor(task_id: int) -> str | None:
    with _lock:
        return _active_actors.get(task_id)


def clear(task_id: int) -> None:
    with _lock:
        _buffers.pop(task_id, None)
        _active_actors.pop(task_id, None)
