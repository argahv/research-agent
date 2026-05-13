"""Planner: decompose user query into template-aware subtasks."""

from __future__ import annotations

import json
import re
import uuid
from datetime import UTC, datetime

from langchain_core.messages import HumanMessage, SystemMessage

from app.core.config import get_settings
from app.services.llm_client import chat_model
from app.schemas.plan import ResearchPlan, RetrievalAttempt, SubTask
from app.schemas.template import TemplateRegistry


SYSTEM = """You are a research planner. Given a user query and a report template, output JSON ONLY:
{
  "assumptions": string[],
  "subtasks": { "id": string, "question": string, "target_sections": string[], "suggested_queries": string[] }[]
}
Map target_sections to section ids from the template. Keep subtasks <= max_subtasks."""


def _stub_plan(template_id: str, user_query: str, max_sub: int) -> ResearchPlan:
    tmpl = TemplateRegistry.get(template_id)
    section_ids = [s.id for s in tmpl.sections]
    subtasks: list[SubTask] = []
    for i, sid in enumerate(section_ids[: max_sub - 1]):
        subtasks.append(
            SubTask(
                id=str(uuid.uuid4()),
                question=f"What credible sources describe '{user_query}' for section '{sid}'?",
                target_sections=[sid],
                suggested_queries=[
                    f"{user_query} {sid.replace('_', ' ')}",
                    f"{user_query} market overview",
                ],
            )
        )
    subtasks.append(
        SubTask(
            id=str(uuid.uuid4()),
            question=f"Summarize risks and data gaps for: {user_query}",
            target_sections=[s.id for s in tmpl.sections if "risk" in s.id or s.required][-1:],
            suggested_queries=[f"{user_query} risks regulatory"],
        )
    )
    return ResearchPlan(
        template_id=template_id,
        user_query=user_query,
        assumptions=[
            "Stub planner: no OpenRouter key or STUB_LLM; using template-driven subtasks.",
        ],
        subtasks=subtasks[:max_sub],
    )


async def plan_research(
    template_id: str,
    user_query: str,
    trace: list[RetrievalAttempt],
    max_subtasks: int,
) -> ResearchPlan:
    settings = get_settings()
    trace.append(
        RetrievalAttempt(
            step="planner_start",
            detail=f"template={template_id}",
            ts_iso=datetime.now(tz=UTC).isoformat(),
        )
    )
    if settings.stub_llm or not settings.openrouter_api_key:
        return _stub_plan(template_id, user_query, max_subtasks)

    tmpl = TemplateRegistry.get(template_id)
    section_lines = "\n".join(f"- {s.id}: {s.title}" for s in tmpl.sections)
    user = f"Template: {tmpl.name}\nSection ids:\n{section_lines}\n\nUser query:\n{user_query}"
    model = chat_model(settings)
    resp = await model.ainvoke(
        [SystemMessage(content=SYSTEM), HumanMessage(content=user)],
    )
    raw = getattr(resp, "content", str(resp))
    try:
        m = re.search(r"\{[\s\S]*\}", raw)
        if not m:
            raise ValueError("no json")
        data = json.loads(m.group())
        subtasks = [SubTask(**s) for s in data.get("subtasks", [])]
        return ResearchPlan(
            template_id=template_id,
            user_query=user_query,
            assumptions=data.get("assumptions", []),
            subtasks=subtasks[:max_subtasks],
        )
    except Exception:
        return _stub_plan(template_id, user_query, max_subtasks)
