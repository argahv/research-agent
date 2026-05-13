"""Tests for LangSmith ↔ LangChain tracing env bridging."""

from __future__ import annotations

import os

import pytest


def test_langsmith_true_overwrites_stale_langchain_off(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("LANGSMITH_TRACING", "true")
    monkeypatch.setenv("LANGCHAIN_TRACING_V2", "false")
    monkeypatch.setenv("LANGSMITH_API_KEY", "test-key-placeholder")
    monkeypatch.setenv("LANGSMITH_PROJECT", "overwrite-test-project")
    monkeypatch.setenv("OPENROUTER_API_KEY", "or-key")  # avoid stub-note branch
    monkeypatch.setenv("STUB_LLM", "false")

    from app.core import tracing as tracing_module
    from importlib import reload

    reload(tracing_module)
    status = tracing_module.configure_langsmith_env()

    assert os.environ["LANGCHAIN_TRACING_V2"] == "true"
    assert os.environ["LANGCHAIN_PROJECT"] == "overwrite-test-project"
    assert status.chain_tracing_active is True
    assert status.api_key_configured is True


def test_langsmith_explicit_false(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("LANGSMITH_TRACING", "false")

    from app.core import tracing as tracing_module
    from importlib import reload

    reload(tracing_module)
    tracing_module.configure_langsmith_env()
    assert os.environ["LANGCHAIN_TRACING_V2"] == "false"
