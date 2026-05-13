import type { Edge, Node } from "@xyflow/react";
import type { PipelinePhase } from "@/components/pipeline-phase";
import type { LiveStep, PipelineActivity } from "./types";

export type GraphNodeStatus = "queued" | "running" | "complete" | "error";

export type ClayRailNodeData = {
  label: string;
  subtitle?: string;
  status: GraphNodeStatus;
  kind: "plan" | "subtask" | "merge" | "synthesize" | "sources";
};

export type ClayRfNode = Node<ClayRailNodeData, "clayRail">;

export type PlannerSubtaskRow = { id: string; title: string };

function parseSubtasksFromDetail(detail: unknown): PlannerSubtaskRow[] {
  if (!detail || typeof detail !== "object") return [];
  const raw = (detail as Record<string, unknown>).subtasks;
  if (!Array.isArray(raw)) return [];
  return raw.map((st, i) => {
    const o = st && typeof st === "object" ? (st as Record<string, unknown>) : {};
    const id = typeof o.id === "string" && o.id.trim() ? o.id.trim() : `branch-${i}`;
    const q = o.question;
    const title = typeof q === "string" && q.trim() ? q.trim() : `Subtask ${i + 1}`;
    return { id, title };
  });
}

export function extractPlannerSubtasks(
  liveSteps: LiveStep[],
  pipelineActivity: PipelineActivity | null,
): PlannerSubtaskRow[] {
  for (let i = liveSteps.length - 1; i >= 0; i--) {
    if (liveSteps[i].event === "planner_complete") {
      const parsed = parseSubtasksFromDetail(liveSteps[i].detail);
      if (parsed.length) return parsed;
    }
  }
  if (pipelineActivity?.planner && typeof pipelineActivity.planner === "object") {
    const p = pipelineActivity.planner as Record<string, unknown>;
    const raw = p.subtasks;
    if (Array.isArray(raw)) {
      return raw.map((st, i) => {
        const o = st && typeof st === "object" ? (st as Record<string, unknown>) : {};
        const id = typeof o.id === "string" && o.id.trim() ? o.id.trim() : `branch-${i}`;
        const q = o.question;
        const title = typeof q === "string" && q.trim() ? q.trim() : `Subtask ${i + 1}`;
        return { id, title };
      });
    }
  }
  return [];
}

type Scan = {
  plannerDone: boolean;
  mapStarted: boolean;
  mergeDone: boolean;
  synthDone: boolean;
  planned: number;
  completed: number;
  hasError: boolean;
};

function scanSteps(liveSteps: LiveStep[]): Scan {
  let plannerDone = false;
  let mapStarted = false;
  let mergeDone = false;
  let synthDone = false;
  let planned = 0;
  let completed = 0;
  let hasError = false;
  for (const s of liveSteps) {
    const ev = s.event.toLowerCase();
    if (ev === "error" || ev.endsWith("_error")) hasError = true;
    if (s.event === "planner_complete") plannerDone = true;
    if (s.event === "retrieve_map_started") {
      mapStarted = true;
      const p = s.summary?.planned_branches;
      if (typeof p === "number") planned = p;
    }
    if (s.event === "retrieve_map_progress") {
      const p = s.summary?.planned_branches;
      if (typeof p === "number") planned = p;
      const c = s.summary?.completed_branches;
      if (typeof c === "number") completed = c;
    }
    if (s.event === "retrieve_merge_complete") mergeDone = true;
    if (s.event === "synthesize_complete") synthDone = true;
  }
  return { plannerDone, mapStarted, mergeDone, synthDone, planned, completed, hasError };
}

function subtaskStatus(
  index: number,
  scan: Scan,
  phase: PipelinePhase,
): GraphNodeStatus {
  if (scan.hasError) return "error";
  if (scan.mergeDone || phase === "synthesize" || phase === "eval" || phase === "report")
    return "complete";
  if (!scan.mapStarted) return scan.plannerDone ? "queued" : "queued";
  if (scan.planned <= 0) return "queued";
  if (index < scan.completed) return "complete";
  if (index === scan.completed) return "running";
  return "queued";
}

