/**
 * InstanceCard
 *
 * Displays the state, metrics, and controls for a single BrowserInstance.
 * Uses colour-coded status badges and compact metric chips for quick scanning.
 */

"use client";

import { useOrchestratorStore } from "@/lib/store";
import type { BrowserInstance } from "@/lib/types";

// ─── Status badge ─────────────────────────────────────────────────────────────

const STATUS_STYLES: Record<BrowserInstance["status"], string> = {
  idle: "bg-neutral-800 text-neutral-400 ring-1 ring-neutral-700",
  running: "bg-emerald-900/60 text-emerald-400 ring-1 ring-emerald-700",
  paused: "bg-amber-900/60 text-amber-400 ring-1 ring-amber-700",
  failed: "bg-red-900/60 text-red-400 ring-1 ring-red-700",
  completed: "bg-sky-900/60 text-sky-400 ring-1 ring-sky-700",
};

const STATUS_DOTS: Record<BrowserInstance["status"], string> = {
  idle: "bg-neutral-500",
  running: "bg-emerald-400 animate-pulse",
  paused: "bg-amber-400",
  failed: "bg-red-400",
  completed: "bg-sky-400",
};

function StatusBadge({ status }: { status: BrowserInstance["status"] }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider ${STATUS_STYLES[status]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOTS[status]}`} />
      {status}
    </span>
  );
}

// ─── Metric chip ──────────────────────────────────────────────────────────────

function MetricChip({
  label,
  value,
  accent,
}: {
  label: string;
  value: string | number;
  accent?: "red" | "emerald";
}) {
  const accentClass =
    accent === "red"
      ? "text-red-400"
      : accent === "emerald"
      ? "text-emerald-400"
      : "text-neutral-300";

  return (
    <div className="flex flex-col items-center rounded-lg bg-neutral-800/60 px-3 py-2 min-w-[60px]">
      <span className={`text-sm font-bold tabular-nums ${accentClass}`}>
        {value}
      </span>
      <span className="mt-0.5 text-[10px] uppercase tracking-wider text-neutral-500">
        {label}
      </span>
    </div>
  );
}

// ─── Relative time helper ─────────────────────────────────────────────────────

function relativeTime(ts: number | null): string {
  if (ts === null) return "—";
  const diff = Math.floor((Date.now() - ts) / 1000);
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return `${Math.floor(diff / 3600)}h ago`;
}

// ─── InstanceCard ─────────────────────────────────────────────────────────────

interface InstanceCardProps {
  instance: BrowserInstance;
}

export function InstanceCard({ instance }: InstanceCardProps) {
  const { pauseInstance, resumeInstance } = useOrchestratorStore();
  const { id, index, url, status, metrics, retryCount } = instance;

  const canPause = status === "running";
  const canResume = status === "paused";

  return (
    <article
      className={`
        rounded-xl border bg-neutral-900 p-4 transition
        ${
          status === "failed"
            ? "border-red-800/60"
            : status === "completed"
            ? "border-sky-800/40"
            : status === "running"
            ? "border-neutral-700"
            : "border-neutral-800"
        }
      `}
    >
      {/* Header row */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-neutral-500">
              #{String(index).padStart(2, "0")}
            </span>
            <StatusBadge status={status} />
          </div>
          <p
            className="mt-1.5 truncate text-xs text-neutral-400 font-mono"
            title={url}
          >
            {url}
          </p>
        </div>

        {/* Controls */}
        <div className="flex shrink-0 gap-2">
          {canPause && (
            <button
              onClick={() => pauseInstance(id)}
              title="Pause instance"
              className="
                rounded-md border border-neutral-700 bg-neutral-800 px-2.5 py-1 text-xs
                font-medium text-neutral-300 transition hover:border-amber-600 hover:text-amber-400
                focus:outline-none focus:ring-1 focus:ring-amber-500
              "
            >
              Pause
            </button>
          )}
          {canResume && (
            <button
              onClick={() => resumeInstance(id)}
              title="Resume instance"
              className="
                rounded-md border border-neutral-700 bg-neutral-800 px-2.5 py-1 text-xs
                font-medium text-neutral-300 transition hover:border-emerald-600 hover:text-emerald-400
                focus:outline-none focus:ring-1 focus:ring-emerald-500
              "
            >
              Resume
            </button>
          )}
        </div>
      </div>

      {/* Metrics row */}
      <div className="mt-3 flex flex-wrap gap-2">
        <MetricChip
          label="Refreshes"
          value={metrics.refreshCount}
          accent="emerald"
        />
        <MetricChip
          label="Errors"
          value={metrics.errorCount}
          accent={metrics.errorCount > 0 ? "red" : undefined}
        />
        <MetricChip label="Retries" value={retryCount} />
        <MetricChip label="Last Refresh" value={relativeTime(metrics.lastRefreshAt)} />
      </div>
    </article>
  );
}
