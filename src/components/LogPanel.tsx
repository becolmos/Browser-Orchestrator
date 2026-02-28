/**
 * LogPanel
 *
 * Scrollable, filterable log viewer with colour-coded severity levels.
 * Newest entries appear at the top. Capped at 500 entries (enforced in store).
 */

"use client";

import { useState, useRef, useEffect } from "react";
import { useOrchestratorStore } from "@/lib/store";
import type { LogEntry, LogLevel } from "@/lib/types";

// ─── Level styles ─────────────────────────────────────────────────────────────

const LEVEL_STYLES: Record<LogLevel, string> = {
  debug: "text-neutral-500",
  info: "text-neutral-300",
  warn: "text-amber-400",
  error: "text-red-400",
};

const LEVEL_BADGE: Record<LogLevel, string> = {
  debug: "bg-neutral-800 text-neutral-500",
  info: "bg-neutral-800 text-neutral-400",
  warn: "bg-amber-900/40 text-amber-400",
  error: "bg-red-900/40 text-red-400",
};

// ─── Timestamp formatter ──────────────────────────────────────────────────────

function formatTs(ts: number): string {
  return new Date(ts).toLocaleTimeString("en-US", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

// ─── Log row ──────────────────────────────────────────────────────────────────

function LogRow({ entry }: { entry: LogEntry }) {
  const { timestamp, level, instanceId, message } = entry;

  return (
    <div
      className={`flex items-start gap-2 border-b border-neutral-800/50 py-1.5 px-3 text-xs font-mono ${LEVEL_STYLES[level]}`}
    >
      {/* Timestamp */}
      <span className="shrink-0 text-neutral-600 tabular-nums">
        {formatTs(timestamp)}
      </span>

      {/* Level badge */}
      <span
        className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${LEVEL_BADGE[level]}`}
      >
        {level}
      </span>

      {/* Instance tag */}
      {instanceId && (
        <span className="shrink-0 text-neutral-600">
          [{instanceId.slice(-6)}]
        </span>
      )}

      {/* Message */}
      <span className="break-all">{message}</span>
    </div>
  );
}

// ─── Filter pill ──────────────────────────────────────────────────────────────

function FilterPill({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`
        rounded-full px-3 py-1 text-xs font-semibold transition
        focus:outline-none focus:ring-1 focus:ring-indigo-500
        ${
          active
            ? "bg-indigo-600 text-white"
            : "bg-neutral-800 text-neutral-400 hover:bg-neutral-700"
        }
      `}
    >
      {label}
    </button>
  );
}

// ─── LogPanel ─────────────────────────────────────────────────────────────────

const ALL_LEVELS: LogLevel[] = ["error", "warn", "info", "debug"];

export function LogPanel() {
  const { logs, clearLogs } = useOrchestratorStore();
  const [activeLevel, setActiveLevel] = useState<LogLevel | "all">("all");
  const [autoScroll, setAutoScroll] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to top (newest) when new logs arrive
  useEffect(() => {
    if (autoScroll && containerRef.current) {
      containerRef.current.scrollTop = 0;
    }
  }, [logs.length, autoScroll]);

  const filtered =
    activeLevel === "all"
      ? logs
      : logs.filter((l) => l.level === activeLevel);

  const counts = {
    all: logs.length,
    error: logs.filter((l) => l.level === "error").length,
    warn: logs.filter((l) => l.level === "warn").length,
    info: logs.filter((l) => l.level === "info").length,
    debug: logs.filter((l) => l.level === "debug").length,
  };

  return (
    <section className="flex flex-col rounded-xl border border-neutral-800 bg-neutral-900">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-800 px-4 py-3">
        <div>
          <h2 className="text-base font-semibold text-neutral-100">
            Activity Log
          </h2>
          <p className="mt-0.5 text-xs text-neutral-500">
            {logs.length} entr{logs.length === 1 ? "y" : "ies"} · newest first
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Level filters */}
          <FilterPill
            label={`All (${counts.all})`}
            active={activeLevel === "all"}
            onClick={() => setActiveLevel("all")}
          />
          {ALL_LEVELS.map((lvl) => (
            <FilterPill
              key={lvl}
              label={`${lvl} (${counts[lvl]})`}
              active={activeLevel === lvl}
              onClick={() => setActiveLevel(lvl)}
            />
          ))}

          {/* Auto-scroll toggle */}
          <button
            onClick={() => setAutoScroll((v) => !v)}
            title="Toggle auto-scroll"
            className={`
              rounded-full px-3 py-1 text-xs font-semibold transition
              focus:outline-none focus:ring-1 focus:ring-indigo-500
              ${
                autoScroll
                  ? "bg-indigo-900/50 text-indigo-400 ring-1 ring-indigo-700"
                  : "bg-neutral-800 text-neutral-400 hover:bg-neutral-700"
              }
            `}
          >
            Auto-scroll
          </button>

          {/* Clear */}
          <button
            onClick={clearLogs}
            disabled={logs.length === 0}
            className="
              rounded-full px-3 py-1 text-xs font-semibold text-neutral-400
              bg-neutral-800 transition hover:bg-neutral-700 hover:text-red-400
              focus:outline-none focus:ring-1 focus:ring-red-500
              disabled:opacity-30 disabled:cursor-not-allowed
            "
          >
            Clear
          </button>
        </div>
      </div>

      {/* Log list */}
      <div
        ref={containerRef}
        className="h-72 overflow-y-auto overscroll-contain"
      >
        {filtered.length === 0 ? (
          <div className="flex h-full items-center justify-center text-xs text-neutral-600">
            No log entries
            {activeLevel !== "all" ? ` at level "${activeLevel}"` : ""}.
          </div>
        ) : (
          filtered.map((entry) => <LogRow key={entry.id} entry={entry} />)
        )}
      </div>
    </section>
  );
}
