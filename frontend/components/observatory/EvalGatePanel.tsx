"use client";

import type { PipelinePhase } from "@/components/pipeline-phase";
import type { PipelineActivity } from "./types";

type CoverageRow = {
  section_id?: string;
  level?: string;
  evidence_count?: number;
  notes?: string | null;
};

/** Surfaces synthesis eval_flags + coverage when a run completes (embedded in pipeline_activity). */
export function EvalGatePanel({
  pipelineActivity,
  phase,
  compact,
}: {
  pipelineActivity: PipelineActivity | null;
  phase: PipelinePhase;
  compact?: boolean;
}) {
  const synthesis = pipelineActivity?.synthesis as
    | {
        eval_flags?: string[];
        coverage?: CoverageRow[];
      }
    | undefined;

  const flags = synthesis?.eval_flags ?? [];
  const coverage = synthesis?.coverage ?? [];

  const show =
    phase === "report" && (flags.length > 0 || coverage.length > 0);
  if (!show) return null;

  return (
    <aside
      className={
        compact
          ? "rounded-[20px] border border-clay-primary/35 bg-[#fff9f2]/93 p-4 shadow-inner"
          : "rounded-[28px] border border-clay-primary/42 bg-gradient-to-br from-[#fff9f5]/96 to-[#f4efe6]/93 p-5 shadow-[0_12px_36px_-16px_rgb(168_51_0_/_0.12)]"
      }
    >
      <h3
        className={
          compact
            ? "font-heading text-xs font-extrabold uppercase tracking-widest text-clay-primary"
            : "font-heading text-sm font-extrabold uppercase tracking-widest text-clay-primary"
        }
      >
        Eval gate
      </h3>
      <p className="mt-1 text-[11px] leading-relaxed text-clay-muted">
        Derived from synthesis validation signals (coverage + flags).
      </p>

      {flags.length ? (
        <ul className="mt-3 space-y-1.5">
          {flags.map((f) => (
            <li
              key={f}
              className="rounded-full border border-clay-accent/42 bg-[#fffaf4]/94 px-3 py-1 font-mono text-[11px] text-clay-text"
            >
              {f}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 rounded-[14px] border border-clay-emerald/28 bg-clay-emerald/8 px-3 py-2 text-[11px] text-clay-muted">
          No eval flags raised — confidence checks passed surface-level gates.
        </p>
      )}

      {!compact && coverage.length > 0 ? (
        <div className="mt-4 border-t border-clay-primary/15 pt-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-clay-muted">
            Section coverage
          </p>
          <ul className="mt-2 space-y-2">
            {coverage.map((c, idx) => (
              <li
                key={`${c.section_id ?? "sec"}-${idx}`}
                className="flex flex-wrap items-baseline justify-between gap-2 rounded-[14px] border border-white/45 bg-white/45 px-3 py-2 text-[11px]"
              >
                <span className="font-mono font-semibold text-clay-text">
                  {c.section_id ?? "—"}
                </span>
                <span className="text-clay-muted">
                  {c.level ?? "—"} · {c.evidence_count ?? 0} evidence
                </span>
                {c.notes ? (
                  <span className="basis-full text-[10px] text-clay-muted">{c.notes}</span>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </aside>
  );
}
