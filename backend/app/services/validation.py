"""Validate sections: block 'silent filler' when citations missing (plan §3, §5)."""

from __future__ import annotations

from app.schemas.enums import UncertaintyLevel
from app.schemas.report import SectionContent
from app.schemas.template import ResearchTemplate, SectionCoverage


def apply_coverage(
    template: ResearchTemplate,
    sections: list[SectionContent],
) -> list[SectionCoverage]:
    """Build coverage map for UI."""
    by_id = {s.section_id: s for s in sections}
    out: list[SectionCoverage] = []
    for spec in template.sections:
        sc = by_id.get(spec.id)
        if not sc:
            out.append(
                SectionCoverage(
                    section_id=spec.id,
                    level=UncertaintyLevel.NOT_FOUND,
                    evidence_count=0,
                    notes="Section missing",
                )
            )
            continue
        n = len(sc.evidence_ids)
        level = sc.uncertainty
        notes = None
        if spec.required and level in (
            UncertaintyLevel.NOT_FOUND,
            UncertaintyLevel.THIN_EVIDENCE,
        ):
            notes = "Required section with weak or missing evidence — review before decisions."
        out.append(
            SectionCoverage(
                section_id=spec.id,
                level=level,
                evidence_count=n,
                notes=notes,
            )
        )
    return out


def block_silent_filler(
    template: ResearchTemplate,
    sections: list[SectionContent],
) -> list[SectionContent]:
    """
    If required section has no evidence but body looks like confident narrative, rewrite.
    """
    by_id = {s.id: s for s in template.sections}
    fixed: list[SectionContent] = []
    for sec in sections:
        spec = by_id.get(sec.section_id)
        if not spec:
            fixed.append(sec)
            continue
        if spec.required and spec.min_evidence > 0 and not sec.evidence_ids:
            if sec.uncertainty not in (UncertaintyLevel.NOT_FOUND, UncertaintyLevel.THIN_EVIDENCE):
                sec.uncertainty = UncertaintyLevel.NOT_FOUND
            if "**Not found**" not in sec.body and len(sec.body) > 200:
                sec.blocked_reason = "Silent filler blocked: no evidence ids for required section."
                sec.body = (
                    "**Not found** — automated narrative suppressed pending sources. "
                    + sec.body[:200]
                    + "…"
                )
                sec.evidence_ids = []
        fixed.append(sec)
    return fixed


def eval_flags(
    template: ResearchTemplate,
    sections: list[SectionContent],
) -> list[str]:
    """Light structural eval signals for admin."""
    flags: list[str] = []
    by_id = {s.section_id: s for s in sections}
    for spec in template.sections:
        if not spec.required:
            continue
        sc = by_id.get(spec.id)
        if not sc:
            flags.append(f"missing_required:{spec.id}")
            continue
        if spec.min_evidence > 0 and not sc.evidence_ids:
            flags.append(f"uncited_required:{spec.id}")
        if sc.uncertainty == UncertaintyLevel.THIN_EVIDENCE:
            flags.append(f"thin_evidence:{spec.id}")
    return flags
