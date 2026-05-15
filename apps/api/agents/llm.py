"""Provider-agnostic LLM factory.

The whole point: every agent imports `get_llm()` from here. To swap to Claude or
GPT-4 in production, change this one function — no agent code changes.
"""
import os

from langchain_core.language_models import BaseChatModel
from langchain_groq import ChatGroq


def get_llm(temperature: float = 0.0) -> BaseChatModel:
    return ChatGroq(
        model=os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile"),
        temperature=temperature,
        max_retries=2,
    )
