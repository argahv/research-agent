"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { getApiUrl } from "@/lib/api";

type RunRow = {
  run_id: string;
  template_id: string;
  query: string;
  created_at: string;
  metrics: Record<string, unknown>;
};

function ClockIcon() {
  return (
    <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
    </svg>
  );
}

function ArrowRightIcon() {
  return (
    <svg width="13" height="13" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" />
    </svg>
  );
}

export default function HistoryPage() {
  const [rows, setRows] = useState<RunRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch(`${getApiUrl()}/v1/admin/runs`);
      if (!res.ok) { setError(`HTTP ${res.status}`); setRows([]); return; }
      const data = (await res.json()) as RunRow[];
      setRows(data);
    } catch (e) { setError(String(e)); setRows([]); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-6 sm:px-8 sm:py-8">
      {/* Page header */}
      <div className="mb-7">
        <div className="mb-1 flex items-center gap-2 text-clay-muted">
          <ClockIcon />
          <span className="text-xs font-semibold uppercase tracking-widest">Research History</span>
        </div>
        <h1 className="font-heading text-2xl font-extrabold tracking-tight text-clay-text sm:text-3xl">
          Recent runs
        </h1>
        <p className="mt-1.5 text-sm text-clay-muted">
          All sessions from <span className="font-mono text-xs">GET /v1/admin/runs</span>
        </p>
        <div className="mt-4 flex items-center gap-3">
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-clay-primary/30 bg-clay-primary/8 px-3.5 text-sm font-semibold text-clay-primary hover:bg-clay-primary/14 transition-colors"
          >
            Refresh
          </button>
          <Link
            href="/"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#dddad0] bg-white/80 px-3.5 text-sm font-medium text-clay-text hover:bg-white transition-colors"
          >
            + New session
          </Link>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="mb-4 rounded-[16px] border border-clay-pink/40 bg-[#fff5f7]/95 px-4 py-3 text-sm text-clay-pink" role="alert">
          {error}
        </div>
      )}

      {/* List */}
      {rows === null ? (
        <div className="py-12 text-center text-sm text-clay-muted">Loading…</div>
      ) : rows.length === 0 ? (
        <div className="rounded-[24px] border border-[#e5e2d8] bg-white/60 p-10 text-center">
          <p className="text-sm text-clay-muted">No sessions yet. Start one from the Research tab.</p>
        </div>
      ) : (
        <div className="flex flex-col divide-y divide-[#ede9e0] overflow-hidden rounded-[20px] border border-[#e5e2d8] bg-white/70 shadow-[0_1px_4px_rgb(38_37_30/_0.06)]">
          {rows.map((r) => (
            <Link
              key={r.run_id}
              href={`/reports/${r.run_id}`}
              className="group flex items-start justify-between gap-4 px-5 py-4 transition-colors hover:bg-[#fefdfb]"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-clay-text group-hover:text-clay-primary">
                  {r.query}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                  <span className="font-mono text-[10px] text-clay-muted">{r.run_id.slice(0, 14)}…</span>
                  <span className="text-[11px] text-clay-muted">{r.template_id}</span>
                  <span className="text-[11px] text-clay-muted">{r.created_at}</span>
                </div>
              </div>
              <span className="mt-1 shrink-0 text-clay-muted transition-colors group-hover:text-clay-primary">
                <ArrowRightIcon />
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
