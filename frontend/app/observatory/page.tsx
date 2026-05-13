"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Legacy route: observatory UI lives on `/reports/[runId]`.
 * Client redirect preserves `/#observatory` hash for scroll targeting on home.
 */
export default function ObservatoryPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/#observatory");
  }, [router]);
  return (
    <div className="p-8 text-sm text-clay-muted" aria-live="polite">
      Redirecting to home…
    </div>
  );
}
