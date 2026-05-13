"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useResearchRun } from "@/contexts/ResearchRunContext";

const TOP_NAV = [
  { href: "/", label: "Research", match: (p: string) => p === "/" || p.startsWith("/reports") },
  { href: "/history", label: "History", match: (p: string) => p.startsWith("/history") },
  { href: "/datasets", label: "Datasets", match: (p: string) => p.startsWith("/datasets") },
  { href: "/templates", label: "Templates", match: (p: string) => p.startsWith("/templates") },
];


function SettingsIcon() {
  return (
    <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

function BellIcon() {
  return (
    <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { setQuery } = useResearchRun();

  function handleNewSession() {
    setQuery("");
    router.push("/");
  }

  return (
    <div className="flex min-h-screen flex-col">
      {/* ── Top Navigation ── */}
      <header className="sticky top-0 z-50 border-b border-[#e5e2d8] bg-[#fffcf9]/97 backdrop-blur-xl">
        <div className="flex h-14 items-center gap-1 px-5 sm:px-7">
          {/* Logo */}
          <Link href="/" className="mr-5 shrink-0 font-heading text-[15px] font-extrabold tracking-tight text-clay-text hover:opacity-80">
            Clay Lab Console
          </Link>

          {/* Nav tabs */}
          <nav className="flex items-end gap-0.5 self-stretch" aria-label="Primary">
            {TOP_NAV.map((item) => {
              const active = item.match(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={[
                    "relative flex h-full items-center px-3.5 pb-px text-sm font-medium transition-colors",
                    active
                      ? "text-clay-primary after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[2px] after:rounded-full after:bg-clay-primary"
                      : "text-clay-muted hover:text-clay-text",
                  ].join(" ")}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right cluster */}
          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              aria-label="Settings"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-clay-muted transition-colors hover:bg-clay-recessed hover:text-clay-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay-primary/50"
            >
              <SettingsIcon />
            </button>
            <button
              type="button"
              aria-label="Notifications"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-clay-muted transition-colors hover:bg-clay-recessed hover:text-clay-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay-primary/50"
            >
              <BellIcon />
            </button>
            <button
              type="button"
              onClick={handleNewSession}
              className="ml-2 inline-flex h-9 items-center gap-1.5 rounded-lg bg-gradient-to-br from-[#c45c23] via-[#a83300] to-[#852800] px-4 text-sm font-semibold text-white shadow-[0_4px_0_rgb(138_41_0/_0.45),0_6px_14px_-4px_rgb(168_51_0/_0.38)] transition-all hover:brightness-105 active:scale-95 active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay-primary focus-visible:ring-offset-1"
            >
              <PlusIcon />
              New Session
            </button>
          </div>
        </div>
      </header>

      {/* ── Page content ── */}
      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        {children}
      </main>

      {/* ── Footer ── */}
      <footer className="border-t border-[#e5e2d8] bg-[#fffcf9]/95 px-6 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] text-clay-muted">
          <span className="font-mono font-medium uppercase tracking-wider">© 2026 Clay Lab AI. Built for researchers.</span>
          {/* Placeholder hash links until dedicated routes exist */}
          <nav className="flex items-center gap-4" aria-label="Footer">
            <a href="/#terms" className="hover:text-clay-text">
              Terms of Service
            </a>
            <a href="/#privacy" className="hover:text-clay-text">
              Privacy Policy
            </a>
            <a href="/#api-docs" className="hover:text-clay-text">
              API Docs
            </a>
            <a href="/#github" className="hover:text-clay-text">
              GitHub
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
