export type RunCorrelation = {
  runId: string;
  templateId: string;
  modelId?: string;
  budgets?: Record<string, unknown>;
};

export type LiveStep = {
  event: string;
  message?: string;
  stage?: string;
  summary?: Record<string, unknown>;
  detail?: unknown;
};

export type PipelineActivity = {
  model_id?: string;
  budgets?: Record<string, unknown>;
  planner?: unknown;
  retrieval?: unknown;
  synthesis?: unknown;
};
