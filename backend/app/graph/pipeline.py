"""LangGraph pipeline: planner → parallel retrieve per subtask (Send) → merge → synthesize."""

from __future__ import annotations

import asyncio
import operator
import time
import uuid
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from typing import Annotated, Any, TypedDict

from langgraph.graph import END, StateGraph
from langgraph.types import Send

from app.core.config import Settings, get_settings
from app.graph.activity import full_pipeline_activity
from app.schemas.evidence import Evidence, SourceRef
from app.schemas.metrics import BudgetStatus, RunMetrics
from app.schemas.plan import RetrievalAttempt, SubTask
from app.schemas.report import ResearchReport, SectionContent
from app.schemas.template import SectionCoverage, TemplateRegistry
from app.services import export as export_svc
from app.services.planner import plan_research
from app.services.synthesis import build_sections
from app.services.validation import apply_coverage, block_silent_filler, eval_flags
from app.services.web import fetch_page, naive_extract_facts, search_web


class RetrievalCoordinator:
    """Shared URL dedup + page budget + IO concurrency across parallel LangGraph branches."""

    __slots__ = ("_io_sem", "_lock", "_max_pages", "_pages_used", "_seen")

    def __init__(self, max_pages: int, max_concurrency: int) -> None:
        self._max_pages = max_pages
        self._pages_used = 0
        self._seen: set[str] = set()
        self._lock = asyncio.Lock()
        self._io_sem = asyncio.Semaphore(max_concurrency)

    @asynccontextmanager
    async def io_slot(self):
        await self._io_sem.acquire()
        try:
            yield
        finally:
            self._io_sem.release()

    async def try_begin_fetch(self, url: str) -> bool:
        """Reserve one page slot and claim URL; returns False if duplicate or budget exhausted."""
        async with self._lock:
            if self._pages_used >= self._max_pages:
                return False
            if url in self._seen:
                return False
            self._seen.add(url)
            self._pages_used += 1
            return True


class ResearchState(TypedDict, total=False):
    run_id: str
    template_id: str
    user_query: str
    model_id: str | None

    trace: Annotated[list[dict[str, Any]], operator.add]
    plan: dict[str, Any]
    evidences: Annotated[list[dict[str, Any]], operator.add]

    sections: list[dict[str, Any]]
    coverage: list[dict[str, Any]]
    eval_flags: list[str]
    metrics: dict[str, Any]
    budgets: dict[str, Any]
    sources: Annotated[list[dict[str, Any]], operator.add]

    # Map-reduce: one active subtask per Send branch + per-branch page counts
    _active_subtask: dict[str, Any]
    _retrieve_shard_pages: Annotated[list[int], operator.add]


def _attempt_dict(a: RetrievalAttempt) -> dict[str, Any]:
    return {"step": a.step, "detail": a.detail, "ts_iso": a.ts_iso}


def _research_invoke_config(*, coordinator: RetrievalCoordinator) -> dict[str, Any]:
    return {"configurable": {"retrieval_coordinator": coordinator}}


def route_fan_retrieve(state: ResearchState) -> list[Send] | str:
    """LangGraph conditional edge: fan-out one `retrieve_subtask` Send per planner subtask."""
    raw = (state.get("plan") or {}).get("subtasks") or []
    if not raw:
        return "retrieve_merge"
    return [
        Send(
            "retrieve_subtask",
            {"_active_subtask": t if isinstance(t, dict) else {}},
        )
        for t in raw
    ]


async def node_planner(state: ResearchState, *, config: Settings) -> dict[str, Any]:
    tid = state["template_id"]
    q = state["user_query"]
    trace_list: list[RetrievalAttempt] = []
    plan = await plan_research(
        tid,
        q,
        trace_list,
        max_subtasks=config.max_subquestions,
    )
    trace_dicts = [_attempt_dict(t) for t in trace_list]
    return {
        "trace": trace_dicts,
        "plan": plan.model_dump(),
        "metrics": {
            "subquestions_used": len(plan.subtasks),
            **state.get("metrics", {}),
        },
    }


async def node_retrieve_subtask(
    state: ResearchState,
    *,
    config: Settings,
    coordinator: RetrievalCoordinator,
) -> dict[str, Any]:
    """Retrieve for a single planner subtask (runs in parallel with peer branches via `Send`)."""
    raw_active = state.get("_active_subtask")
    trace_list: list[RetrievalAttempt] = []
    evidences: list[Evidence] = []
    sources_out: list[SourceRef] = []
    branch_pages = 0

    if not raw_active:
        return {
            "_retrieve_shard_pages": [0],
        }

    try:
        st = SubTask.model_validate(raw_active)
    except Exception as exc:
        trace_list.append(
            RetrievalAttempt(
                step="subtask_validate_error",
                detail=str(exc),
                ts_iso=datetime.now(tz=UTC).isoformat(),
            )
        )
        return {
            "trace": [_attempt_dict(t) for t in trace_list],
            "_retrieve_shard_pages": [0],
        }

    for sq in st.suggested_queries[:2]:
        async with coordinator.io_slot():
            urls = await search_web(sq, max_results=2, trace=trace_list)

        if not urls:
            continue

        for url in urls:
            ok_slot = await coordinator.try_begin_fetch(url)
            if not ok_slot:
                trace_list.append(
                    RetrievalAttempt(
                        step="budget_stop",
                        detail="max_pages or duplicate URL (parallel branch)",
                        ts_iso=datetime.now(tz=UTC).isoformat(),
                    )
                )
                continue
            async with coordinator.io_slot():
                title, text = await fetch_page(url, trace_list)
            branch_pages += 1
            if not text:
                continue
            src = SourceRef(
                url=url,
                title=title,
                retrieved_at=datetime.now(tz=UTC),
                domain_hint=url.split("/")[2] if "://" in url else None,
            )
            sources_out.append(src)
            evidences.extend(naive_extract_facts(text, src))

    return {
        "trace": [_attempt_dict(t) for t in trace_list],
        "evidences": [e.model_dump(mode="json") for e in evidences],
        "sources": [s.model_dump(mode="json") for s in sources_out],
        "_retrieve_shard_pages": [branch_pages],
    }


