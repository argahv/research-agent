"""Research API: run pipeline, fetch artifacts, stream progress."""

from __future__ import annotations

import json
from collections.abc import AsyncIterator

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.graph import streaming as stream_mod
from app.graph.pipeline import run_research_pipeline
from app.schemas.metrics import RunMetrics
from app.schemas.report import ResearchReport
from app.schemas.template import TemplateRegistry
from app.services import export as export_svc
from app.storage.artifacts import get_latest_artifact, list_runs, save_run_and_artifact
from app.storage.db import get_db, session_factory

router = APIRouter(tags=["research"])


class ResearchRequest(BaseModel):
    query: str = Field(..., min_length=3)
    template_id: str = Field(default=TemplateRegistry.MARKET_BRIEF)


@router.post("/research")
async def create_research(
    body: ResearchRequest,
    session: AsyncSession = Depends(get_db),
):
    try:
        TemplateRegistry.get(body.template_id)
    except KeyError as exc:
        raise HTTPException(400, str(exc)) from exc

    report, metrics = await run_research_pipeline(
        body.template_id,
        body.query,
    )
    settings = get_settings()
    budgets = {
        "max_subquestions": settings.max_subquestions,
        "max_pages": settings.max_pages_fetched,
        "max_tool_tokens": settings.max_tool_tokens_budget,
    }
    ver = await save_run_and_artifact(session, report, metrics, budgets)
    return {
        "run_id": report.run_id,
        "version": ver,
        "report": json.loads(report.model_dump_json()),
        "markdown": report.export_markdown,
        "metrics": metrics.model_dump(mode="json"),
        "export": {
            "json": export_svc.report_to_json_dict(report),
            "markdown": report.export_markdown,
        },
    }


@router.get("/research/{run_id}")
async def get_research(
    run_id: str,
    session: AsyncSession = Depends(get_db),
):
    res = await get_latest_artifact(session, run_id)
    if not res:
        raise HTTPException(404, "run not found")
    report, ver = res
    return {
        "run_id": report.run_id,
        "version": ver,
        "report": json.loads(report.model_dump_json()),
        "markdown": report.export_markdown,
    }


@router.post("/research/stream")
async def create_research_stream(body: ResearchRequest):
    try:
        TemplateRegistry.get(body.template_id)
    except KeyError as exc:
        raise HTTPException(400, str(exc)) from exc

    async def gen() -> AsyncIterator[str]:
        async for ev in stream_mod.run_research_streaming_events(
            body.template_id,
            body.query,
        ):
            if ev.get("event") == "complete":
                report = ResearchReport.model_validate(ev["report"])
                metrics = RunMetrics.model_validate(ev["metrics"])
                settings = get_settings()
                budgets = {
                    "max_subquestions": settings.max_subquestions,
                    "max_pages": settings.max_pages_fetched,
                    "max_tool_tokens": settings.max_tool_tokens_budget,
                }
                fac = session_factory()
                async with fac() as session:
                    ver = await save_run_and_artifact(session, report, metrics, budgets)
                ev = {**ev, "version": ver}
            yield f"data: {json.dumps(ev, default=str)}\n\n"

    return StreamingResponse(gen(), media_type="text/event-stream")