function planStatus(scan: Scan, phase: PipelinePhase): GraphNodeStatus {
  if (scan.hasError) return "error";
  if (scan.plannerDone || phase === "synthesize" || phase === "eval" || phase === "report")
    return "complete";
  if (phase === "query" || phase === "planner") return "running";
  return "queued";
}

function mergeStatus(scan: Scan, phase: PipelinePhase): GraphNodeStatus {
  if (scan.hasError) return "error";
  if (scan.mergeDone || phase === "synthesize" || phase === "eval" || phase === "report")
    return "complete";
  const branchesInFlight =
    scan.planned > 0 && scan.completed < scan.planned && scan.mapStarted;
  if (branchesInFlight) return "queued";

  if (
    scan.mapStarted &&
    !scan.mergeDone &&
    (scan.planned === 0 || scan.completed >= scan.planned)
  ) {
    return "running";
  }
  return "queued";
}

function synthStatus(scan: Scan, phase: PipelinePhase): GraphNodeStatus {
  if (scan.hasError) return "error";
  if (scan.synthDone || phase === "eval" || phase === "report") return "complete";
  if (scan.mergeDone && (phase === "retrieve" || phase === "synthesize")) return "running";
  return "queued";
}

function sourcesCountFromState(
  liveSteps: LiveStep[],
  pipelineActivity: PipelineActivity | null,
): number {
  for (let i = liveSteps.length - 1; i >= 0; i--) {
    const s = liveSteps[i];
    if (s.event === "retrieve_merge_complete" || s.event === "retrieve_complete") {
      const n = s.summary?.sources;
      if (typeof n === "number") return n;
    }
  }
  if (pipelineActivity?.retrieval && typeof pipelineActivity.retrieval === "object") {
    const r = pipelineActivity.retrieval as Record<string, unknown>;
    const c = r.sources_count;
    if (typeof c === "number") return c;
    const preview = r.sources_preview;
    if (Array.isArray(preview)) return preview.length;
  }
  return 0;
}

/** When payloads include per-subtask evidence keys, add dashed source edges (future / richer backends). */
export function extractBranchSourceLinks(
  _pipelineActivity: PipelineActivity | null,
): { subtaskIndex: number; label: string }[] {
  void _pipelineActivity;
  return [];
}

