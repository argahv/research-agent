"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { MarkdownView } from "@/components/MarkdownView";
import { ReportCanvas } from "@/components/reports/ReportCanvas";
import { SourceInspector } from "@/components/reports/SourceInspector";
import { RunObservatory } from "@/components/RunObservatory";
import type { PipelineActivity, RunCorrelation } from "@/components/observatory/types";
import type { PipelinePhase } from "@/components/pipeline-phase";
import { useResearchRun } from "@/contexts/ResearchRunContext";
import { getApiUrl } from "@/lib/api";
import type { ApiResearchReport, ResearchDetailResponse } from "@/types/research-api";

function ShareIcon() {
  return (
    <svg aria-hidden="true" width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" />
      <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" /><line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg aria-hidden="true" width="13" height="13" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}

function ArchiveIcon() {
  return (
    <svg aria-hidden="true" width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <polyline points="21 8 21 21 3 21 3 8" /><rect x="1" y="3" width="22" height="5" /><line x1="10" y1="12" x2="14" y2="12" />
    </svg>
  );
}

function CheckShieldIcon() {
  return (
    <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <polyline points="9 12 11 14 15 10" />
    </svg>
  );
}

const STEPS = [
  { n: 1, label: "Draft" },
  { n: 2, label: "Review" },
  { n: 3, label: "Report" },
];

function phaseToStepperActive(phase: PipelinePhase, hasArtifact: boolean): number {
  if (hasArtifact && phase === "report") return 3;
  if (phase === "report" && !hasArtifact) return 2;
  if (phase === "eval") return 2;
  if (phase === "idle") return 1;
  return 2;
}

function VerticalStepper({ active }: { active: number }) {
  return (
    <div className="flex flex-col items-center gap-0 pt-2" aria-label="Report stages">
      {STEPS.map((step, i) => {
        const done = step.n < active;
        const current = step.n === active;
        return (
          <div key={step.n} className="flex flex-col items-center">
            <div
              className={[
                "flex h-11 w-11 min-h-11 min-w-11 items-center justify-center rounded-full text-sm font-bold transition-all",
                current
                  ? "bg-clay-text text-white shadow-[0_4px_12px_-2px_rgb(38_37_30/_0.4)]"
                  : done
                    ? "border-2 border-clay-primary/50 bg-clay-primary/10 text-clay-primary"
                    : "border-2 border-[#d8d5cc] bg-white/80 text-clay-muted",
              ].join(" ")}
              aria-current={current ? "step" : undefined}
            >
              {step.n}
            </div>
            {i < STEPS.length - 1 && (
              <div className={["my-1.5 h-10 w-[2px] rounded-full", done ? "bg-clay-primary/40" : "bg-[#dddad2]"].join(" ")} />
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function ReportRunPage() {
  const params = useParams();
  const runId = typeof params.runId === "string" ? params.runId : "";
  const {
    query: ctxQuery,
    busy,
    liveSteps,
    pipelineActivity: ctxPipelineActivity,
    runCorrelation,
    pipelinePhase,
    markdown: ctxMarkdown,
    streamReport: ctxStreamReport,
    metrics,
    error: ctxError,
  } = useResearchRun();

  const [data, setData] = useState<ResearchDetailResponse | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [copiedMd, setCopiedMd] = useState(false);

  const contextActiveForUrl = runCorrelation?.runId === runId;
  const skipRemoteLoad =
    contextActiveForUrl && (busy || ctxStreamReport !== null || (pipelinePhase === "report" && !busy));

  const load = useCallback(async () => {
    if (!runId) return;
    if (skipRemoteLoad) {
      setErr(null);
      return;
    }
    setErr(null);
    try {
      const res = await fetch(`${getApiUrl()}/v1/research/${encodeURIComponent(runId)}`);
      if (!res.ok) {
        if (res.status === 404 && busy) {
          setData(null);
          return;
        }
        setErr(`Run not found (HTTP ${res.status})`);
        setData(null);
        return;
      }
      const json = (await res.json()) as ResearchDetailResponse;
      setData(json);
    } catch (e) {
      setErr(String(e));
      setData(null);
    }
  }, [runId, skipRemoteLoad, busy]);

  useEffect(() => {
    void load();
  }, [load]);

  const artifactReport: ApiResearchReport | null = useMemo(() => {
    if (contextActiveForUrl && ctxStreamReport && ctxStreamReport.run_id === runId) {
      return ctxStreamReport;
    }
    if (data?.report && data.report.run_id === runId) {
      return data.report;
    }
    return null;
  }, [contextActiveForUrl, ctxStreamReport, runId, data?.report]);

  const markdown = useMemo(() => {
    if (typeof data?.markdown === "string" && data.markdown) return data.markdown;
    if (contextActiveForUrl && typeof ctxMarkdown === "string" && ctxMarkdown) return ctxMarkdown;
    return artifactReport?.export_markdown ?? "";
  }, [data?.markdown, contextActiveForUrl, ctxMarkdown, artifactReport?.export_markdown]);

  const obsQuery = contextActiveForUrl ? ctxQuery : (artifactReport?.query ?? data?.report?.query ?? "");
  const obsPhase: PipelinePhase = contextActiveForUrl ? pipelinePhase : "report";
  const obsSteps = contextActiveForUrl ? liveSteps : [];
  const obsActivity: PipelineActivity | null = contextActiveForUrl
    ? ctxPipelineActivity
    : ((artifactReport?.pipeline_activity as PipelineActivity | null | undefined) ?? null);
  const obsCorrelation: RunCorrelation | null = contextActiveForUrl
    ? runCorrelation
    : artifactReport
      ? {
          runId: artifactReport.run_id,
          templateId: artifactReport.template_id,
          modelId: typeof artifactReport.model_id === "string" ? artifactReport.model_id : undefined,
          budgets:
            obsActivity?.budgets && typeof obsActivity.budgets === "object" && !Array.isArray(obsActivity.budgets)
              ? obsActivity.budgets
              : undefined,
        }
      : null;

  const fallbackBudgets =
    obsActivity?.budgets && typeof obsActivity.budgets === "object" && !Array.isArray(obsActivity.budgets)
      ? obsActivity.budgets
      : null;

  const stepperActive = phaseToStepperActive(obsPhase, Boolean(artifactReport));

  /** On small screens, show live observatory above the long report body while a run is active. */
  const observatoryFirstOnMobile =
    contextActiveForUrl &&
    (busy ||
      (pipelinePhase !== "report" && pipelinePhase !== "idle") ||
      (pipelinePhase === "report" && !artifactReport));

  const sources = artifactReport?.sources ?? [];
  const evidences = artifactReport?.evidences ?? [];
  const shortId = (artifactReport?.run_id ?? runId).slice(0, 12).toUpperCase();

  function showToast(msg: string) {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2200);
  }

  function handleShare() {
    if (typeof navigator !== "undefined" && navigator.share) {
      void navigator.share({ title: artifactReport?.query ?? "Research Report", url: window.location.href }).catch((e) => {
        console.error("Share failed", e);
        showToast("Could not share");
      });
    } else {
      void navigator.clipboard
        .writeText(window.location.href)
        .then(() => showToast("Link copied!"))
        .catch((e) => {
          console.error("Copy link failed", e);
          showToast("Could not copy link");
        });
    }
  }

  function handleDownloadJson() {
    const payload = data ?? (artifactReport ? { run_id: runId, report: artifactReport, markdown } : null);
    if (!payload) return;
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `report-${runId}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function handleCopyMd() {
    const md = markdown;
    try {
      await navigator.clipboard.writeText(md);
      setCopiedMd(true);
      setTimeout(() => setCopiedMd(false), 2000);
    } catch (e) {
      console.error("Copy markdown failed", e);
      showToast("Could not copy markdown");
    }
  }

  if (!runId) return <div className="p-8 text-sm text-clay-muted">Loading…</div>;
  if (err && !busy)
    return (
      <div className="mx-auto max-w-2xl space-y-4 p-8">
        <p className="rounded-2xl border border-clay-pink/40 bg-[#fff5f7]/95 px-4 py-3 text-sm text-clay-pink">{err}</p>
        <Link href="/history" className="text-sm font-semibold text-clay-primary underline">
          ← Back to history
        </Link>
      </div>
    );

  const awaitingColdArtifact = !contextActiveForUrl && !artifactReport && !data && !err;

  const displayQuery = artifactReport?.query ?? obsQuery ?? (awaitingColdArtifact ? "Loading…" : "(run)");
  const templateLabel = artifactReport?.template_id ?? obsCorrelation?.templateId;

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col">
      {ctxError ? (
        <p
          className="mx-auto mt-4 w-full max-w-3xl rounded-[24px] border-2 border-clay-pink/40 bg-[#fef7f9]/93 px-4 py-3 text-sm font-medium text-clay-pink"
          role="alert"
        >
          {ctxError}
        </p>
      ) : null}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-0 xl:flex-row">
        {/* Report + sources */}
        <div
          className={[
            "flex min-h-0 min-w-0 flex-1 flex-col lg:flex-row",
            observatoryFirstOnMobile ? "order-2 xl:order-none" : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <aside className="hidden w-16 shrink-0 items-start justify-center border-r border-[#e8e5dc] bg-[#faf9f5] pt-8 md:flex">
            <VerticalStepper active={stepperActive} />
          </aside>

          <div className="min-w-0 flex-1 overflow-y-auto overscroll-y-auto px-5 py-8 pb-44 sm:px-8 [scrollbar-gutter:stable]">
            <div className="mx-auto max-w-2xl">
              <nav className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm" aria-label="Report navigation">
                <Link href="/" className="font-semibold text-clay-primary underline underline-offset-4 hover:opacity-85">
                  Back to research
                </Link>
                <Link href="/history" className="font-medium text-clay-muted underline-offset-4 hover:text-clay-text hover:underline">
                  History
                </Link>
              </nav>
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-clay-primary/35 bg-clay-primary/8 px-2.5 py-0.5 text-[11px] font-bold text-clay-primary">
                  <CheckShieldIcon />
                  {artifactReport ? "Verified Report" : "In progress"}
                </span>
                <span className="font-mono text-[11px] text-clay-muted">Report ID: {shortId}</span>
              </div>

              <h1 className="font-heading text-2xl font-extrabold leading-snug tracking-tight text-clay-text sm:text-3xl">
                {displayQuery}
              </h1>

              {templateLabel ? (
                <p className="mt-2 text-sm leading-relaxed text-clay-muted">
                  Template: <span className="font-medium text-clay-text">{templateLabel}</span>
                  {artifactReport?.model_id ? (
                    <>
                      {" "}
                      · Model: <span className="font-medium text-clay-text">{artifactReport.model_id}</span>
                    </>
                  ) : null}
                </p>
              ) : null}

              {!artifactReport && busy ? (
                <p className="mt-6 rounded-[20px] border border-dashed border-clay-primary/28 bg-[#fffaf5]/88 px-4 py-3 text-sm text-clay-muted">
                  Pipeline running — structured sections and sources appear when synthesis completes. Live trace and
                  timeline are on the right.
                </p>
              ) : null}

              {markdown.trim() ? (
                <details className="mt-6 overflow-hidden rounded-[20px] border border-[#ebe6dc] bg-white/80 shadow-sm">
                  <summary className="cursor-pointer px-5 py-3 text-xs font-bold uppercase tracking-wide text-clay-muted [&::-webkit-details-marker]:hidden">
                    Exported markdown
                  </summary>
                  <div className="border-t border-[#ebe6dc] px-5 pb-5 pt-4">
                    <MarkdownView markdown={markdown} />
                  </div>
                </details>
              ) : null}

              {artifactReport ? (
                <div className="mt-6">
                  <ReportCanvas report={artifactReport} />
                </div>
              ) : null}

              {metrics && contextActiveForUrl ? (
                <details className="mt-8 overflow-hidden rounded-[24px] border border-white/50 bg-[#fefdfb]/93 shadow-clay-card backdrop-blur-md">
                  <summary className="cursor-pointer list-none px-4 py-3 font-heading text-xs font-bold uppercase tracking-wide text-clay-muted [&::-webkit-details-marker]:hidden">
                    Technical detail · raw metrics
                  </summary>
                  <div className="border-t border-white/50 px-3 pb-3 pt-2">
                    <pre className="overflow-x-auto whitespace-pre-wrap rounded-[20px] border border-[#ebe6dc] bg-clay-recessed/82 p-3 font-mono text-xs text-clay-muted shadow-inner">
                      {JSON.stringify(metrics, null, 2)}
                    </pre>
                  </div>
                </details>
              ) : null}
            </div>
          </div>

          <aside className="w-full shrink-0 border-t border-[#e8e5dc] bg-[#faf9f5] lg:w-72 lg:border-l lg:border-t-0 xl:border-l">
            <div
              className="sticky top-14 overflow-y-auto overscroll-y-auto p-4 pb-44 [scrollbar-gutter:stable]"
              style={{ maxHeight: "calc(100dvh - 3.5rem - 9.5rem)" }}
            >
              <SourceInspector sources={sources} evidences={evidences} />
            </div>
          </aside>
        </div>

        {/* Observatory */}
        <aside
          className={[
            "w-full shrink-0 border-t border-[#e8e5dc] bg-[#fffcf9]/95 xl:w-[min(480px,min(94vw,100%))] xl:border-l xl:border-t-0 2xl:w-[min(520px,42vw)]",
            observatoryFirstOnMobile ? "order-1 xl:order-none" : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <div
            className="sticky top-14 overflow-y-auto overscroll-y-auto p-5 pb-44 sm:p-6 [scrollbar-gutter:stable]"
            style={{ maxHeight: "calc(100dvh - 3.5rem - 9.5rem)" }}
          >
            <RunObservatory
              query={obsQuery}
              phase={obsPhase}
              liveSteps={obsSteps}
              pipelineActivity={obsActivity}
              correlation={obsCorrelation}
              fallbackBudgets={fallbackBudgets}
              busy={contextActiveForUrl ? busy : false}
              density="default"
              showTraceConsole
              showEvalGate
            />
          </div>
        </aside>
      </div>

      <div className="sticky bottom-0 z-30 border-t border-[#e5e2d8] bg-[#fffcf9]/97 px-5 py-3 backdrop-blur-xl sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleShare}
              aria-label="Share report link"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[#dddad0] bg-white/90 px-4 py-2 text-sm font-medium text-clay-text shadow-sm transition-colors hover:bg-white"
            >
              <ShareIcon />
              Share
            </button>
            <button
              type="button"
              disabled
              aria-disabled="true"
              aria-label="PDF export unavailable, coming soon"
              title="PDF export — coming soon"
              className="inline-flex min-h-11 cursor-not-allowed items-center gap-1.5 rounded-lg border border-[#dddad0] bg-white/90 px-4 py-2 text-sm font-medium text-clay-muted opacity-50 shadow-sm"
            >
              <DownloadIcon />
              PDF
            </button>
            <button
              type="button"
              onClick={handleDownloadJson}
              disabled={!artifactReport && !data}
              aria-label="Download report as JSON"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[#dddad0] bg-white/90 px-4 py-2 text-sm font-medium text-clay-text shadow-sm transition-colors enabled:hover:bg-white disabled:cursor-not-allowed disabled:opacity-45"
            >
              JSON
            </button>
            <button
              type="button"
              onClick={() => void handleCopyMd()}
              disabled={!markdown.trim()}
              aria-label={copiedMd ? "Markdown copied to clipboard" : "Copy report markdown to clipboard"}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[#dddad0] bg-white/90 px-4 py-2 text-sm font-medium text-clay-text shadow-sm transition-colors enabled:hover:bg-white disabled:cursor-not-allowed disabled:opacity-45"
            >
              {copiedMd ? "Copied!" : "MD"}
            </button>
          </div>
          <button
            type="button"
            onClick={() => showToast("Finalize & Archive — not wired yet")}
            aria-label="Finalize and archive report — not available yet"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-clay-text px-4 py-2 text-sm font-semibold text-white shadow-[0_3px_0_rgb(0_0_0/_0.25)] transition-all hover:opacity-90 active:scale-95 active:shadow-none"
          >
            <ArchiveIcon />
            Finalize &amp; Archive
          </button>
        </div>
      </div>

      {toastMsg ? (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-clay-text px-5 py-2 text-sm font-medium text-white shadow-lg"
        >
          {toastMsg}
        </div>
      ) : null}
    </div>
  );
}
