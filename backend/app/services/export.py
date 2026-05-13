"""Exports: Markdown + JSON from ResearchReport."""

from __future__ import annotations

import json

from app.schemas.report import ResearchReport


def report_to_markdown(report: ResearchReport) -> str:
    """Human-readable report with citations and coverage appendix."""
    lines: list[str] = []
    lines.append(f"# Research report\n\n**Query:** {report.query}\n")
    lines.append(f"**Template:** `{report.template_id}`  \n")
    lines.append(f"**Run:** `{report.run_id}`  \n")
    if report.model_id:
        lines.append(f"**Model:** {report.model_id}  \n")
    lines.append("\n## Sections\n")
    for sec in report.sections:
        flag = f" _(uncertainty: {sec.uncertainty.value})_"
        if sec.blocked_reason:
            flag += f" — **blocked:** {sec.blocked_reason}"
        lines.append(f"### {sec.title}{flag}\n")
        lines.append(sec.body + "\n")
        if sec.evidence_ids:
            lines.append(f"_Evidence ids:_ `{', '.join(sec.evidence_ids[:8])}`\n")

    lines.append("\n## Coverage map\n")
    for c in report.coverage_map:
        lines.append(
            f"- **{c.section_id}**: {c.level.value} (n={c.evidence_count})"
            + (f" — {c.notes}" if c.notes else "")
            + "\n"
        )

    lines.append("\n## Sources\n")
    for s in report.sources:
        lines.append(f"- [{s.url}]({s.url}) — {s.retrieved_at.isoformat()}\n")

    lines.append("\n## What we tried (retrieval appendix)\n")
    for row in report.what_we_tried:
        lines.append(f"- **{row.get('step')}**: {row.get('detail')} @ {row.get('ts_iso')}\n")

    lines.append("\n## Evidence snippets (for audit)\n")
    for e in report.evidences[:40]:
        lines.append(f"- {e.fact[:300]}… — `{e.source.url}` (id `{e.id}`)\n")

    return "\n".join(lines)


def report_to_json_dict(report: ResearchReport) -> dict:
    """JSON-serializable full artifact."""
    return json.loads(report.model_dump_json())
