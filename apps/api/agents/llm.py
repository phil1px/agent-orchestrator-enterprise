"""Provider-agnostic LLM factory.

The whole point: every agent imports `get_llm()` from here. To swap to Claude or
GPT-4 in production, change this one function - no agent code changes.
"""
import os
from typing import Any, Callable

from langchain_core.callbacks import BaseCallbackHandler
from langchain_core.language_models import BaseChatModel
from langchain_groq import ChatGroq

OnToken = Callable[[str], None]


def get_llm(temperature: float = 0.0) -> BaseChatModel:
    """Default LLM for structured-output calls. Streaming is off so
    `with_structured_output(...)` returns the parsed model in one shot."""
    return ChatGroq(
        model=os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile"),
        temperature=temperature,
        max_retries=2,
    )


def get_streaming_llm(
    callbacks: list[BaseCallbackHandler], temperature: float = 0.2
) -> BaseChatModel:
    """LLM configured for token-by-token streaming. Used for the agents'
    narrative pass - a short prose explanation of what they're about to do -
    which gets routed to the UI in real time. The structured pass still uses
    the non-streaming `get_llm()`."""
    return ChatGroq(
        model=os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile"),
        temperature=temperature,
        max_retries=2,
        streaming=True,
        callbacks=callbacks,
    )


class TokenSink(BaseCallbackHandler):
    """Forwards each new LLM token to a caller-supplied callback. Used to push
    tokens into the per-task SSE buffer in real time."""

    def __init__(self, on_token: OnToken) -> None:
        self._on_token = on_token

    def on_llm_new_token(self, token: str, **_kwargs: Any) -> None:
        if token:
            self._on_token(token)
