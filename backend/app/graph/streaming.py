"""Progressive research run for SSE (LangGraph: planner → parallel retrieve → merge → synthesize)."""

from __future__ import annotations

import json
import time
import uuid
from collections.abc import AsyncIterator
from typing import Any

from app.core.config import get_settings
from app.graph.activity import (
    full_pipeline_activity,
    planner_view,
    retrieval_view,
    synthesis_view,
)
from app.graph import pipeline as pipe
from app.schemas.metrics import BudgetStatus, RunMetrics
from app.schemas.report import ResearchReport, SectionContent
from app.schemas.template import SectionCoverage
from app.schemas.evidence import Evidence, SourceRef
from app.services import export as export_svc


_REDUCER_LIST_KEYS = frozenset({"trace", "evidences", "sources"})


def _merge_stream_delta(state: dict[str, Any], delta: dict[str, Any]) -> None:
    """Apply LangGraph channel updates locally for SSE bookkeeping (Annotated reducers = append)."""
    for key, val in delta.items():
        if key in _REDUCER_LIST_KEYS:
            state[key] = list(state.get(key) or []) + list(val or [])
        elif key == "_retrieve_shard_pages":
            cur = list(state.get("_retrieve_shard_pages") or [])
            state["_retrieve_shard_pages"] = cur + list(val or [])
        elif key == "metrics" and isinstance(val, dict):
            merged = dict(state.get("metrics") or {})
            merged.update(val)
            state["metrics"] = merged
        else:
            state[key] = val