async def node_retrieve_merge(state: ResearchState) -> dict[str, Any]:
    """Reduce: fold per-branch page counters into `metrics.pages_fetched`."""
    shards = state.get("_retrieve_shard_pages") or []
    total_pages = sum(int(x) for x in shards)
    return {
        "metrics": {
            **state.get("metrics", {}),
            "pages_fetched": total_pages,
        },
    }


async def node_synthesize(state: ResearchState, *, config: Settings) -> dict[str, Any]:
    tmpl = TemplateRegistry.get(state["template_id"])
    evidences = [Evidence(**e) for e in state["evidences"]]
    sections = build_sections(tmpl, evidences, state["user_query"])
    sections = block_silent_filler(tmpl, sections)
    cov = apply_coverage(tmpl, sections)
    flags = eval_flags(tmpl, sections)
    low = bool(flags)
    return {
        "sections": [s.model_dump(mode="json") for s in sections],
        "coverage": [c.model_dump(mode="json") for c in cov],
        "eval_flags": flags,
        "metrics": {
            **state.get("metrics", {}),
            "low_confidence": low,
        },
    }


def build_graph(settings: Settings | None = None) -> Any:
    settings = settings or get_settings()

    async def planner_wrap(s: ResearchState) -> dict[str, Any]:
        return await node_planner(s, config=settings)

    async def retrieve_subtask_wrap(s: ResearchState) -> dict[str, Any]:
        # RunnableConfig is patched by LangGraph; coordinator is injected per-run.
        from langgraph.config import get_config

        conf = get_config().get("configurable") or {}
        coord_any = conf.get("retrieval_coordinator")
        if coord_any is None:
            coord_any = RetrievalCoordinator(
                max_pages=int(s.get("budgets", {}).get("max_pages", settings.max_pages_fetched)),
                max_concurrency=settings.max_retrieval_concurrency,
            )
        return await node_retrieve_subtask(s, config=settings, coordinator=coord_any)

    async def retrieve_merge_wrap(s: ResearchState) -> dict[str, Any]:
        return await node_retrieve_merge(s)

    async def synth_wrap(s: ResearchState) -> dict[str, Any]:
        return await node_synthesize(s, config=settings)

    g = StateGraph(ResearchState)
    g.add_node("planner", planner_wrap)
    g.add_node("retrieve_subtask", retrieve_subtask_wrap)
    g.add_node("retrieve_merge", retrieve_merge_wrap)
    g.add_node("synthesize", synth_wrap)
    g.set_entry_point("planner")

    g.add_conditional_edges("planner", route_fan_retrieve)
    g.add_edge("retrieve_subtask", "retrieve_merge")
    g.add_edge("retrieve_merge", "synthesize")
    g.add_edge("synthesize", END)

    return g.compile()


async def run_research_pipeline(
    template_id: str,
    user_query: str,
    *,
    settings: Settings | None = None,
) -> tuple[ResearchReport, RunMetrics]:
    settings = settings or get_settings()
    start = time.perf_counter()
    run_id = str(uuid.uuid4())

    budgets = BudgetStatus(
        max_subquestions=settings.max_subquestions,
        max_pages=settings.max_pages_fetched,
        max_tool_tokens=settings.max_tool_tokens_budget,
    )

    model_id = settings.openrouter_model if settings.llm_available() else "stub-planner"

    init: ResearchState = {
        "run_id": run_id,
        "template_id": template_id,
        "user_query": user_query,
        "model_id": model_id,
        "trace": [],
        "evidences": [],
        "sources": [],
        "budgets": {
            "max_subquestions": budgets.max_subquestions,
            "max_pages": budgets.max_pages,
            "max_tool_tokens": budgets.max_tool_tokens,
        },
        "metrics": {},
    }

    coordinator = RetrievalCoordinator(
        max_pages=budgets.max_pages,
        max_concurrency=settings.max_retrieval_concurrency,
    )
    invoke_cfg = _research_invoke_config(coordinator=coordinator)

    graph = build_graph(settings)
    out = await graph.ainvoke(init, invoke_cfg)

    elapsed_ms = (time.perf_counter() - start) * 1000

    sections = [SectionContent(**x) for x in out["sections"]]
    evidences = [Evidence(**e) for e in out["evidences"]]
    sources = [SourceRef(**x) for x in out.get("sources", [])]
    coverage_map = [SectionCoverage(**x) for x in out.get("coverage", [])]

    trace_rows = out.get("trace", [])
    what_we_tried = list(trace_rows)

    activity = full_pipeline_activity(
        model_id=model_id,
        budgets=dict(init.get("budgets", {})),
        state_after_invoke=dict(out),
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
        what_we_tried=what_we_tried,
        pipeline_activity=activity,
    )
    report.export_markdown = export_svc.report_to_markdown(report)

    m_out: dict[str, Any] = dict(out.get("metrics", {}))
    tokens_est = sum(len(e.fact) + len(e.quote or "") for e in evidences) // 4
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
        eval_flags=list(out.get("eval_flags", [])),
    )

    return report, metrics
