"use client";

import { ClayCard } from "@/components/clay";
import { MarkdownView } from "@/components/MarkdownView";
import type { ApiEvidence, ApiResearchReport } from "@/types/research-api";

function evidenceById(report: ApiResearchReport): Map<string, ApiEvidence> {
  const m = new Map<string, ApiEvidence>();
  for (const e of report.evidences ?? []) {
    m.set(e.id, e);
  }
  return m;
}

function UncertaintyRibbon({ uncertainty }: { uncertainty: string }) {
  const hue = (() => {
    switch (uncertainty) {
      case "supported":
        return "border-clay-emerald/42 bg-clay-emerald/10 text-clay-text";
      case "thin_evidence":
        return "border-clay-accent/45 bg-clay-accent/14 text-clay-text";
      case "not_found":
      case "stale":
        return "border-clay-accent/52 bg-[#ffe8dc]/93 text-clay-primary";
      default:
        return "border-white/50 bg-[#f3f2ec]/90 text-clay-muted";
    }
  })();
  return (
    <span
      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${hue}`}
    >
      {uncertainty.replace(/_/g, " ") || "unknown"}
    </span>
  );
}

export function ReportCanvas({ report }: { report: ApiResearchReport }) {
  const evMap = evidenceById(report);

  return (
    <div className="flex flex-col gap-5">
      {report.sections.map((sec) => {
        const bullBear = sec.section_id === "bull_base_bear";
        return (
          <ClayCard
            key={sec.section_id}
            className="rounded-[32px] border border-white/50 bg-[#fefdfb]/95 p-5 sm:p-7"
          >
            <header className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-heading text-lg font-extrabold tracking-tight text-clay-text sm:text-xl">
                  {sec.title}
                </h2>
                <p className="mt-1 font-mono text-[11px] text-clay-muted">{sec.section_id}</p>
              </div>
              <UncertaintyRibbon uncertainty={sec.uncertainty} />
            </header>

            {sec.blocked_reason ? (
              <p className="mt-4 rounded-[16px] border border-clay-pink/35 bg-clay-pink/8 px-3 py-2 text-sm text-clay-muted">
                <span className="font-semibold text-clay-pink">Blocked · </span>
                {sec.blocked_reason}
              </p>
            ) : null}

            <div className={`mt-5 ${bullBear ? "rounded-[20px] bg-[#f7f4ee]/93 px-4 py-4" : ""}`}>
              <MarkdownView className="text-sm" markdown={sec.body} />
            </div>

            {sec.evidence_ids?.length ? (
              <details className="mt-5 overflow-hidden rounded-[20px] border border-[#ebe6dc] bg-[#fffaf5]/88 open:[&_summary]:rounded-b-none">
                <summary className="cursor-pointer px-4 py-3 font-heading text-xs font-bold uppercase tracking-wide text-clay-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-clay-primary/35 [&::-webkit-details-marker]:hidden">
                  Evidence · {sec.evidence_ids.length} ids
                </summary>
                <ul className="space-y-3 border-t border-[#ebe6dc] px-4 py-4 text-sm">
                  {sec.evidence_ids.map((id) => {
                    const hit = evMap.get(id);
                    return (
                      <li key={id} className="rounded-[14px] border border-white/50 bg-white/60 p-3">
                        <p className="font-mono text-[11px] font-semibold text-clay-primary">{id}</p>
                        {hit ? (
                          <>
                            <p className="mt-1 text-clay-text">{hit.fact}</p>
                            {hit.quote ? (
                              <blockquote className="mt-2 border-l-2 border-clay-primary/35 pl-3 text-[13px] italic text-clay-muted">
                                {hit.quote}
                              </blockquote>
                            ) : null}
                            <a
                              className="mt-2 inline-block text-xs font-semibold text-clay-primary underline underline-offset-2 hover:text-clay-text"
                              href={hit.source.url}
                              target="_blank"
                              rel="noreferrer"
                            >
                              {hit.source.title ?? hit.source.domain_hint ?? hit.source.url}
                            </a>
                          </>
                        ) : (
                          <p className="mt-1 text-xs text-clay-muted">No matching evidence blob in payload.</p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </details>
            ) : (
              <p className="mt-4 text-xs text-clay-muted">No citations linked for this section.</p>
            )}
          </ClayCard>
        );
      })}
    </div>
  );
}
