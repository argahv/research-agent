"use client";

import { useCallback, useState } from "react";
import { ClayButton } from "@/components/clay";
import type { ResearchDetailResponse } from "@/types/research-api";

export function ExportControls({
  markdown,
  payload,
}: {
  markdown: string;
  payload: ResearchDetailResponse;
}) {
  const [copied, setCopied] = useState(false);

  const downloadJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `research-${payload.run_id}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }, [payload]);

  const onCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <ClayButton variant="primary" type="button" className="min-h-11 text-sm" onClick={onCopyMarkdown}>
        {copied ? "Copied markdown" : "Copy markdown"}
      </ClayButton>
      <ClayButton variant="outline" type="button" className="min-h-11 text-sm" onClick={downloadJson}>
        Download JSON
      </ClayButton>
    </div>
  );
}
