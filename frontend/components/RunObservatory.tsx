"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { ClayButton } from "@/components/clay";
import { type PipelinePhase } from "@/components/pipeline-phase";
import { EvalGatePanel } from "@/components/observatory/EvalGatePanel";
import {
  PipelineTimeline,
  truncateRunId,
  type PipelineTimelineDensity,
} from "@/components/observatory/PipelineTimeline";
import { SubtaskTopologyPanel } from "@/components/observatory/SubtaskTopologyPanel";
import { TraceConsole } from "@/components/observatory/TraceConsole";
import type { LiveStep, PipelineActivity, RunCorrelation } from "@/components/observatory/types";

export type { LiveStep, PipelineActivity, RunCorrelation, PipelinePhase };

const TEMPLATE_LABELS: Record<string, string> = {
  market_brief: "General market brief",
  investment_memo: "Investment memo (thin)",
};

function humanizeBudgetKey(key: string) {
  return key.replace(/_/g, " ");
}

function cn(...parts: Array<string | false | undefined | null>) {
  return parts.filter(Boolean).join(" ");
}

function BudgetKvDisplay({ budgets }: { budgets: Record<string, unknown> }) {
  const entries = Object.entries(budgets).filter(
    ([, v]) => v !== undefined && v !== null && String(v).length > 0,
  );
  if (entries.length === 0) return null;
  return (
    <dl className="mt-2 flex flex-wrap gap-2">
      {entries.map(([k, v]) => (
        <div
          key={k}
          className="flex items-baseline gap-1.5 rounded-full border border-white/50 bg-[#fdfbf7]/94 px-2.5 py-1 shadow-inner"
        >
          <dt className="text-[10px] font-bold uppercase tracking-wide text-clay-muted">
            {humanizeBudgetKey(k)}
          </dt>
          <dd className="font-mono text-[11px] font-semibold text-clay-text">{String(v)}</dd>
        </div>
      ))}
    </dl>
  );
}

