"""Planner output and retrieval trace (what we tried)."""

from pydantic import BaseModel, Field


class SubTask(BaseModel):
    """Planner decomposition item."""

    id: str
    question: str
    target_sections: list[str] = Field(default_factory=list)
    suggested_queries: list[str] = Field(default_factory=list)


class ResearchPlan(BaseModel):
    """Template-aware plan."""

    template_id: str
    user_query: str
    assumptions: list[str] = Field(default_factory=list)
    subtasks: list[SubTask] = Field(default_factory=list)


class RetrievalAttempt(BaseModel):
    """Log line for 'what we tried' appendix."""

    step: str
    detail: str
    ts_iso: str
