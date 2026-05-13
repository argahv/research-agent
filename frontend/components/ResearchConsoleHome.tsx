"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ClayButton, ClayCard, ClayTextarea, claySelectClassName } from "@/components/clay";
import { useResearchRun } from "@/contexts/ResearchRunContext";

export default function ResearchConsoleHome() {
  const router = useRouter();
  const {
    query,
    setQuery,
    templateId,
    setTemplateId,
    busy,
    error,
    onStream,
    onSync,
  } = useResearchRun();

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-5 py-6 sm:px-8 sm:py-8">
      <header className="rounded-[36px] border border-white/50 bg-[#fffcf9]/88 px-6 py-8 shadow-clay-card backdrop-blur-xl sm:px-10 sm:py-10">
        <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-clay-primary/10 px-3 py-1 font-heading text-xs font-extrabold uppercase tracking-widest text-clay-primary">
          <span className="h-2 w-2 rounded-full bg-clay-emerald shadow-[0_0_0_3px_rgb(13_125_93_/_0.22)]" />
          Stitch clay console
        </p>
        <h1 className="font-heading text-3xl font-extrabold tracking-tight text-clay-text sm:text-4xl">
          Research console
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-clay-muted">
          Start a run — you&apos;ll land on the run page with live streaming, observatory, structured report,
          and exports in one place.
        </p>
      </header>

      <ClayCard className="rounded-[40px] p-6 sm:p-8">
        <div className="grid gap-6 md:grid-cols-2">
          <label className="flex flex-col gap-2 text-sm font-semibold text-clay-text">
            <span className="font-heading text-xs font-extrabold uppercase tracking-widest text-clay-muted">
              Template
            </span>
            <select
              className={claySelectClassName}
              value={templateId}
              onChange={(e) => setTemplateId(e.target.value)}
            >
              <option value="market_brief">General market brief</option>
              <option value="investment_memo">Investment memo (thin)</option>
            </select>
          </label>
          <div className="hidden md:block" aria-hidden />
        </div>

        <label className="mt-6 flex flex-col gap-2 text-sm font-semibold text-clay-text">
          <span className="font-heading text-xs font-extrabold uppercase tracking-widest text-clay-muted">
            Research query
          </span>
          <ClayTextarea value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>

        <div className="mt-6 flex flex-wrap gap-3">
          <ClayButton
            variant="primary"
            disabled={busy}
            onClick={() =>
              void onSync({
                onRunComplete: (id) => router.push(`/reports/${id}`),
              })
            }
          >
            Run (sync)
          </ClayButton>
          <ClayButton
            variant="outline"
            disabled={busy}
            onClick={() =>
              void onStream({
                onRunIdKnown: (id) => router.push(`/reports/${id}`),
              })
            }
          >
            Run (stream)
          </ClayButton>
        </div>
      </ClayCard>

      {error ? (
        <p
          className="rounded-[24px] border-2 border-clay-pink/40 bg-[#fef7f9]/93 px-4 py-3 text-sm font-medium text-clay-pink shadow-clay-pressed backdrop-blur-md"
          role="alert"
        >
          {error}
        </p>
      ) : null}

      <p className="text-center text-sm text-clay-muted">
        <Link href="/history" className="font-semibold text-clay-primary underline underline-offset-2">
          Run history
        </Link>
      </p>

      <div id="observatory" className="scroll-mt-20" aria-hidden="true" />
    </div>
  );
}
