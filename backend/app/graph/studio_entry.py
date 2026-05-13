"""LangGraph Studio / `langgraph dev` entry — compiled graph export.

Loads tracing env before importing the pipeline graph so LangSmith honors
LANGSMITH_* when running from the CLI.
"""

from __future__ import annotations

from app.core.tracing import configure_langsmith_env

configure_langsmith_env()

from app.graph.pipeline import build_graph  # noqa: E402

graph = build_graph()