async def run_research_streaming_events(
    template_id: str,
    user_query: str,
) -> AsyncIterator[dict[str, Any]]:
    """Yield stage events + final report/metrics for SSE."""
    settings = get_settings()
    start = time.perf_counter()
    run_id = str(uuid.uuid4())
    model_id = settings.openrouter_model if settings.llm_available() else "stub-planner"

    budgets = BudgetStatus(
        max_subquestions=settings.max_subquestions,
        max_pages=settings.max_pages_fetched,
        max_tool_tokens=settings.max_tool_tokens_budget,
    )

    budget_dict = {
        "max_subquestions": budgets.max_subquestions,
        "max_pages": budgets.max_pages,
        "max_tool_tokens": budgets.max_tool_tokens,
    }

    init: pipe.ResearchState = {
        "run_id": run_id,
        "template_id": template_id,
        "user_query": user_query,
        "model_id": model_id,
        "trace": [],
        "evidences": [],
        "sources": [],
        "budgets": budget_dict,
        "metrics": {},
    }

    coordinator = pipe.RetrievalCoordinator(
        max_pages=budgets.max_pages,
        max_concurrency=settings.max_retrieval_concurrency,
    )
    invoke_cfg = pipe._research_invoke_config(coordinator=coordinator)

    graph = pipe.build_graph(settings)

    yield {
        "event": "run_started",
        "run_id": run_id,
        "template_id": template_id,
        "query": user_query,
        "model_id": model_id,
        "budgets": budget_dict,
        "message": "Starting research run (planner → parallel web retrieval → synthesis).",
        "retrieve_concurrency_cap": settings.max_retrieval_concurrency,
    }

    state: dict[str, Any] = dict(init)

    retrieve_branches_planned = 0
    retrieve_branches_done = 0

    async for update in graph.astream(init, invoke_cfg, stream_mode="updates"):
        for node_name, delta in update.items():
            if not isinstance(delta, dict):
                continue
            _merge_stream_delta(state, delta)

            if node_name == "planner":
                plan_dict = state.get("plan") or {}
                retrieve_branches_planned = len(plan_dict.get("subtasks") or [])
                yield {
                    "event": "planner_complete",
                    "stage": "planner",
                    "summary": {
                        "subtasks_planned": retrieve_branches_planned,
                        "assumption_count": len(plan_dict.get("assumptions") or []),
                    },
                    "detail": planner_view(plan_dict),
                    "message": "Planner decomposed the request into subtasks and search queries.",
                }
                yield {
                    "event": "retrieve_map_started",
                    "stage": "retrieval",
                    "phase": "map",
                    "planned_branches": retrieve_branches_planned,
                    "message": (
                        f"Dispatching {retrieve_branches_planned} parallel retrieval branch(es)."
                        if retrieve_branches_planned
                        else "No planner subtasks; retrieval map skipped."
                    ),
                }
                if retrieve_branches_planned == 0:
                    yield {
                        "event": "retrieve_map_progress",
                        "stage": "retrieval",
                        "phase": "map",
                        "completed_branches": 0,
                        "planned_branches": 0,
                        "message": "No parallel branches to execute.",
                    }

            elif node_name == "retrieve_subtask":
                retrieve_branches_done += 1
                yield {
                    "event": "retrieve_map_progress",
                    "stage": "retrieval",
                    "phase": "map",
                    "completed_branches": retrieve_branches_done,
                    "planned_branches": retrieve_branches_planned,
                    "message": "Finished one parallel retrieval branch.",
                }

            elif node_name == "retrieve_merge":
                yield {
                    "event": "retrieve_merge_complete",
                    "stage": "retrieval",
                    "phase": "reduce",
                    "summary": {
                        "pages_fetched": state.get("metrics", {}).get("pages_fetched"),
                        "sources": len(state.get("sources") or []),
                        "evidence_facts": len(state.get("evidences") or []),
                    },
                    "message": "Merged parallel retrieval results into shared evidence state.",
                }
                yield {
                    "event": "retrieve_complete",
                    "stage": "retrieval",
                    "summary": {
                        "pages_fetched": state.get("metrics", {}).get("pages_fetched"),
                        "sources": len(state.get("sources") or []),
                        "evidence_facts": len(state.get("evidences") or []),
                    },
                    "detail": retrieval_view(dict(state)),
                    "message": "Fetched pages and extracted candidate facts with source URLs.",
                }

            elif node_name == "synthesize":
                yield {
                    "event": "synthesize_complete",
                    "stage": "synthesis",
                    "summary": {
                        "sections": len(state.get("sections") or []),
                        "eval_flags": len(state.get("eval_flags") or []),
                    },
                    "detail": synthesis_view(dict(state)),
                    "message": "Mapped evidence into template sections and ran validation gates.",
                }

    elapsed_ms = (time.perf_counter() - start) * 1000

    sections = [SectionContent(**x) for x in state["sections"]]
    evidences = [Evidence(**e) for e in state["evidences"]]
    sources = [SourceRef(**x) for x in state.get("sources", [])]
    coverage_map = [SectionCoverage(**x) for x in state.get("coverage", [])]

    activity = full_pipeline_activity(
        model_id=model_id,
        budgets=budget_dict,
        state_after_invoke=dict(state),
    )

    report = ResearchReport(
        run_id=run_id,
        template_id=template_id,
        query=user_query,
        model_id=model_id,
        sections=sections,
        coverage_map=coverage_map,
        sources=sources,
        evidences=evidences,
        what_we_tried=list(state.get("trace", [])),
        pipeline_activity=activity,
    )
    report.export_markdown = export_svc.report_to_markdown(report)

    tokens_est = sum(len(e.fact) + len(e.quote or "") for e in evidences) // 4
    m_out = dict(state.get("metrics", {}))
    metrics = RunMetrics(
        run_id=run_id,
        latency_ms_total=elapsed_ms,
        tokens_prompt=int(m_out.get("subquestions_used", 0)) * 200 + tokens_est // 3,
        tokens_completion=tokens_est,
        estimated_cost_usd=round(
            (tokens_est + int(m_out.get("subquestions_used", 0)) * 200) / 1_000_000 * 0.15,
            6,
        ),
        subquestions_used=int(m_out.get("subquestions_used", 0)),
        pages_fetched=int(m_out.get("pages_fetched", 0)),
        low_confidence=bool(m_out.get("low_confidence")),
        eval_flags=list(state.get("eval_flags", [])),
    )

    yield {
        "event": "complete",
        "message": "Report ready — citations and coverage map included.",
        "pipeline_activity": activity,
        "report": json.loads(report.model_dump_json()),
        "metrics": metrics.model_dump(mode="json"),
    }
