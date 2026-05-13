"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { ClayCard } from "@/components/clay";
import {
  type PipelinePhase,
  phaseToStageIndex,
} from "@/components/pipeline-phase";
import type { LiveStep, PipelineActivity } from "./types";

type RibbonState = "pending" | "active" | "done" | "error";

type StageDef = {
  id: string;
  label: string;
  subtitle: string;
  sseEvent: string | null;
  pipelineActivityKey?: "planner" | "retrieval" | "synthesis";
};

const STAGES: StageDef[] = [
  {
    id: "run_started",
    label: "Run kickoff",
    subtitle: "User query accepted; run correlation established.",
    sseEvent: "run_started",
  },
  {
    id: "planner_complete",
    label: "Planner",
    subtitle: "Decomposes task → subtasks + tool calls.",
    sseEvent: "planner_complete",
    pipelineActivityKey: "planner",
  },
  {
    id: "retrieve_complete",
    label: "Retrieve",
    subtitle: "Web fetch, extract, and lane merge.",
    sseEvent: "retrieve_complete",
    pipelineActivityKey: "retrieval",
  },
  {
    id: "synthesize_complete",
    label: "Synthesize",
    subtitle: "Compare sources, cite claims, compress.",
    sseEvent: "synthesize_complete",
    pipelineActivityKey: "synthesis",
  },
  {
    id: "eval",
    label: "Eval gate",
    subtitle: "Hallucination check, confidence score.",
    sseEvent: null,
  },
  {
    id: "complete",
    label: "Structured report",
    subtitle: "Findings, citations, human-in-loop review.",
    sseEvent: null,
  },
];

export function truncateRunId(id: string, head = 8, tail = 4) {
  if (id.length <= head + tail + 1) return id;
  return `${id.slice(0, head)}…${id.slice(-tail)}`;
}

function cn(...parts: Array<string | false | undefined | null>) {
  return parts.filter(Boolean).join(" ");
}

