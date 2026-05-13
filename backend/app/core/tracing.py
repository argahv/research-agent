"""Bridge LANGSMITH_* → LANGCHAIN_* for LangSmith / LangGraph tracing.

When ``LANGSMITH_TRACING=true`` (as in `.env.example`), LANGCHAIN_* is **overridden**
from LANGSMITH_* so stale shell values like ``LANGCHAIN_TRACING_V2=false`` cannot block
tracing. Uses `setdefault` only when LANGSMITH_TRACING is unset (legacy behavior).
"""

from __future__ import annotations

import logging
import os
from dataclasses import dataclass

_LOG = logging.getLogger(__name__)

_TRUE = frozenset({"true", "1", "yes", "on"})
_FALSE = frozenset({"false", "0", "no", "off"})


def _parse_bool_pref(val: str | None) -> bool | None:
    if val is None:
        return None
    raw = val.strip().lower()
    if raw == "":
        return None
    if raw in _TRUE:
        return True
    if raw in _FALSE:
        return False
    return None


@dataclass(frozen=True)
class LangSmithTracingStatus:
    """Safe-to-log tracing summary (never exposes API keys)."""

    smith_tracing_pref: bool | None
    chain_tracing_active: bool
    project_name: str | None
    api_key_configured: bool
    note: str | None = None

    def log_line(self) -> str:
        parts = [
            "LangSmith tracing:",
            "on" if self.chain_tracing_active else "off",
        ]
        if self.project_name:
            parts.append(f"project={self.project_name}")
        parts.append(f"LANGCHAIN_API_KEY={'set' if self.api_key_configured else 'unset'}")
        if self.note:
            parts.append(f"note={self.note}")
        return " ".join(parts)


def configure_langsmith_env() -> LangSmithTracingStatus:
    """Call once at startup before invoking LangChain / LangGraph."""

    try:
        from dotenv import load_dotenv

        load_dotenv(override=False)
    except ImportError:
        pass

    smith_raw = os.getenv("LANGSMITH_TRACING")
    smith_pref = _parse_bool_pref(smith_raw)

    smith_key = (os.getenv("LANGSMITH_API_KEY") or "").strip()
    project = os.getenv("LANGSMITH_PROJECT")
    endpoint = os.getenv("LANGSMITH_ENDPOINT")

    note: str | None = None

    def _stub_or_no_router() -> bool:
        stub_llm = os.getenv("STUB_LLM", "").strip().lower() in _TRUE
        no_router = not (os.getenv("OPENROUTER_API_KEY") or "").strip()
        return stub_llm or no_router

    if smith_pref is True:
        os.environ["LANGCHAIN_TRACING_V2"] = "true"
        if smith_key:
            os.environ["LANGCHAIN_API_KEY"] = smith_key
        if project:
            os.environ["LANGCHAIN_PROJECT"] = project
        if endpoint:
            os.environ["LANGCHAIN_ENDPOINT"] = endpoint

        if not smith_key:
            note = (
                "LANGSMITH_TRACING=true but LANGSMITH_API_KEY empty — "
                "LangSmith ingest disabled until a key is set"
            )
        elif _stub_or_no_router():
            note = (
                "stub/offline planner path — expect LangGraph run + node steps in LangSmith, "
                "not ChatOpenAI spans (set OPENROUTER_API_KEY and STUB_LLM=false for planner LLM traces)"
            )
    elif smith_pref is False:
        os.environ["LANGCHAIN_TRACING_V2"] = "false"
        note = "LANGSMITH_TRACING=false"
    elif smith_raw is not None and smith_pref is None:
        note = (
            f"LANGSMITH_TRACING value not recognised ({smith_raw!r}); "
            "only propagating LANGSMITH_* defaults where applicable"
        )
        if smith_key:
            os.environ.setdefault("LANGCHAIN_API_KEY", smith_key)
        if project:
            os.environ.setdefault("LANGCHAIN_PROJECT", project)
        if endpoint:
            os.environ.setdefault("LANGCHAIN_ENDPOINT", endpoint)
    else:
        # LANGSMITH_TRACING unset: legacy setdefault propagation (won't overwrite stale vars).
        if smith_key:
            os.environ.setdefault("LANGCHAIN_API_KEY", smith_key)
        if project:
            os.environ.setdefault("LANGCHAIN_PROJECT", project)
        if endpoint:
            os.environ.setdefault("LANGCHAIN_ENDPOINT", endpoint)

    chain_active = os.environ.get("LANGCHAIN_TRACING_V2", "").strip().lower() in _TRUE
    key_loaded = bool((os.getenv("LANGCHAIN_API_KEY") or "").strip())

    return LangSmithTracingStatus(
        smith_tracing_pref=smith_pref,
        chain_tracing_active=chain_active,
        project_name=project or os.environ.get("LANGCHAIN_PROJECT"),
        api_key_configured=key_loaded,
        note=note,
    )


def emit_tracing_startup_log(status: LangSmithTracingStatus) -> None:
    """Emit a server startup line summarising tracing (caller configures logging levels)."""

    line = status.log_line()
    if (
        status.smith_tracing_pref is True
        and status.chain_tracing_active
        and not status.api_key_configured
    ):
        _LOG.warning("%s", line)
        return
    _LOG.info("%s", line)
