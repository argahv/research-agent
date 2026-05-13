"""Evidence and source objects — unit of grounding."""

from datetime import UTC, datetime
from uuid import uuid4

from pydantic import BaseModel, Field


class SourceRef(BaseModel):
    """Inline citation target."""

    id: str = Field(default_factory=lambda: str(uuid4()))
    url: str
    title: str | None = None
    retrieved_at: datetime = Field(default_factory=lambda: datetime.now(tz=UTC))
    domain_hint: str | None = None


class Evidence(BaseModel):
    """Structured extraction tied to a URL (plan: quote, URL, retrieved_at)."""

    id: str = Field(default_factory=lambda: str(uuid4()))
    fact: str
    quote: str | None = None
    source: SourceRef
    confidence: float = Field(ge=0.0, le=1.0, default=0.7)


class ResearchClaim(BaseModel):
    """Claim mapped to evidence ids (synthesis layer)."""

    claim: str
    evidence_ids: list[str] = Field(default_factory=list)
    confidence: float = Field(ge=0.0, le=1.0, default=0.5)
