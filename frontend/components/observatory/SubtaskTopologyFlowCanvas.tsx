"use client";

import { useEffect } from "react";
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

function kindAccent(kind: ClayRailNodeData["kind"]) {
  switch (kind) {
    case "plan":
      return "bg-gradient-to-b from-clay-primary to-clay-accent";
    case "subtask":
      return "bg-gradient-to-b from-clay-sky to-[#1e6b85]";
    case "merge":
      return "bg-gradient-to-b from-clay-amber to-[#a65f12]";
    case "synthesize":
      return "bg-gradient-to-b from-clay-emerald to-[#0a5c45]";
    case "sources":
      return "bg-gradient-to-b from-clay-sky/90 to-clay-accent/80";
    default: {
      const _: never = kind;
      return _;
    }
  }
}

function statusShell(status: ClayRailNodeData["status"]) {
  switch (status) {
    case "complete":
      return "border-clay-emerald/40 bg-gradient-to-br from-[#f6fdf9] via-[#f3faf6] to-[#eef8f3] shadow-[0_6px_20px_-8px_rgb(13_125_93_/_0.18),inset_0_1px_0_rgb(255_255_255_/_0.85)]";
    case "running":
      return "border-clay-primary/50 bg-gradient-to-br from-[#fffaf6] via-[#fff7f0] to-[#ffefe5] shadow-[0_8px_28px_-10px_rgb(168_51_0_/_0.22),inset_0_1px_0_rgb(255_255_255_/_0.9)] ring-2 ring-clay-primary/15";
    case "error":
      return "border-clay-pink/45 bg-gradient-to-br from-[#fff8f9] to-[#fff0f3] shadow-[0_6px_18px_-8px_rgb(196_61_94_/_0.2)]";
    default:
      return "border-[#e0dcd2] bg-gradient-to-br from-[#fffcf9] to-[#f7f5ef] shadow-[0_4px_16px_-6px_rgb(38_37_30_/_0.12),inset_0_1px_0_rgb(255_255_255_/_0.9)]";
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
  const isSubtask = data.kind === "subtask";

  const shell = isSubtask
    ? cn(
        "min-h-[96px] w-[min(272px,calc(100vw-3rem))] max-w-[min(308px,90%)]",
        "rounded-[22px] border text-left",
      )
    : cn(
        "min-h-[68px] w-[min(176px,26vw)] max-w-[194px]",
        "rounded-[20px] border text-left",
      );

  const innerPad = isSubtask ? "px-4 py-3.5" : "px-3 py-3";

  return (
    <div
      className={cn(
        "flex overflow-hidden",
        shell,
        statusShell(data.status),
      )}
    >
      <div
        className={cn(
          "w-[5px] shrink-0 sm:w-1.5",
          isSubtask ? "rounded-l-[22px]" : "rounded-l-[20px]",
          kindAccent(data.kind),
        )}
        aria-hidden
      />
      <div className={cn("min-w-0 flex-1", innerPad)}>
        <span
          className={cn(
            "inline-flex items-center rounded-full border px-2.5 py-0.5 font-heading font-extrabold uppercase tracking-[0.1em]",
            "border-white/60 bg-white/75 text-[10px] text-clay-muted shadow-sm backdrop-blur-[2px]",
            isSubtask && "text-[10.5px]",
          )}
        >
          {kindLabel(data.kind)}
        </span>
        <p
          title={isSubtask ? data.label : undefined}
          className={cn(
            "mt-3 font-heading text-clay-text [overflow-wrap:anywhere] [&:lang(en)]:hyphens-auto",
            isSubtask
              ? "text-[13.5px] font-bold leading-[1.55] tracking-[-0.01em] line-clamp-5"
              : "text-[12.5px] font-extrabold leading-snug tracking-tight",
          )}
        >
          {data.label}
        </p>
        {data.subtitle ? (
          <p
            className={cn(
              "mt-3 border-t border-[#ebe8e0]/80 pt-2.5 font-medium text-clay-muted",
              isSubtask ? "text-[11.5px] leading-snug" : "text-[10.5px] leading-tight",
            )}
          >
            {data.subtitle}
          </p>
        ) : null}
      </div>
      <Handle
        type="target"
        position={Position.Top}
        aria-hidden="true"
        className="!h-3 !w-3 !border-2 !border-white !bg-[#fdfcf8] !shadow-[0_1px_3px_rgb(0_0_0_/_0.12)] !ring-2 !ring-clay-recessed"
      />
      <Handle
        type="source"
        position={Position.Bottom}
        aria-hidden="true"
        className="!h-3 !w-3 !border-2 !border-white !bg-clay-primary !shadow-[0_1px_3px_rgb(168_51_0_/_0.35)] !ring-2 !ring-clay-primary/25"
      />
    </div>
  );
}

const nodeTypes = { clayRail: ClayRailNode };

function FlowInner({ nodes, edges }: { nodes: ClayRfNode[]; edges: Edge[] }) {
  const { fitView } = useReactFlow();
  useEffect(() => {
    const t = window.setTimeout(() => {
      fitView({ padding: 0.52, maxZoom: 0.92, minZoom: 0.28, duration: 280 });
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
      preventScrolling={false}
      panOnDrag
      panOnScroll={false}
      zoomOnScroll={false}
      zoomOnPinch
      proOptions={{ hideAttribution: true }}
      minZoom={0.32}
      maxZoom={1.5}
      defaultEdgeOptions={{ type: "smoothstep", style: { strokeWidth: 1.5 } }}
    >
      <Background color="rgb(237 234 227)" gap={22} size={1.1} variant={BackgroundVariant.Dots} />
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
      <div className="h-[min(580px,64vh)] w-full min-h-[300px] overflow-hidden rounded-[24px] border border-white/50 bg-[#faf8f3]/98 shadow-inner">
        <FlowInner nodes={nodes} edges={edges} />
      </div>
    </ReactFlowProvider>
  );
}
