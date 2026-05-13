/** Shapes mirrored from backend `ResearchReport` JSON (minimal for UI). */

export type ApiSectionContent = {
  section_id: string;
  title: string;
  body: string;
  uncertainty: string;
  evidence_ids: string[];
  blocked_reason?: string | null;
};

export type ApiCoverage = {
  section_id: string;
  level?: string;
  evidence_count?: number;
  notes?: string | null;
};

export type ApiSourceRef = {
  id: string;
  url: string;
  title?: string | null;
  domain_hint?: string | null;
  retrieved_at?: string;
};

export type ApiEvidence = {
  id: string;
  fact: string;
  quote?: string | null;
  source: ApiSourceRef;
  confidence?: number;
};

export type ApiResearchReport = {
  run_id: string;
  template_id: string;
  query: string;
  model_id?: string | null;
  sections: ApiSectionContent[];
  coverage_map?: ApiCoverage[];
  sources?: ApiSourceRef[];
  evidences?: ApiEvidence[];
  export_markdown?: string;
  pipeline_activity?: Record<string, unknown> | null;
};

export type ResearchDetailResponse = {
  run_id: string;
  version?: number;
  report: ApiResearchReport;
  markdown?: string | null;
};
