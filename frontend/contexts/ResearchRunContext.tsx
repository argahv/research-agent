"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { LiveStep, PipelineActivity, RunCorrelation } from "@/components/observatory/types";
import type { PipelinePhase } from "@/components/pipeline-phase";
import { getApiUrl } from "@/lib/api";
import type { ApiResearchReport } from "@/types/research-api";

export type StreamResearchOptions = {
  /** Fires on first `run_started` SSE (includes `run_id`); safe to `router.push` here while the stream continues. */
  onRunIdKnown?: (runId: string) => void;
};

export type SyncResearchOptions = {
  onRunComplete?: (runId: string) => void;
};

/** Merge top-level SSE fields into `summary` so live steps capture map/reduce progress. */
function liveStepSummaryFromEvent(ev: Record<string, unknown>): Record<string, unknown> | undefined {
  const base =
    typeof ev.summary === "object" && ev.summary !== null && !Array.isArray(ev.summary)
      ? { ...(ev.summary as Record<string, unknown>) }
      : {};
  const promote = ["planned_branches", "completed_branches", "phase"] as const;
  for (const key of promote) {
    const v = ev[key];
    if (v !== undefined && v !== null) {
      base[key] = v as unknown;
    }
  }
  return Object.keys(base).length > 0 ? base : undefined;
}

type ResearchRunContextValue = {
  query: string;
  setQuery: (q: string) => void;
  templateId: string;
  setTemplateId: (t: string) => void;
  markdown: string | null;
  /** Structured report from the last completed sync/stream (for ReportCanvas without an extra GET). */
  streamReport: ApiResearchReport | null;
  metrics: Record<string, unknown> | null;
  busy: boolean;
  liveSteps: LiveStep[];
  pipelineActivity: PipelineActivity | null;
  runCorrelation: RunCorrelation | null;
  error: string | null;
  pipelinePhase: PipelinePhase;
  onStream: (opts?: StreamResearchOptions) => Promise<void>;
  onSync: (opts?: SyncResearchOptions) => Promise<void>;
};

const ResearchRunContext = createContext<ResearchRunContextValue | null>(null);