export function buildTopologyNodesAndEdges(
  liveSteps: LiveStep[],
  pipelineActivity: PipelineActivity | null,
  phase: PipelinePhase,
): { nodes: ClayRfNode[]; edges: Edge[] } {
  const subtasks = extractPlannerSubtasks(liveSteps, pipelineActivity);
  let scan = scanSteps(liveSteps);
  const isSyncReport =
    phase === "report" && liveSteps.length === 0 && pipelineActivity !== null;

  if (isSyncReport) {
    scan = {
      plannerDone: true,
      mapStarted: true,
      mergeDone: true,
      synthDone: true,
      planned: Math.max(scan.planned, subtasks.length),
      completed: Math.max(scan.completed, subtasks.length),
      hasError: false,
    };
  } else if (
    subtasks.length > 0 &&
    scan.planned === 0 &&
    scan.plannerDone &&
    (scan.mapStarted || scan.mergeDone)
  ) {
    scan = { ...scan, planned: subtasks.length };
  }

  const srcCount = sourcesCountFromState(liveSteps, pipelineActivity);
  const showSources = srcCount > 0 && (scan.mergeDone || phase === "report");

  const ps = planStatus(scan, phase);
  const ms = mergeStatus(scan, phase);
  const ss = synthStatus(scan, phase);

  /** Horizontal gap between lane centers (node width + breathing room). */
  const gapX = 352;
  const margin = 56;
  const planMergeX = margin + Math.max(0, (subtasks.length * gapX - gapX) / 2);
  const subtaskRowY = 108;
  /** Extra vertical gap so subtask cards, merge, and synth don’t stack tightly. */
  const mergeLayerY = subtasks.length > 0 ? subtaskRowY + 288 : 148;
  const synthLayerY =
    subtasks.length > 0 ? mergeLayerY + 168 : mergeLayerY + 130;

  const nodes: ClayRfNode[] = [
    {
      id: "node-plan",
      type: "clayRail",
      position: { x: planMergeX, y: 0 },
      data: {
        kind: "plan",
        label: "Planner",
        subtitle: "Plan / hub",
        status: ps,
      },
    },
  ];

  subtasks.forEach((st, i) => {
    const stat = subtaskStatus(i, scan, phase);
    nodes.push({
      id: `node-sub-${st.id}`,
      type: "clayRail",
      position: { x: margin + i * gapX, y: subtaskRowY },
      data: {
        kind: "subtask",
        label: st.title.trim(),
        subtitle: `Lane ${i + 1}`,
        status: stat,
      },
    });
  });

  nodes.push({
    id: "node-merge",
    type: "clayRail",
    position: { x: planMergeX, y: mergeLayerY },
    data: {
      kind: "merge",
      label: "Merge",
      subtitle: "Reduce",
      status: ms,
    },
  });

  nodes.push({
    id: "node-synth",
    type: "clayRail",
    position: { x: planMergeX, y: synthLayerY },
    data: {
      kind: "synthesize",
      label: "Synthesize",
      subtitle: "Report",
      status: ss,
    },
  });

  if (showSources) {
    nodes.push({
      id: "node-sources",
      type: "clayRail",
      position: { x: planMergeX + 232, y: mergeLayerY },
      data: {
        kind: "sources",
        label: `Sources (${srcCount})`,
        subtitle: "Evidence pool",
        status: "complete",
      },
    });
  }

  const edges: Edge[] = [];
  const edgeBase = {
    style: { stroke: "rgb(168 51 0 / 0.78)", strokeWidth: 1.65 },
  };

  if (subtasks.length === 0) {
    edges.push({
      id: "e-plan-merge",
      source: "node-plan",
      target: "node-merge",
      ...edgeBase,
    });
  } else {
    for (const st of subtasks) {
      edges.push({
        id: `e-plan-${st.id}`,
        source: "node-plan",
        target: `node-sub-${st.id}`,
        ...edgeBase,
      });
      edges.push({
        id: `e-${st.id}-merge`,
        source: `node-sub-${st.id}`,
        target: "node-merge",
        style: { stroke: "rgb(196 93 35 / 0.72)", strokeWidth: 1.5, strokeDasharray: "8 7" },
      });
    }
  }

  edges.push({
    id: "e-merge-synth",
    source: "node-merge",
    target: "node-synth",
    ...edgeBase,
  });

  if (showSources) {
    edges.push({
      id: "e-merge-sources",
      source: "node-merge",
      target: "node-sources",
      style: { stroke: "rgb(42 135 168 / 0.65)", strokeWidth: 1.35, strokeDasharray: "6 6" },
    });
  }

  const branchLinks = extractBranchSourceLinks(pipelineActivity);
  for (const link of branchLinks) {
    const st = subtasks[link.subtaskIndex];
    if (!st) continue;
    edges.push({
      id: `e-src-${link.subtaskIndex}-${link.label}`,
      source: `node-sub-${st.id}`,
      target: "node-sources",
      style: { stroke: "rgb(42 135 168)", strokeDasharray: "2 4" },
    });
  }

  return { nodes, edges };
}

export type TopologyListRow = {
  id: string;
  role: string;
  label: string;
  status: GraphNodeStatus;
};

export function buildTopologyListRows(
  liveSteps: LiveStep[],
  pipelineActivity: PipelineActivity | null,
  phase: PipelinePhase,
): TopologyListRow[] {
  const { nodes } = buildTopologyNodesAndEdges(
    liveSteps,
    pipelineActivity,
    phase,
  );
  return nodes.map((n) => ({
    id: n.id,
    role: n.data.kind,
    label: n.data.label,
    status: n.data.status,
  }));
}
