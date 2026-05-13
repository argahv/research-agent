"""Rendered report and export bundles."""

from datetime import UTC, datetime
from typing import Any

from pydantic import BaseModel, Field

from .enums import UncertaintyLevel
from .evidence import Evidence, SourceRef
from .template import SectionCoverage


class SectionContent(BaseModel):
    """Filled section with uncertainty and citation linkage."""

    section_id: str
    title: str
    body: str
    uncertainty: UncertaintyLevel
    evidence_ids: list[str] = Field(default_factory=list)
    blocked_reason: str | None = None


class ResearchReport(BaseModel):
    """Full structured report (JSON artifact)."""

    run_id: str
    template_id: str
    query: str
    generated_at: datetime = Field(default_factory=lambda: datetime.now(tz=UTC))
    model_id: str | None = None
    sections: list[SectionContent] = Field(default_factory=list)
    coverage_map: list[SectionCoverage] = Field(default_factory=list)
    sources: list[SourceRef] = Field(default_factory=list)
    evidences: list[Evidence] = Field(default_factory=list)
    what_we_tried: list[dict[str, Any]] = Field(default_factory=list)
    export_markdown: str = ""
    pipeline_activity: dict[str, Any] | None = Field(
        default=None,
        description="Planner / retrieval / synthesis snapshots for transparency UI.",
    )
