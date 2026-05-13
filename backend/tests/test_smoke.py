import os

import pytest

os.environ.setdefault("STUB_LLM", "true")


@pytest.fixture
def client():
    from fastapi.testclient import TestClient

    from app.main import app

    return TestClient(app)


def test_health(client):
    r = client.get("/health")
    assert r.status_code == 200


@pytest.mark.asyncio
async def test_templates_registered():
    from app.schemas.template import TemplateRegistry

    assert TemplateRegistry.MARKET_BRIEF in TemplateRegistry.list_ids()
    assert TemplateRegistry.INVESTMENT_MEMO in TemplateRegistry.list_ids()


@pytest.mark.asyncio
async def test_block_silent_filler():
    from app.schemas.enums import UncertaintyLevel
    from app.schemas.report import SectionContent
    from app.schemas.template import TemplateRegistry
    from app.services.validation import block_silent_filler

    tmpl = TemplateRegistry.get(TemplateRegistry.MARKET_BRIEF)
    bad = SectionContent(
        section_id="executive_summary",
        title="Executive Summary",
        body="A" * 300,
        uncertainty=UncertaintyLevel.SUPPORTED,
        evidence_ids=[],
    )
    fixed = block_silent_filler(tmpl, [bad])[0]
    assert fixed.blocked_reason
    assert "Not found" in fixed.body or "**Not found**" in fixed.body


@pytest.mark.asyncio
async def test_export_contains_coverage_and_appendix():
    from datetime import UTC, datetime

    from app.schemas.enums import UncertaintyLevel
    from app.schemas.report import ResearchReport, SectionContent
    from app.schemas.template import SectionCoverage, TemplateRegistry
    from app.services.export import report_to_markdown

    r = ResearchReport(
        run_id="x",
        template_id=TemplateRegistry.MARKET_BRIEF,
        query="q",
        sections=[
            SectionContent(
                section_id="executive_summary",
                title="Exec",
                body="hello",
                uncertainty=UncertaintyLevel.THIN_EVIDENCE,
                evidence_ids=["e1"],
            )
        ],
        coverage_map=[
            SectionCoverage(
                section_id="executive_summary",
                level=UncertaintyLevel.THIN_EVIDENCE,
                evidence_count=1,
            )
        ],
        what_we_tried=[{"step": "t", "detail": "d", "ts_iso": datetime.now(tz=UTC).isoformat()}],
    )
    md = report_to_markdown(r)
    assert "Coverage map" in md
    assert "What we tried" in md
