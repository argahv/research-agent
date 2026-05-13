/** Pipeline UI phase — mirrors SSE-driven progression in `app/page.tsx` (`applyStreamEventPhase`). */
export type PipelinePhase =
  | "idle"
  | "query"
  | "planner"
  | "retrieve"
  | "synthesize"
  | "eval"
  | "report";

export function phaseToStageIndex(phase: PipelinePhase): number {
  switch (phase) {
    case "idle":
      return -1;
    case "query":
      return 0;
    case "planner":
      return 1;
    case "retrieve":
      return 2;
    case "synthesize":
      return 3;
    case "eval":
      return 4;
    case "report":
      return 5;
  }
}
