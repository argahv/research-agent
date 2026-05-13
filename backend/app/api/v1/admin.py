"""Admin endpoints: recent runs / metrics."""

from __future__ import annotations

import json

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.storage.artifacts import list_runs
from app.storage.db import get_db

router = APIRouter(tags=["admin"])


@router.get("/admin/runs")
async def admin_runs(
    session: AsyncSession = Depends(get_db),
    limit: int = 50,
):
    rows = await list_runs(session, limit=limit)
    return [
        {
            "run_id": r.id,
            "template_id": r.template_id,
            "query": r.query[:200],
            "created_at": r.created_at.isoformat(),
            "metrics": json.loads(r.metrics_json or "{}"),
            "budgets": json.loads(r.budgets_json or "{}"),
        }
        for r in rows
    ]


@router.get("/templates")
async def list_templates():
    from app.schemas.template import TemplateRegistry

    return {
        "templates": [
            TemplateRegistry.get(tid).model_dump(mode="json")
            for tid in TemplateRegistry.list_ids()
        ]
    }
