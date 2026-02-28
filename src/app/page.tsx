/**
 * Home page – Browser Orchestrator SPA
 *
 * Layout:
 *  ┌─────────────────────────────────────────────────────┐
 *  │  Header (title + tagline)                           │
 *  ├──────────────────────┬──────────────────────────────┤
 *  │  ConfigPanel (left)  │  MetricsPanel (right, full)  │
 *  ├──────────────────────┴──────────────────────────────┤
 *  │  InstanceGrid (full width)                          │
 *  ├─────────────────────────────────────────────────────┤
 *  │  LogPanel (full width)                              │
 *  └─────────────────────────────────────────────────────┘
 */

import { ConfigPanel } from "@/components/ConfigPanel";
import { MetricsPanel } from "@/components/MetricsPanel";
import { InstanceGrid } from "@/components/InstanceGrid";
import { LogPanel } from "@/components/LogPanel";

export default function Home() {
  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100">
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <header className="border-b border-neutral-800 bg-neutral-900/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="mx-auto max-w-screen-xl px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {/* Logo mark */}
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600">
                <svg
                  className="h-4 w-4 text-white"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z"
                  />
                </svg>
              </div>
              <div>
                <h1 className="text-sm font-bold tracking-tight text-neutral-100">
                  Browser Orchestrator
                </h1>
                <p className="text-xs text-neutral-500">
                  Autonomous multi-instance management
                </p>
              </div>
            </div>

            {/* Version tag */}
            <span className="hidden rounded-full border border-neutral-700 px-2.5 py-0.5 text-xs text-neutral-500 sm:inline-block">
              v1.0.0
            </span>
          </div>
        </div>
      </header>

      {/* ── Main content ────────────────────────────────────────────────────── */}
      <main className="mx-auto max-w-screen-xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6">
          {/* Row 1: Config + Metrics */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[380px_1fr]">
            <ConfigPanel />
            <MetricsPanel />
          </div>

          {/* Row 2: Instance grid */}
          <InstanceGrid />

          {/* Row 3: Log panel */}
          <LogPanel />
        </div>
      </main>

      {/* ── Footer ─────────────────────────────────────────────────────────── */}
      <footer className="border-t border-neutral-800 py-6">
        <div className="mx-auto max-w-screen-xl px-4 sm:px-6 lg:px-8">
          <p className="text-center text-xs text-neutral-600">
            Browser Orchestrator · Built for production · All timers cleared on
            session stop
          </p>
        </div>
      </footer>
    </div>
  );
}