function JsonBlock({ value, compact }: { value: unknown; compact: boolean }) {
  return (
    <pre
      className={cn(
        "mt-2 overflow-auto rounded-[20px] border border-[#35332c]/50 bg-[#1a1814]/92 p-3 font-mono text-[11px] leading-relaxed text-clay-recessed",
        compact ? "max-h-32" : "max-h-64",
        "shadow-inner",
      )}
    >
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

const TECH_SUMMARY_FOCUS =
  "cursor-pointer list-none px-3 py-2 text-[11px] font-bold uppercase tracking-wide text-clay-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-clay-primary/45 rounded-t-[16px] [&::-webkit-details-marker]:hidden";

function lastMessageForEvent(steps: LiveStep[], event: string): string | undefined {
  for (let i = steps.length - 1; i >= 0; i--) {
    if (steps[i].event === event && steps[i].message) return steps[i].message;
  }
  return undefined;
}

function lastSummaryForEvent(
  steps: LiveStep[],
  event: string,
): Record<string, unknown> | undefined {
  for (let i = steps.length - 1; i >= 0; i--) {
    if (
      steps[i].event === event &&
      steps[i].summary &&
      Object.keys(steps[i].summary!).length > 0
    ) {
      return steps[i].summary;
    }
  }
  return undefined;
}

function lastDetailForEvent(steps: LiveStep[], event: string): unknown | undefined {
  for (let i = steps.length - 1; i >= 0; i--) {
    if (steps[i].event === event && steps[i].detail !== undefined) {
      return steps[i].detail;
    }
  }
  return undefined;
}

function ribbonForStage(
  stageIndex: number,
  phase: PipelinePhase,
  syncSnapshotLayout: boolean,
): RibbonState {
  if (syncSnapshotLayout) return "done";
  const cur = phaseToStageIndex(phase);
  if (phase === "idle") return "pending";
  if (stageIndex < cur) return "done";
  if (stageIndex === cur) return "active";
  return "pending";
}

function ribbonClasses(state: RibbonState) {
  switch (state) {
    case "pending":
      return "border-white/40 bg-[#f3f2ec]/85 text-clay-muted";
    case "active":
      return "border-clay-primary/50 bg-clay-primary/14 text-clay-primary shadow-[inset_0_1px_0_rgb(255_255_255_/0.55)]";
    case "done":
      return "border-clay-emerald/42 bg-clay-emerald/10 text-clay-text";
    case "error":
      return "border-clay-pink/50 bg-clay-pink/10 text-clay-pink";
    default: {
      const _: never = state;
      return _;
    }
  }
}

function ribbonLabel(state: RibbonState) {
  switch (state) {
    case "pending":
      return "Pending";
    case "active":
      return "Active";
    case "done":
      return "Done";
    case "error":
      return "Error";
    default: {
      const _: never = state;
      return _;
    }
  }
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduced(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);
  return reduced;
}

export type PipelineTimelineDensity = "default" | "compact";

export function PipelineTimeline({
  query,
  phase,
  liveSteps,
  pipelineActivity,
  density,
  titleId: titleIdProp,
}: {
  query: string;
  phase: PipelinePhase;
  liveSteps: LiveStep[];
  pipelineActivity: PipelineActivity | null;
  density: PipelineTimelineDensity;
  titleId?: string;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const fallbackId = useId();
  const titleId = titleIdProp ?? fallbackId;

  const isSyncSnapshot =
    phase === "report" && liveSteps.length === 0 && pipelineActivity !== null;

  const phaseIdx = phaseToStageIndex(phase);
  const flowProgress =
    phase === "idle" ? 0 : Math.min(100, ((phaseIdx + 1) / STAGES.length) * 100);

  const statusAnnouncement = useMemo(() => {
    const labels = [
      "Pipeline idle.",
      "User query received; starting run.",
      "Planner stage.",
      "Retrieval stage.",
      "Synthesis stage.",
      "Evaluation gate (UI beat).",
      "Report ready.",
    ];
    if (phase === "idle") return labels[0];
    return labels[phaseIdx + 1] ?? labels[0];
  }, [phase, phaseIdx]);

  const queryPreview =
    query.trim().length > 0 ? query.trim() : "— No query yet —";

  const compact = density === "compact";

  const liveRegionId = `${titleId}-live`;

  return (
    <div className="relative pl-1">
      <div id={liveRegionId} className="sr-only" aria-live="polite" aria-atomic>
        {statusAnnouncement}
      </div>

      <div
        className="absolute bottom-2 left-[15px] top-8 w-[3px] overflow-hidden rounded-full bg-clay-recessed sm:left-[17px]"
        aria-hidden
      >
        <div
          className={cn(
            "w-full bg-gradient-to-b from-clay-primary/45 via-clay-accent/38 to-clay-emerald/40 transition-[height] duration-500 ease-out",
            reducedMotion && "transition-none",
          )}
          style={{ height: `${flowProgress}%` }}
        />
        {!reducedMotion ? (
          <div
            className="observatory-flow-pulse pointer-events-none absolute left-0 right-0 top-0 h-8 bg-gradient-to-b from-transparent via-white/35 to-transparent opacity-70"
            aria-hidden
          />
        ) : null}
      </div>

      <ol className="relative flex flex-col gap-0">
        {STAGES.map((def, index) => {
          const ribbon = ribbonForStage(index, phase, isSyncSnapshot);
          const isActive = ribbon === "active";
          const isReport = def.id === "complete";

          const headerMessage =
            def.id === "run_started"
              ? lastMessageForEvent(liveSteps, "run_started")
              : def.sseEvent
                ? lastMessageForEvent(liveSteps, def.sseEvent)
                : undefined;

          const displayMessage =
            def.id === "eval"
              ? undefined
              : headerMessage ??
                (def.id === "complete" && phase === "report"
                  ? "Run finished; report materialized in the main panel."
                  : undefined);

          const summaryJson =
            def.sseEvent && def.id !== "run_started"
              ? lastSummaryForEvent(liveSteps, def.sseEvent)
              : def.id === "run_started"
                ? lastSummaryForEvent(liveSteps, "run_started")
                : undefined;

          const streamDetail =
            def.sseEvent && def.sseEvent !== "run_started"
              ? lastDetailForEvent(liveSteps, def.sseEvent)
              : undefined;

          const activityBody =
            def.pipelineActivityKey && pipelineActivity
              ? pipelineActivity[def.pipelineActivityKey]
              : undefined;

          const detailsOpen = isSyncSnapshot ? isReport : isActive;

          const reportEmphasis = isSyncSnapshot && isReport;

          const cardBodyId = `${titleId}-stage-${def.id}-body`;

          return (
            <li key={def.id} className={cn("relative last:pb-0", compact ? "pb-3" : "pb-6")}>
              <span
                className={cn(
                  "absolute left-0 top-5 z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 bg-[#fdfcf8]/95 font-mono text-[10px] font-bold shadow-[0_8px_20px_-8px_rgb(38_37_30_/_0.18)] transition-transform duration-300 sm:top-6",
                  ribbon === "done" && "border-clay-emerald/55 text-clay-emerald",
                  ribbon === "active" &&
                    !reducedMotion &&
                    "border-clay-primary/75 text-clay-primary scale-105 ring-[3px] ring-clay-primary/18",
                  ribbon === "active" &&
                    reducedMotion &&
                    "border-clay-primary/75 text-clay-primary",
                  ribbon === "pending" && "border-[#dfd9cc]/95 text-clay-muted",
                )}
                aria-hidden
              >
                {index + 1}
              </span>

              <ClayCard
                className={cn(
                  "ml-10 border-white/45 bg-[#fffcf7]/92 py-0 transition-[box-shadow,transform] duration-300 hover:translate-y-0 hover:shadow-clay-card",
                  compact ? "rounded-[22px]" : "",
                  isActive &&
                    !reducedMotion &&
                    "shadow-[0_0_0_2px_rgb(168_51_0_/_0.22),0_16px_48px_-14px_rgb(168_51_0_/_0.12)]",
                  isActive && reducedMotion && "ring-2 ring-clay-primary/30",
                  isReport && phase === "report" && "border-clay-emerald/32",
                  reportEmphasis &&
                    "ring-2 ring-clay-emerald/35 shadow-[0_12px_40px_-12px_rgb(16_185_129_/0.15)]",
                )}
              >
                <div
                  className={cn(
                    "border-b border-white/40",
                    compact ? "px-3 py-2 sm:px-4 sm:py-3" : "px-4 py-3 sm:px-5 sm:py-4",
                  )}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3
                          className={cn(
                            "font-heading font-extrabold text-clay-text",
                            compact ? "text-xs" : "text-sm",
                          )}
                        >
                          {def.label}
                        </h3>
                        <span
                          className={cn(
                            "rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide",
                            ribbonClasses(ribbon),
                          )}
                        >
                          {ribbonLabel(ribbon)}
                        </span>
                      </div>
                      <p
                        className={cn(
                          "font-medium text-clay-text",
                          compact ? "mt-0.5 text-[11px] leading-snug" : "mt-1 text-xs",
                        )}
                      >
                        {def.id === "eval" ? (
                          compact ? (
                            <span className="text-clay-muted">{def.subtitle}</span>
                          ) : (
                            <>
                              {def.subtitle}{" "}
                              <span className="text-clay-muted">
                                (Pacing is synthesis-derived for readability—not a separate runner
                                unless <span className="font-mono text-xs">eval_complete</span>{" "}
                                streams.)
                              </span>
                            </>
                          )
                        ) : displayMessage ? (
                          displayMessage
                        ) : (
                          <span className="text-clay-muted">{def.subtitle}</span>
                        )}
                      </p>
                      {def.id === "run_started" ? (
                        <p
                          className={cn(
                            "line-clamp-3 rounded-[16px] border border-white/50 bg-[#f7f7f4]/90 px-3 py-2 leading-relaxed text-clay-muted shadow-inner",
                            compact ? "mt-1.5 text-[10px]" : "mt-2 text-xs",
                          )}
                        >
                          <span className="font-semibold text-clay-text">Query · </span>
                          {queryPreview}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </div>

                <details className="group" open={detailsOpen}>
                  <summary
                    className={cn(
                      "cursor-pointer list-none font-heading font-bold uppercase tracking-wide text-clay-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-clay-primary/40 sm:px-5 [&::-webkit-details-marker]:hidden",
                      compact
                        ? "px-3 py-2 text-[10px]"
                        : "px-4 py-3 text-xs sm:px-5",
                    )}
                    id={cardBodyId}
                  >
                    Stage detail — {def.label}
                  </summary>
                  <div
                    className={cn(
                      "space-y-3 border-t border-white/40",
                      compact ? "px-3 pb-3 pt-2" : "px-4 pb-4 pt-3 sm:px-5",
                    )}
                  >
                    {summaryJson && Object.keys(summaryJson).length > 0 ? (
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wide text-clay-muted">
                          Summary
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {Object.entries(summaryJson).map(([k, v]) => (
                            <span
                              key={k}
                              className="max-w-full truncate rounded-full border border-white/50 bg-[#fdfcf9]/98 px-2.5 py-1 font-mono text-[10px] text-clay-text shadow-inner"
                              title={`${k}: ${String(v)}`}
                            >
                              <span className="text-clay-muted">{k}</span>{" "}
                              <span className="font-semibold">{String(v)}</span>
                            </span>
                          ))}
                        </div>
                      </div>
                    ) : null}

                    {def.pipelineActivityKey &&
                    activityBody !== undefined &&
                    activityBody !== null ? (
                      <details className="overflow-hidden rounded-[18px] border border-[#eae6dc]/98 bg-[#fdfbf7]/92 shadow-inner open:[&_summary]:rounded-b-none">
                        <summary className={TECH_SUMMARY_FOCUS}>
                          Technical · snapshot ({def.pipelineActivityKey})
                        </summary>
                        <div className="border-t border-white/38 px-3 pb-3 pt-2">
                          <JsonBlock value={activityBody} compact={compact} />
                        </div>
                      </details>
                    ) : null}

                    {streamDetail !== undefined ? (
                      <details className="overflow-hidden rounded-[18px] border border-[#eae6dc]/98 bg-[#fdfbf7]/92 shadow-inner">
                        <summary className={TECH_SUMMARY_FOCUS}>Technical · stream payload</summary>
                        <div className="border-t border-white/38 px-3 pb-3 pt-2">
                          <JsonBlock value={streamDetail} compact={compact} />
                        </div>
                      </details>
                    ) : null}

                    {def.id === "eval" && !compact ? (
                      <p className="rounded-[16px] border border-clay-accent/35 bg-clay-accent/12 px-3 py-2 text-[11px] leading-snug text-clay-muted">
                        No separate SSE event names <span className="font-mono">eval_*</span> in the
                        current stream contract—this block reflects the timed UI phase between
                        synthesis and <span className="font-mono">complete</span>.
                      </p>
                    ) : null}
                  </div>
                </details>
              </ClayCard>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