export function RunObservatory({
  query,
  phase,
  liveSteps,
  pipelineActivity,
  correlation,
  fallbackBudgets,
  busy,
  density = "default",
  showTraceConsole = true,
  showEvalGate = true,
  showSubtaskTopology,
}: {
  query: string;
  phase: PipelinePhase;
  liveSteps: LiveStep[];
  pipelineActivity: PipelineActivity | null;
  correlation: RunCorrelation | null;
  fallbackBudgets?: Record<string, unknown> | null;
  busy: boolean;
  density?: PipelineTimelineDensity;
  showTraceConsole?: boolean;
  showEvalGate?: boolean;
  /** DAG panel: default on when timeline is not compact (full observatory). */
  showSubtaskTopology?: boolean;
}) {
  const titleId = useId();
  const compact = density === "compact";
  const showTopology = showSubtaskTopology ?? !compact;

  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(t);
  }, [copied]);

  const correlationBudgets =
    correlation?.budgets && Object.keys(correlation.budgets).length > 0
      ? correlation.budgets
      : fallbackBudgets && Object.keys(fallbackBudgets).length > 0
        ? fallbackBudgets
        : null;

  const templateLabel = correlation
    ? TEMPLATE_LABELS[correlation.templateId] ?? correlation.templateId
    : null;

  const intro = useMemo(
    () =>
      compact
        ? "Compact timeline — open any run page for full trace, eval gate, and topology."
        : "Live pipeline trace with terracotta accents, a scrollable event log, and an eval gate when the run completes.",
    [compact],
  );

  return (
    <section className="flex flex-col gap-4" aria-labelledby={titleId}>
      {correlation?.runId ? (
        <div className="z-10 -mx-1 rounded-[24px] border border-white/50 bg-[#fffcf7]/88 px-4 py-3 shadow-clay-card backdrop-blur-md sm:px-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="min-w-0 flex flex-wrap items-center gap-2">
              <span className="font-heading text-[10px] font-extrabold uppercase tracking-[0.14em] text-clay-muted">
                Run
              </span>
              <code
                className="max-w-[min(100%,12rem)] truncate rounded-lg bg-[#1f1c18] px-2 py-1 font-mono text-[11px] text-[#f2efe7] shadow-inner"
                title={correlation.runId}
              >
                {truncateRunId(correlation.runId)}
              </code>
              <ClayButton
                variant="outline"
                type="button"
                className="min-h-9 shrink-0 px-3 py-1.5 text-xs"
                aria-label={copied ? "Run id copied to clipboard" : "Copy full run id to clipboard"}
                onClick={() => {
                  void (async () => {
                    try {
                      await navigator.clipboard.writeText(correlation.runId);
                      setCopied(true);
                    } catch (e) {
                      console.error("Copy run id failed", e);
                    }
                  })();
                }}
              >
                {copied ? "Copied" : "Copy"}
                <span className="sr-only" aria-live="polite">
                  {copied ? "Copied to clipboard" : ""}
                </span>
              </ClayButton>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-clay-muted">
              <span>
                <span className="font-semibold text-clay-text">Template </span>
                {templateLabel}{" "}
                <span className="font-mono text-clay-text">({correlation.templateId})</span>
              </span>
              <span>
                <span className="font-semibold text-clay-text">Model </span>
                <span className="font-mono text-clay-text">
                  {correlation.modelId ?? pipelineActivity?.model_id ?? "—"}
                </span>
              </span>
            </div>
            {correlationBudgets ? (
              <div className="w-full sm:max-w-full">
                <span className="text-[10px] font-bold uppercase tracking-wide text-clay-muted">
                  Budgets
                </span>
                <BudgetKvDisplay budgets={correlationBudgets} />
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      <div>
        <h2
          id={titleId}
          className={cn(
            "font-heading font-extrabold tracking-tight text-clay-text",
            compact ? "text-base" : "text-lg",
          )}
        >
          Run observatory
        </h2>
        <p
          className={cn(
            "leading-relaxed text-clay-muted",
            compact ? "mt-0.5 text-[11px]" : "mt-1 text-sm",
          )}
        >
          {intro}
        </p>
      </div>

      {showEvalGate ? (
        <EvalGatePanel pipelineActivity={pipelineActivity} phase={phase} compact={compact} />
      ) : null}

      <div
        className={cn(
          "grid gap-8",
          // Side-by-side only when there is room for timeline + ≥380px DAG (narrow cols clip nodes).
          showTopology &&
            "grid-cols-1 2xl:grid-cols-[minmax(0,1fr)_minmax(380px,460px)] 2xl:items-start 2xl:gap-10",
        )}
      >
        <div className="relative z-0 min-w-0 space-y-4 overflow-x-hidden">
          <PipelineTimeline
            query={query}
            phase={phase}
            liveSteps={liveSteps}
            pipelineActivity={pipelineActivity}
            density={density}
            titleId={titleId}
          />

          {showTraceConsole ? (
            <TraceConsole
              liveSteps={liveSteps}
              busy={busy}
              maxHeightClass={compact ? "max-h-36" : "max-h-64"}
            />
          ) : null}
        </div>

        {showTopology ? (
          <div className="relative z-[1] min-w-0 2xl:min-w-[380px]">
            <SubtaskTopologyPanel
              liveSteps={liveSteps}
              pipelineActivity={pipelineActivity}
              phase={phase}
              compact={compact}
            />
          </div>
        ) : null}
      </div>

      {!correlation?.runId && !busy && phase === "idle" && liveSteps.length === 0 ? (
        <p className="rounded-[20px] border border-dashed border-clay-primary/28 bg-[#fffaf5]/88 px-4 py-3 text-sm text-clay-muted">
          Run a query from the home console — streaming events animate each stage; sync runs jump here when
          complete. Reloading replays from saved artifacts when the live stream has already finished.
        </p>
      ) : null}
    </section>
  );
}
