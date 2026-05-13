"""Structured snapshots for UI: what the agent did at each stage."""

from __future__ import annotations

from typing import Any


def planner_view(plan: dict[str, Any]) -> dict[str, Any]:
    subtasks = plan.get("subtasks") or []
    return {
        "template_id": plan.get("template_id"),
        "user_query_preview": (plan.get("user_query") or "")[:280],
        "assumptions": plan.get("assumptions") or [],
        "subtasks": [
            {
                "id": st.get("id"),
                "question": st.get("question"),
                "target_sections": st.get("target_sections") or [],
                "suggested_queries": (st.get("suggested_queries") or [])[:8],
            }
            for st in subtasks
        ],
        "subtask_count": len(subtasks),
    }


def retrieval_view(state: dict[str, Any]) -> dict[str, Any]:
    traces = state.get("trace") or []
    sources = state.get("sources") or []
    metrics = state.get("metrics") or {}
    return {
        "pages_fetched": metrics.get("pages_fetched"),
        "sources_count": len(sources),
        "evidence_count": len(state.get("evidences") or []),
        "sources_preview": [
            {"url": s.get("url"), "title": s.get("title"), "domain": s.get("domain_hint")}
            for s in sources[:24]
        ],
        "trace": traces[-120:],  # bounded for payload size
    }


def synthesis_view(state: dict[str, Any]) -> dict[str, Any]:
    sections = state.get("sections") or []
    return {
        "eval_flags": state.get("eval_flags") or [],
        "coverage": state.get("coverage") or [],
        "sections_preview": [
            {
                "section_id": s.get("section_id"),
                "title": s.get("title"),
                "uncertainty": s.get("uncertainty"),
                "evidence_ids_count": len(s.get("evidence_ids") or []),
                "blocked_reason": s.get("blocked_reason"),
            }
            for s in sections
        ],
        "section_count": len(sections),
    }


def full_pipeline_activity(
    *,
    model_id: str | None,
    budgets: dict[str, Any],
    state_after_invoke: dict[str, Any],
) -> dict[str, Any]:
    """Single object stored on ResearchReport + shown in UI after run completes."""
    plan = state_after_invoke.get("plan") or {}
    return {
        "model_id": model_id,
        "budgets": budgets,
        "planner": planner_view(plan),
        "retrieval": retrieval_view(state_after_invoke),
        "synthesis": synthesis_view(state_after_invoke),
    }
