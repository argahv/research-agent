"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { LiveStep } from "./types";

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduced(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);
  return reduced;
}

/** Dark trace strip: live SSE-ish steps as a scrolling console feed. */
export function TraceConsole({
  liveSteps,
  busy,
  maxHeightClass = "max-h-56",
}: {
  liveSteps: LiveStep[];
  busy: boolean;
  maxHeightClass?: string;
}) {
  const reduced = usePrefersReducedMotion();
  const bottomRef = useRef<HTMLDivElement>(null);
  const lines = useMemo(
    () =>
      liveSteps.map((s, i) => ({
        key: `${i}-${s.event}-${s.message ?? ""}`,
        event: s.event,
        message: s.message ?? "",
        stage: s.stage ?? "",
      })),
    [liveSteps],
  );

  useEffect(() => {
    if (reduced || !bottomRef.current) return;
    bottomRef.current.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [liveSteps.length, reduced]);

  return (
    <section
      className="overflow-hidden rounded-[20px] border border-[#2c2a24]/97 bg-[#14120f]"
      aria-label="Trace console"
    >
      <header className="flex items-center justify-between border-b border-[#2f2d27]/96 px-4 py-2.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#c4bfb3]">
        <span className="text-[#ebe6dc]/95">live trace</span>
        {busy ? (
          reduced ? (
            <span className="text-clay-accent">streaming…</span>
          ) : (
            <span className="animate-pulse text-clay-accent">streaming…</span>
          )
        ) : (
          <span className="text-[#7c786c]">idle</span>
        )}
      </header>
      <div className={`overflow-x-auto overflow-y-auto ${maxHeightClass} px-3 py-2`}>
        {lines.length === 0 ? (
          <p className="py-6 text-center font-mono text-[11px] leading-relaxed text-[#6f6c62]">
            Events appear here when you run streaming mode.
          </p>
        ) : (
          <ol className="flex flex-col gap-1 pb-2 font-mono text-[11px] leading-snug">
            {lines.map(({ key, event, message, stage }) => (
              <li key={key} className="flex flex-wrap gap-x-2 gap-y-0.5 text-[#d8d2c8]">
                <span className="shrink-0 text-clay-accent/95">●</span>
                <span className="font-semibold text-[#ffc8a6]/93">{event}</span>
                {stage ? (
                  <span className="text-[#928c7f]">{stage}</span>
                ) : null}
                {message ? (
                  <span className="min-w-0 basis-full text-[#b8b1a5] sm:basis-auto">
                    {message}
                  </span>
                ) : null}
              </li>
            ))}
            <div ref={bottomRef} />
          </ol>
        )}
      </div>
    </section>
  );
}
