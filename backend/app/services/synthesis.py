"""Synthesize sections from evidences; optional LLM polish with citations enforced."""

from __future__ import annotations

from app.schemas.enums import UncertaintyLevel
from app.schemas.evidence import Evidence
from app.schemas.report import SectionContent
from app.schemas.template import ResearchTemplate, SectionSpec


def _assign_evidences_to_sections(
    template: ResearchTemplate,
    evidences: list[Evidence],
) -> dict[str, list[Evidence]]:
    """Heuristic: distribute evidences across sections by keyword match."""
    buckets: dict[str, list[Evidence]] = {s.id: [] for s in template.sections}
    lower_pool = [(ev, (ev.fact + " " + (ev.quote or "")).lower()) for ev in evidences]
    for spec in template.sections:
        keys = set(spec.title.lower().split()) | set(spec.id.split("_"))
        keys.discard("the")
        keys.discard("and")
        for ev, text in lower_pool:
            if any(k in text for k in keys if len(k) > 2):
                buckets[spec.id].append(ev)
    # round-robin remainder
    i = 0
    ids = [s.id for s in template.sections]
    for ev in evidences:
        placed = sum(1 for bid in ids if ev.id in {x.id for x in buckets[bid]})
        if placed == 0:
            buckets[ids[i % len(ids)]].append(ev)
            i += 1
    return buckets


def build_sections(
    template: ResearchTemplate,
    evidences: list[Evidence],
    query: str,
) -> list[SectionContent]:
    """Create section bodies primarily from evidence facts (grounded baseline)."""
    buckets = _assign_evidences_to_sections(template, evidences)
    sections: list[SectionContent] = []
    for spec in template.sections:
        evs = buckets.get(spec.id, [])
        ids = [e.id for e in evs]
        if spec.min_evidence == 0:
            body = (
                f"Structured risks and uncertainty for `{query}`: "
                f"verify with primary sources; this line is template-generated scaffolding."
            )
            unc = UncertaintyLevel.THIN_EVIDENCE
            if not evs:
                unc = UncertaintyLevel.NOT_FOUND
                body = (
                    "No dedicated risk sources retrieved in this run. "
                    "Run a follow-up with narrower queries or upload corpus."
                )
        elif len(evs) >= spec.min_evidence:
            bullets = "\n".join(
                f"- {e.fact} [{e.source.url}]" for e in evs[:12]
            )
            body = bullets
            unc = UncertaintyLevel.SUPPORTED
        elif evs:
            bullets = "\n".join(
                f"- {e.fact} (thin) [{e.source.url}]" for e in evs
            )
            body = (
                "**Thin evidence** — fewer independent sources than ideal.\n\n" + bullets
            )
            unc = UncertaintyLevel.THIN_EVIDENCE
        else:
            unc = UncertaintyLevel.NOT_FOUND
            body = (
                f"**Not found** in retrieved sources for: {spec.title}. "
                f"Try refining the query or enabling more page fetches."
            )
        sections.append(
            SectionContent(
                section_id=spec.id,
                title=spec.title,
                body=body,
                uncertainty=unc,
                evidence_ids=ids,
            )
        )
    return sections
