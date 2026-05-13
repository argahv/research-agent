"use client";

import type { ApiEvidence, ApiSourceRef } from "@/types/research-api";

function ExternalLinkIcon() {
  return (
    <svg aria-hidden="true" width="11" height="11" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <polyline points="15 3 21 3 21 9" />
      <line x1="10" y1="14" x2="21" y2="3" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg aria-hidden="true" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <polyline points="9 12 11 14 15 10" />
    </svg>
  );
}

function MatchBadge({ pct }: { pct: number | null }) {
  if (pct === null) {
    return (
      <span
        className="flex items-center gap-0.5 font-mono text-[10px] font-bold text-clay-muted"
        title="No confidence score from evidence"
      >
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-hidden />
        —
      </span>
    );
  }
  const color = pct >= 90 ? "text-clay-emerald" : pct >= 75 ? "text-clay-amber" : "text-clay-muted";
  return (
    <span className={`flex items-center gap-0.5 font-mono text-[10px] font-bold ${color}`}>
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-hidden />
      {pct}% match
    </span>
  );
}

export function SourceInspector({
  sources,
  evidences,
}: {
  sources: ApiSourceRef[];
  evidences: ApiEvidence[];
}) {
  /** Only show a percentage when `ApiEvidence.confidence` is present (0–1). */
  function confidencePercentForSource(sourceId: string): number | null {
    const ev = evidences.find((e) => e.source?.id === sourceId);
    if (!ev || typeof ev.confidence !== "number" || Number.isNaN(ev.confidence)) return null;
    return Math.round(ev.confidence * 100);
  }

  return (
    <div className="flex flex-col gap-0 p-4">
      {/* Header */}
      <div className="mb-3 flex items-center gap-1.5">
        <ShieldIcon />
        <h2 className="font-heading text-[13px] font-extrabold tracking-tight text-clay-text">Source Inspector</h2>
      </div>

      {/* Source cards */}
      <div className="flex flex-col gap-2.5">
        {sources.slice(0, 8).map((s, i) => (
          <div
            key={s.id}
            className="rounded-[14px] border border-[#e8e5dc] bg-white/90 p-3 shadow-[0_1px_3px_rgb(38_37_30/_0.06)]"
          >
            <div className="mb-1.5 flex items-start justify-between gap-2">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-clay-recessed text-[11px] font-bold text-clay-muted">
                {String(i + 1).padStart(2, "0")}
              </span>
              <MatchBadge pct={confidencePercentForSource(s.id)} />
            </div>
            <p className="line-clamp-2 text-[12px] font-semibold leading-snug text-clay-text">
              {s.title ?? s.domain_hint ?? "Source"}
            </p>
            {s.retrieved_at ? (
              <p className="mt-0.5 font-mono text-[10px] text-clay-muted">{s.retrieved_at}</p>
            ) : null}
            <a
              href={s.url}
              target="_blank"
              rel="noreferrer"
              className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-clay-primary hover:underline"
            >
              View original <ExternalLinkIcon />
            </a>
          </div>
        ))}

        {sources.length === 0 && (
          <p className="py-3 text-xs text-clay-muted">No sources recorded.</p>
        )}

        {sources.length > 8 && (
          <button type="button" className="rounded-[12px] border border-[#e8e5dc] bg-white/70 py-2 text-xs font-semibold text-clay-muted hover:text-clay-text">
            Load all {sources.length} references
          </button>
        )}
      </div>

      {/* AI Verification strip */}
      {evidences.length > 0 && (
        <div className="mt-4 rounded-[14px] border border-[#e0ddd5] bg-[#f7f5ef]/90 p-3">
          <p className="mb-1 flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-widest text-clay-muted">
            <ShieldIcon />
            AI Verification
          </p>
          <p className="text-[11px] leading-relaxed text-clay-muted">
            This report was synthesized from {sources.length > 0 ? `${sources.length} sources` : "multiple sources"}.
            {evidences.length > 0 ? ` Cross-referenced across ${evidences.length} evidence points.` : ""}
          </p>
        </div>
      )}
    </div>
  );
}
