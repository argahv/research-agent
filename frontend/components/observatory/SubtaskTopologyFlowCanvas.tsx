"use client";

import { useEffect, useState } from "react";
import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  type NodeProps,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import type { ClayRailNodeData, ClayRfNode } from "./subtaskTopologyModel";

function cn(...parts: Array<string | false | undefined | null>) {
  return parts.filter(Boolean).join(" ");
}

function statusClasses(status: ClayRailNodeData["status"]) {
  switch (status) {
    case "complete":
      return "border-clay-emerald/55 bg-clay-emerald/12";
    case "running":
      return "border-clay-primary/65 bg-clay-primary/12 shadow-[inset_0_1px_0_rgb(255_255_255_/0.45)]";
    case "error":
      return "border-clay-pink/55 bg-clay-pink/10";
    default:
      return "border-[#dfd9cc]/98 bg-[#f3f2ec]/90";
  }
}

function kindLabel(kind: ClayRailNodeData["kind"]) {
  switch (kind) {
    case "plan":
      return "Plan";
    case "subtask":
      return "Subtask";
    case "merge":
      return "Merge";
    case "synthesize":
      return "Synthesize";
    case "sources":
      return "Sources";
    default: {
      const _: never = kind;
      return _;
    }
  }
}

function ClayRailNode({ data }: NodeProps<ClayRfNode>) {
  return (
    <div
      className={cn(
        "min-h-[54px] w-[min(138px,22vw)] rounded-2xl border-2 px-2.5 py-2 text-left shadow-clay-surface",
        statusClasses(data.status),
      )}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!h-2 !w-2 !border-0 !bg-clay-muted"
      />
      <p className="text-[8px] font-extrabold uppercase tracking-[0.1em] text-clay-muted">
        {kindLabel(data.kind)}
      </p>
      <p className="mt-0.5 text-[11px] font-extrabold leading-snug text-clay-text">{data.label}</p>
      {data.subtitle ? (
        <p className="mt-0.5 text-[9px] font-medium text-clay-muted">{data.subtitle}</p>
      ) : null}
      <Handle
        type="source"
        position={Position.Bottom}
        className="!h-2 !w-2 !border-0 !bg-clay-primary"
      />
    </div>
  );
}

const nodeTypes = { clayRail: ClayRailNode };

function usePanOnScrollForFinePointerDesktop() {
  const [panOnScroll, setPanOnScroll] = useState(true);
  useEffect(() => {
    const narrow = window.matchMedia("(max-width: 1023px)");
    const coarse = window.matchMedia("(pointer: coarse)");
    const sync = () => {
      setPanOnScroll(!(narrow.matches || coarse.matches));
    };
    sync();
    narrow.addEventListener("change", sync);
    coarse.addEventListener("change", sync);
    return () => {
      narrow.removeEventListener("change", sync);
      coarse.removeEventListener("change", sync);
    };
  }, []);
  return panOnScroll;
}

function FlowInner({ nodes, edges }: { nodes: ClayRfNode[]; edges: Edge[] }) {
  const { fitView } = useReactFlow();
  const panOnScroll = usePanOnScrollForFinePointerDesktop();
  useEffect(() => {
    const t = window.setTimeout(() => {
      fitView({ padding: 0.2, maxZoom: 1.2, duration: 200 });
    }, 40);
    return () => window.clearTimeout(t);
  }, [nodes, edges, fitView]);

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      fitView
      nodesDraggable={false}
      nodesConnectable={false}
      elementsSelectable={false}
      panOnScroll={panOnScroll}
      zoomOnScroll={false}
      zoomOnPinch
      proOptions={{ hideAttribution: true }}
      minZoom={0.45}
      maxZoom={1.35}
      defaultEdgeOptions={{ type: "smoothstep" }}
    >
      <Background color="rgb(233 231 223)" gap={14} variant={BackgroundVariant.Dots} />
      <Controls
        showInteractive={false}
        className="!m-2 !overflow-hidden !rounded-xl !border !border-white/55 !bg-[#fffcf7]/95 [&_button]:!border-white/40 [&_button]:!bg-[#fdfbf7]"
      />
    </ReactFlow>
  );
}

export function SubtaskTopologyFlowCanvas({
  nodes,
  edges,
}: {
  nodes: ClayRfNode[];
  edges: Edge[];
}) {
  return (
    <ReactFlowProvider>
      <div className="h-[min(400px,52vh)] w-full min-h-[220px] overflow-hidden rounded-[24px] border border-white/50 bg-[#fdfbf7]/96 shadow-inner">
        <FlowInner nodes={nodes} edges={edges} />
      </div>
    </ReactFlowProvider>
  );
}