export function ResearchRunProvider({ children }: { children: ReactNode }) {
  const API = getApiUrl();
  const [query, setQuery] = useState("Nepal fintech market overview");
  const [templateId, setTemplateId] = useState("market_brief");
  const [markdown, setMarkdown] = useState<string | null>(null);
  const [streamReport, setStreamReport] = useState<ApiResearchReport | null>(null);
  const [metrics, setMetrics] = useState<Record<string, unknown> | null>(null);
  const [busy, setBusy] = useState(false);
  const [liveSteps, setLiveSteps] = useState<LiveStep[]>([]);
  const [pipelineActivity, setPipelineActivity] = useState<PipelineActivity | null>(null);
  const [runCorrelation, setRunCorrelation] = useState<RunCorrelation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pipelinePhase, setPipelinePhase] = useState<PipelinePhase>("idle");
  const evalDeferRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearEvalDefer = useCallback(() => {
    if (evalDeferRef.current !== null) {
      clearTimeout(evalDeferRef.current);
      evalDeferRef.current = null;
    }
  }, []);

  useEffect(() => () => clearEvalDefer(), [clearEvalDefer]);

  const applyStreamEventPhase = useCallback(
    (name: string) => {
      if (name === "run_started") setPipelinePhase("query");
      else if (name === "planner_complete") setPipelinePhase("planner");
      else if (name === "retrieve_complete") setPipelinePhase("retrieve");
      else if (name === "synthesize_complete") {
        clearEvalDefer();
        setPipelinePhase("synthesize");
        evalDeferRef.current = setTimeout(() => {
          setPipelinePhase("eval");
          evalDeferRef.current = null;
        }, 650);
      } else if (name === "complete") {
        clearEvalDefer();
        setPipelinePhase("report");
      }
    },
    [clearEvalDefer],
  );

  const onStream = useCallback(async (opts?: StreamResearchOptions) => {
    setBusy(true);
    setLiveSteps([]);
    setPipelineActivity(null);
    setRunCorrelation(null);
    setMarkdown(null);
    setStreamReport(null);
    setMetrics(null);
    setError(null);
    clearEvalDefer();
    setPipelinePhase("idle");
    try {
      const res = await fetch(`${API}/v1/research/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, template_id: templateId }),
      });
      if (!res.ok || !res.body) {
        setError(`Stream failed: HTTP ${res.status}`);
        clearEvalDefer();
        setPipelinePhase("idle");
        setBusy(false);
        return;
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const parts = buf.split("\n\n");
        buf = parts.pop() ?? "";
        for (const p of parts) {
          const line = p.trim();
          if (!line.startsWith("data:")) continue;
          const raw = line.slice(5).trim();
          try {
            const ev = JSON.parse(raw) as Record<string, unknown>;
            const name = String(ev.event ?? "event");
            applyStreamEventPhase(name);
            if (name === "run_started" && typeof ev.run_id === "string") {
              setRunCorrelation({
                runId: ev.run_id,
                templateId: typeof ev.template_id === "string" ? ev.template_id : templateId,
                modelId: typeof ev.model_id === "string" ? ev.model_id : undefined,
                budgets:
                  ev.budgets &&
                  typeof ev.budgets === "object" &&
                  ev.budgets !== null &&
                  !Array.isArray(ev.budgets)
                    ? (ev.budgets as Record<string, unknown>)
                    : undefined,
              });
              opts?.onRunIdKnown?.(ev.run_id);
            }
            if (name !== "complete") {
              setLiveSteps((prev) => [
                ...prev,
                {
                  event: name,
                  message: typeof ev.message === "string" ? ev.message : undefined,
                  stage: typeof ev.stage === "string" ? ev.stage : undefined,
                  summary: liveStepSummaryFromEvent(ev),
                  detail: ev.detail,
                },
              ]);
            }
            if (name === "complete") {
              const rep = ev.report;
              if (rep && typeof rep === "object" && rep !== null && !Array.isArray(rep)) {
                setStreamReport(rep as ApiResearchReport);
                const md =
                  typeof (rep as { export_markdown?: string }).export_markdown === "string"
                    ? (rep as { export_markdown: string }).export_markdown
                    : undefined;
                if (md) setMarkdown(md);
              }
              if (ev.metrics && typeof ev.metrics === "object")
                setMetrics(ev.metrics as Record<string, unknown>);
              if (ev.pipeline_activity && typeof ev.pipeline_activity === "object") {
                setPipelineActivity(ev.pipeline_activity as PipelineActivity);
              }
            }
          } catch {
            setError(`Bad SSE payload: ${raw.slice(0, 120)}`);
            clearEvalDefer();
            setPipelinePhase("idle");
          }
        }
      }
    } catch (e) {
      setError(String(e));
      clearEvalDefer();
      setPipelinePhase("idle");
    } finally {
      setBusy(false);
    }
  }, [API, applyStreamEventPhase, clearEvalDefer, query, templateId]);

  const onSync = useCallback(async (opts?: SyncResearchOptions) => {
    setBusy(true);
    setMarkdown(null);
    setStreamReport(null);
    setMetrics(null);
    setLiveSteps([]);
    setPipelineActivity(null);
    setRunCorrelation(null);
    setError(null);
    clearEvalDefer();
    setPipelinePhase("idle");
    try {
      const res = await fetch(`${API}/v1/research`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, template_id: templateId }),
      });
      if (!res.ok) {
        setError(`Sync failed: HTTP ${res.status}`);
        clearEvalDefer();
        setPipelinePhase("idle");
        setBusy(false);
        return;
      }
      const data = (await res.json()) as {
        run_id?: string;
        markdown?: string;
        metrics?: Record<string, unknown> | null;
        report?: ApiResearchReport;
      };
      setMarkdown(data.markdown ?? data.report?.export_markdown ?? null);
      setMetrics(data.metrics ?? null);
      if (data.report && typeof data.report === "object") {
        setStreamReport(data.report);
      }
      const act = data.report?.pipeline_activity;
      if (act && typeof act === "object") setPipelineActivity(act as PipelineActivity);
      if (typeof data.run_id === "string") {
        const rep = data.report;
        const actInner = data.report?.pipeline_activity;
        setRunCorrelation({
          runId: data.run_id,
          templateId: typeof rep?.template_id === "string" ? rep.template_id : templateId,
          modelId:
            (typeof rep?.model_id === "string" ? rep.model_id : undefined) ??
            (typeof (actInner as PipelineActivity | undefined)?.model_id === "string"
              ? (actInner as PipelineActivity).model_id
              : undefined),
          budgets:
            (actInner as PipelineActivity | undefined)?.budgets &&
            typeof (actInner as PipelineActivity).budgets === "object" &&
            !Array.isArray((actInner as PipelineActivity).budgets)
              ? ((actInner as PipelineActivity).budgets as Record<string, unknown>)
              : undefined,
        });
        opts?.onRunComplete?.(data.run_id);
      }
      setPipelinePhase("report");
    } catch (e) {
      setError(String(e));
      setPipelinePhase("idle");
    } finally {
      setBusy(false);
    }
  }, [API, clearEvalDefer, query, templateId]);

  const value = useMemo<ResearchRunContextValue>(
    () => ({
      query,
      setQuery,
      templateId,
      setTemplateId,
      markdown,
      streamReport,
      metrics,
      busy,
      liveSteps,
      pipelineActivity,
      runCorrelation,
      error,
      pipelinePhase,
      onStream,
      onSync,
    }),
    [
      query,
      templateId,
      markdown,
      streamReport,
      metrics,
      busy,
      liveSteps,
      pipelineActivity,
      runCorrelation,
      error,
      pipelinePhase,
      onStream,
      onSync,
    ],
  );

  return (
    <ResearchRunContext.Provider value={value}>{children}</ResearchRunContext.Provider>
  );
}

export function useResearchRun(): ResearchRunContextValue {
  const ctx = useContext(ResearchRunContext);
  if (!ctx) {
    throw new Error("useResearchRun must be used within ResearchRunProvider");
  }
  return ctx;
}
