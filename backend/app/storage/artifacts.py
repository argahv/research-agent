"""Persist reports and metrics; expose versioned reads."""

from __future__ import annotations

import json

from sqlalchemy import desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.schemas.metrics import RunMetrics
from app.schemas.report import ResearchReport
from app.storage.models import ArtifactVersionRow, ResearchRunRow


async def save_run_and_artifact(
    session: AsyncSession,
    report: ResearchReport,
    metrics: RunMetrics,
    budgets: dict,
) -> int:
    """Insert run + artifact version; return version number."""
    run = await session.get(ResearchRunRow, report.run_id)
    if run is None:
        session.add(
            ResearchRunRow(
                id=report.run_id,
                template_id=report.template_id,
                query=report.query,
                metrics_json=json.dumps(metrics.model_dump(mode="json"), default=str),
                budgets_json=json.dumps(budgets, default=str),
            )
        )
    else:
        run.metrics_json = json.dumps(metrics.model_dump(mode="json"), default=str)
        run.budgets_json = json.dumps(budgets, default=str)
    q = await session.execute(
        select(func.max(ArtifactVersionRow.version)).where(
            ArtifactVersionRow.run_id == report.run_id
        )
    )
    prev = q.scalar()
    ver = (prev or 0) + 1
    session.add(
        ArtifactVersionRow(
            run_id=report.run_id,
            version=ver,
            report_json=report.model_dump_json(),
            markdown=report.export_markdown,
        )
    )
    await session.commit()
    return ver


async def get_latest_artifact(session: AsyncSession, run_id: str) -> tuple[ResearchReport, int] | None:
    q = await session.execute(
        select(ArtifactVersionRow)
        .where(ArtifactVersionRow.run_id == run_id)
        .order_by(desc(ArtifactVersionRow.version))
        .limit(1)
    )
    row = q.scalar_one_or_none()
    if not row:
        return None
    rep = ResearchReport.model_validate_json(row.report_json)
    return rep, row.version


async def list_runs(session: AsyncSession, limit: int = 50) -> list[ResearchRunRow]:
    q = await session.execute(
        select(ResearchRunRow).order_by(desc(ResearchRunRow.created_at)).limit(limit)
    )
    return list(q.scalars().all())
