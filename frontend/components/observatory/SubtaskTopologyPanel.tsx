"use client";

import dynamic from "next/dynamic";
import { useEffect, useId, useMemo, useState } from "react";
import type { PipelinePhase } from "@/components/pipeline-phase";
import type { LiveStep, PipelineActivity } from "./types";
import {
  buildTopologyListRows,
  buildTopologyNodesAndEdges,
} from "./subtaskTopologyModel";

const SubtaskTopologyFlowCanvas = dynamic(
  () =>
    import("./SubtaskTopologyFlowCanvas").then((m) => m.SubtaskTopologyFlowCanvas),
  { ssr: false, loading: () => <TopologySkeleton /> },
);

function TopologySkeleton() {
  return (
    <div
      className="flex h-[min(580px,64vh)] min-h-[300px] items-center justify-center rounded-[24px] border border-dashed border-white/55 bg-[#faf8f3]/92 font-mono text-[11px] text-clay-muted"
      role="status"
    >
      Loading topology…
    </div>
  );
}

function useWideLayout(breakpointPx: number): boolean {
  const [wide, setWide] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia(`(min-width: ${breakpointPx}px)`);
    const apply = () => setWide(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [breakpointPx]);
  return wide;
}

function ribbonDot(status: "queued" | "running" | "complete" | "error") {
  switch (status) {
    case "complete":
      return "bg-clay-emerald";
    case "running":
      return "bg-clay-primary animate-pulse";
    case "error":
      return "bg-clay-pink";
    default:
      return "bg-clay-recessed";
  }
}

function CompactTopologyList({
  liveSteps,
  pipelineActivity,
  phase,
}: {
  liveSteps: LiveStep[];
  pipelineActivity: PipelineActivity | null;
  phase: PipelinePhase;
}) {
  const rows = useMemo(
    () => buildTopologyListRows(liveSteps, pipelineActivity, phase),
    [liveSteps, pipelineActivity, phase],
  );
  if (rows.length === 0) return null;
  return (
    <ol className="space-y-2 rounded-[20px] border border-white/50 bg-[#fffcf7]/92 p-3 shadow-inner">
      {rows.map((r) => (
        <li
          key={r.id}
          className="flex items-start gap-2 rounded-xl border border-white/35 bg-[#fdfbf7]/90 px-2.5 py-2"
        >
          <span
            className={`mt-1 size-2 shrink-0 rounded-full ${ribbonDot(r.status)}`}
            aria-hidden
          />
          <div className="min-w-0">
            <p className="text-[9px] font-extrabold uppercase tracking-wide text-clay-muted">
              {r.role}
            </p>
            <p className="text-[11px] font-semibold leading-snug text-clay-text">{r.label}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function SubtaskTopologyPanel({
  liveSteps,
  pipelineActivity,
  phase,
  compact = false,
}: {
  liveSteps: LiveStep[];
  pipelineActivity: PipelineActivity | null;
  phase: PipelinePhase;
  compact?: boolean;
}) {
  const wide = useWideLayout(900);
  const headingId = useId();
  const { nodes, edges } = useMemo(
    () => buildTopologyNodesAndEdges(liveSteps, pipelineActivity, phase),
    [liveSteps, pipelineActivity, phase],
  );

  const hasAnyRun =
    liveSteps.length > 0 ||
    pipelineActivity !== null ||
    phase === "query" ||
    phase === "planner" ||
    phase === "retrieve" ||
    phase === "synthesize" ||
    phase === "eval" ||
    phase === "report";

  if (!hasAnyRun && phase === "idle") return null;

  return (
    <section className="flex flex-col gap-3" aria-labelledby={headingId}>
      <div>
        <h3
          id={headingId}
          className="font-heading text-sm font-extrabold tracking-tight text-clay-text"
        >
          Subtask topology
        </h3>
        <p className="mt-0.5 text-[11px] leading-relaxed text-clay-muted">
          Map → merge → synthesize, wired to streamed{" "}
          <span className="font-mono text-[10px] text-clay-text">retrieve_*</span> events.
        </p>
      </div>
      {compact || !wide ? (
        <CompactTopologyList
          liveSteps={liveSteps}
          pipelineActivity={pipelineActivity}
          phase={phase}
        />
      ) : (
        <SubtaskTopologyFlowCanvas nodes={nodes} edges={edges} />
      )}
    </section>
  );
}
