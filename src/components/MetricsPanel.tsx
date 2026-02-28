/**
 * MetricsPanel
 *
 * Real-time aggregate dashboard showing system-wide health at a glance.
 * Uses a 1-second uptime ticker to keep the display live.
 */

"use client";

import { useEffect } from "react";
import { useOrchestratorStore } from "@/lib/store";

// ─── Uptime formatter ─────────────────────────────────────────────────────────

function formatUptime(sec: number): string {
  if (sec < 60) return `${sec}s`;
  if (sec < 3600) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}m ${s}s`;
  }
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return `${h}h ${m}m`;
}

// ─── Stat card ────────────────────────────────────────────────────────────────

function StatCard({
  label,
  value,
  sub,
  color,
}: {
  label: string;
  value: string | number;
  sub?: string;
  color?: "emerald" | "red" | "amber" | "sky" | "indigo" | "neutral";
}) {
  const colorMap = {
    emerald: "text-emerald-400",
    red: "text-red-400",
    amber: "text-amber-400",
    sky: "text-sky-400",
    indigo: "text-indigo-400",
    neutral: "text-neutral-300",
  };

  const valueClass = colorMap[color ?? "neutral"];

  return (
    <div className="flex flex-col rounded-xl border border-neutral-800 bg-neutral-900 p-4">
      <span className="text-xs font-semibold uppercase tracking-widest text-neutral-500">
        {label}
      </span>
      <span className={`mt-2 text-2xl font-bold tabular-nums ${valueClass}`}>
        {value}
      </span>
      {sub && (
        <span className="mt-1 text-xs text-neutral-600">{sub}</span>
      )}
    </div>
  );
}

// ─── Progress bar ─────────────────────────────────────────────────────────────

function ProgressBar({
  running,
  paused,
  failed,
  completed,
  total,
}: {
  running: number;
  paused: number;
  failed: number;
  completed: number;
  total: number;
}) {
  if (total === 0) return null;

  const pct = (n: number) => `${((n / total) * 100).toFixed(1)}%`;

  return (
    <div className="rounded-xl border border-neutral-800 bg-neutral-900 p-4">
      <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-neutral-500">
        Instance Distribution
      </p>
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-neutral-800">
        {running > 0 && (
          <div
            className="bg-emerald-500 transition-all"
            style={{ width: pct(running) }}
            title={`Running: ${running}`}
          />
        )}
        {paused > 0 && (
          <div
            className="bg-amber-500 transition-all"
            style={{ width: pct(paused) }}
            title={`Paused: ${paused}`}
          />
        )}
        {failed > 0 && (
          <div
            className="bg-red-500 transition-all"
            style={{ width: pct(failed) }}
            title={`Failed: ${failed}`}
          />
        )}
        {completed > 0 && (
          <div
            className="bg-sky-500 transition-all"
            style={{ width: pct(completed) }}
            title={`Completed: ${completed}`}
          />
        )}
      </div>
      <div className="mt-2 flex flex-wrap gap-3 text-xs text-neutral-500">
        {running > 0 && (
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Running {running}
          </span>
        )}
        {paused > 0 && (
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            Paused {paused}
          </span>
        )}
        {failed > 0 && (
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-red-500" />
            Failed {failed}
          </span>
        )}
        {completed > 0 && (
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-sky-500" />
            Completed {completed}
          </span>
        )}
      </div>
    </div>
  );
}

// ─── MetricsPanel ─────────────────────────────────────────────────────────────

export function MetricsPanel() {
  const { systemMetrics, status, instances, tickUptime } =
    useOrchestratorStore();

  // Drive the uptime counter every second while running
  useEffect(() => {
    if (status !== "running") return;
    const id = setInterval(tickUptime, 1000);
    return () => clearInterval(id);
  }, [status, tickUptime]);

  const {
    totalRefreshes,
    totalErrors,
    runningCount,
    failedCount,
    completedCount,
    pausedCount,
    uptimeSec,
  } = systemMetrics;

  const total = instances.length;
  const errorRate =
    totalRefreshes > 0
      ? `${((totalErrors / totalRefreshes) * 100).toFixed(1)}%`
      : "—";

  return (
    <section className="rounded-xl border border-neutral-800 bg-neutral-900/50 p-6">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-neutral-100">
            System Metrics
          </h2>
          <p className="mt-0.5 text-xs text-neutral-500">
            Aggregate real-time statistics
          </p>
        </div>
        {status === "running" && (
          <span className="flex items-center gap-1.5 text-xs text-emerald-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Live
          </span>
        )}
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard
          label="Uptime"
          value={formatUptime(uptimeSec)}
          color="indigo"
        />
        <StatCard
          label="Total Refreshes"
          value={totalRefreshes}
          color="emerald"
        />
        <StatCard
          label="Total Errors"
          value={totalErrors}
          color={totalErrors > 0 ? "red" : "neutral"}
        />
        <StatCard
          label="Error Rate"
          value={errorRate}
          color={totalErrors > 0 ? "amber" : "neutral"}
        />
        <StatCard
          label="Running"
          value={runningCount}
          sub={`of ${total}`}
          color="emerald"
        />
        <StatCard
          label="Failed"
          value={failedCount}
          color={failedCount > 0 ? "red" : "neutral"}
        />
      </div>

      {/* Distribution bar */}
      {total > 0 && (
        <div className="mt-4">
          <ProgressBar
            running={runningCount}
            paused={pausedCount}
            failed={failedCount}
            completed={completedCount}
            total={total}
          />
        </div>
      )}
    </section>
  );
}
