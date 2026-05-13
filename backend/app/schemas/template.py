"""Research template definitions (template-first v1)."""

from pydantic import BaseModel, Field

from .enums import UncertaintyLevel


class SectionSpec(BaseModel):
    """One report section slot in a template."""

    id: str
    title: str
    required: bool = True
    description: str = ""
    min_evidence: int = 1


class ResearchTemplate(BaseModel):
    """Named template: market brief vs investment memo shell."""

    id: str
    name: str
    description: str
    sections: list[SectionSpec]


class SectionCoverage(BaseModel):
    """Per-section coverage signal for UI (uncertainty UX)."""

    section_id: str
    level: UncertaintyLevel
    evidence_count: int = 0
    notes: str | None = None


class TemplateRegistry:
    """In-code registry — two templates for platform-flex v1."""

    MARKET_BRIEF = "market_brief"
    INVESTMENT_MEMO = "investment_memo"

    _templates: dict[str, ResearchTemplate] = {}

    @classmethod
    def register(cls, t: ResearchTemplate) -> None:
        cls._templates[t.id] = t

    @classmethod
    def get(cls, template_id: str) -> ResearchTemplate:
        if template_id not in cls._templates:
            raise KeyError(f"Unknown template: {template_id}")
        return cls._templates[template_id]

    @classmethod
    def list_ids(cls) -> list[str]:
        return list(cls._templates.keys())


def _bootstrap_templates() -> None:
    TemplateRegistry.register(
        ResearchTemplate(
            id=TemplateRegistry.MARKET_BRIEF,
            name="General market brief",
            description="Executive summary, key findings, landscape — with citations.",
            sections=[
                SectionSpec(
                    id="executive_summary",
                    title="Executive Summary",
                    required=True,
                    description="2–4 sentences; must cite sources.",
                    min_evidence=1,
                ),
                SectionSpec(
                    id="key_findings",
                    title="Key Findings",
                    required=True,
                    description="Bullet findings with evidence.",
                    min_evidence=1,
                ),
                SectionSpec(
                    id="market_landscape",
                    title="Market / competitive landscape",
                    required=False,
                    description="Players and segments where evidence exists.",
                    min_evidence=1,
                ),
                SectionSpec(
                    id="data_notes",
                    title="Data & metrics (if available)",
                    required=False,
                    description="Tables or figures only with sources.",
                    min_evidence=1,
                ),
            ],
        )
    )
    TemplateRegistry.register(
        ResearchTemplate(
            id=TemplateRegistry.INVESTMENT_MEMO,
            name="Investment memo (thin shell)",
            description="Bull/Base/Bear and competitor matrix placeholders — thin v1.",
            sections=[
                SectionSpec(
                    id="thesis",
                    title="Thesis / opportunity",
                    required=True,
                    min_evidence=1,
                ),
                SectionSpec(
                    id="bull_base_bear",
                    title="Scenarios (Bull / Base / Bear)",
                    required=True,
                    description="Short scenario bullets; flag thin evidence explicitly.",
                    min_evidence=1,
                ),
                SectionSpec(
                    id="competitors",
                    title="Competitor / landscape matrix",
                    required=False,
                    min_evidence=1,
                ),
                SectionSpec(
                    id="funding_landscape",
                    title="Funding landscape",
                    required=False,
                    min_evidence=1,
                ),
                SectionSpec(
                    id="risks",
                    title="Risks & uncertainties",
                    required=True,
                    min_evidence=0,
                ),
            ],
        )
    )


_bootstrap_templates()
