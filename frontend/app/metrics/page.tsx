"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ClayCard } from "@/components/clay";
import { getApiUrl } from "@/lib/api";

export type AdminRunRow = {
  run_id: string;
  template_id: string;
  query: string;
  created_at: string;
  metrics: Record<string, unknown>;
  budgets: Record<string, unknown>;
};

export default function MetricsPage() {
  const [rows, setRows] = useState<AdminRunRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch(`${getApiUrl()}/v1/admin/runs`);
      if (!res.ok) {
        setError(`HTTP ${res.status}`);
        setRows([]);
        return;
      }
      const data = (await res.json()) as AdminRunRow[];
      setRows(data);
    } catch (e) {
      setError(String(e));
      setRows([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-5 py-6 sm:px-8 sm:py-8">
      <header className="rounded-[32px] border border-white/48 bg-[#fffcf9]/92 px-6 py-8 shadow-clay-card backdrop-blur-lg">
        <h1 className="font-heading text-2xl font-extrabold text-clay-text sm:text-3xl">Run metrics</h1>
        <p className="mt-2 text-sm text-clay-muted">
          Recent runs from <span className="font-mono text-xs">GET /v1/admin/runs</span>
        </p>
        <button
          type="button"
          onClick={() => void load()}
          className="mt-4 rounded-xl border border-clay-primary/35 bg-clay-primary/10 px-4 py-2 text-sm font-semibold text-clay-primary hover:bg-clay-primary/16"
        >
          Refresh
        </button>
      </header>

      {error ? (
        <p className="rounded-2xl border border-clay-pink/40 bg-[#fff5f7]/95 px-4 py-3 text-sm text-clay-pink" role="alert">
          {error}
        </p>
      ) : null}

      {rows === null ? (
        <p className="text-sm text-clay-muted">Loading…</p>
      ) : rows.length === 0 ? (
        <ClayCard className="p-8 text-center text-sm text-clay-muted">No runs recorded yet.</ClayCard>
      ) : (
        <div className="flex flex-col gap-4">
          {rows.map((r) => (
            <ClayCard key={r.run_id} className="overflow-hidden rounded-[28px] p-0">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/45 bg-[#fefdfb]/95 px-5 py-4">
                <div>
                  <p className="font-mono text-xs font-semibold text-clay-primary">{r.run_id}</p>
                  <p className="mt-1 text-sm font-medium text-clay-text">{r.query}</p>
                  <p className="mt-1 text-[11px] text-clay-muted">
                    {r.template_id} · {r.created_at}
                  </p>
                </div>
                <Link
                  href={`/reports/${r.run_id}`}
                  className="shrink-0 text-sm font-semibold text-clay-primary underline underline-offset-2"
                >
                  Review →
                </Link>
              </div>
              <details className="group">
                <summary className="cursor-pointer px-5 py-3 font-heading text-xs font-bold uppercase tracking-wide text-clay-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-clay-primary/35 [&::-webkit-details-marker]:hidden">
                  JSON · metrics + budgets
                </summary>
                <div className="border-t border-white/45 bg-[#f7f5ef]/88 px-4 pb-4 pt-2">
                  <pre className="max-h-64 overflow-auto rounded-[16px] border border-[#e5e2d8] bg-[#1a1814] p-3 font-mono text-[11px] leading-relaxed text-[#e8e4da]">
                    {JSON.stringify({ metrics: r.metrics, budgets: r.budgets }, null, 2)}
                  </pre>
                </div>
              </details>
            </ClayCard>
          ))}
        </div>
      )}
    </div>
  );
}
