/**
 * Zustand Store – single source of truth for the entire application.
 *
 * Design decisions:
 *  - All mutations go through explicit actions (no direct state mutation).
 *  - The Orchestrator instance lives outside React state to avoid
 *    serialisation issues with timers/closures.
 *  - Logs are capped at MAX_LOGS to prevent unbounded memory growth.
 *  - System metrics are derived on every relevant mutation.
 */

"use client";

import { create } from "zustand";
import {
  Orchestrator,
  buildInstances,
  type OrchestratorAction,
} from "./orchestrator";
import {
  DEFAULT_CONFIG,
  generateId,
  type BrowserInstance,
  type LogEntry,
  type OrchestratorConfig,
  type OrchestratorState,
  type OrchestratorStatus,
  type SystemMetrics,
} from "./types";

// ─── Constants ────────────────────────────────────────────────────────────────

const MAX_LOGS = 500;

// ─── Store shape ──────────────────────────────────────────────────────────────

interface StoreActions {
  // Config
  updateConfig: (patch: Partial<OrchestratorConfig>) => void;

  // Lifecycle
  startOrchestrator: () => void;
  stopOrchestrator: () => void;

  // Per-instance controls
  pauseInstance: (instanceId: string) => void;
  resumeInstance: (instanceId: string) => void;

  // Log management
  clearLogs: () => void;

  // Uptime ticker (called by a UI-level interval)
  tickUptime: () => void;
}

export type OrchestratorStore = OrchestratorState & StoreActions;

// ─── Singleton orchestrator reference ────────────────────────────────────────

let orchestratorRef: Orchestrator | null = null;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function deriveSystemMetrics(
  instances: BrowserInstance[],
  uptimeSec: number
): SystemMetrics {
  return {
    totalRefreshes: instances.reduce((s, i) => s + i.metrics.refreshCount, 0),
    totalErrors: instances.reduce((s, i) => s + i.metrics.errorCount, 0),
    runningCount: instances.filter((i) => i.status === "running").length,
    failedCount: instances.filter((i) => i.status === "failed").length,
    completedCount: instances.filter((i) => i.status === "completed").length,
    idleCount: instances.filter((i) => i.status === "idle").length,
    pausedCount: instances.filter((i) => i.status === "paused").length,
    uptimeSec,
  };
}

function appendLog(logs: LogEntry[], entry: LogEntry): LogEntry[] {
  const next = [entry, ...logs];
  return next.length > MAX_LOGS ? next.slice(0, MAX_LOGS) : next;
}

function systemLog(message: string): LogEntry {
  return {
    id: generateId(),
    timestamp: Date.now(),
    level: "info",
    instanceId: null,
    message,
  };
}

// ─── Store ────────────────────────────────────────────────────────────────────

export const useOrchestratorStore = create<OrchestratorStore>((set, get) => ({
  // ── Initial state ──────────────────────────────────────────────────────────
  status: "idle" as OrchestratorStatus,
  config: DEFAULT_CONFIG,
  instances: [],
  logs: [],
  systemMetrics: deriveSystemMetrics([], 0),
  startedAt: null,

  // ── Config ─────────────────────────────────────────────────────────────────
  updateConfig: (patch) => {
    set((s) => ({ config: { ...s.config, ...patch } }));
  },

  // ── Lifecycle ──────────────────────────────────────────────────────────────
  startOrchestrator: () => {
    const { config, status } = get();
    if (status === "running") return;

    const instances = buildInstances(config);
    const now = Date.now();

    // Dispatch handler – bridges orchestrator events into Zustand state
    const dispatch = (action: OrchestratorAction) => {
      set((s) => {
        switch (action.type) {
          case "INSTANCE_STARTED": {
            const instances = s.instances.map((inst) =>
              inst.id === action.instanceId
                ? {
                    ...inst,
                    status: "running" as const,
                    timerId: action.timerId,
                    metrics: {
                      ...inst.metrics,
                      startedAt: Date.now(),
                    },
                  }
                : inst
            );
            return {
              instances,
              systemMetrics: deriveSystemMetrics(instances, s.systemMetrics.uptimeSec),
            };
          }

          case "INSTANCE_REFRESHED": {
            const instances = s.instances.map((inst) =>
              inst.id === action.instanceId
                ? {
                    ...inst,
                    retryCount: 0,
                    metrics: {
                      ...inst.metrics,
                      refreshCount: inst.metrics.refreshCount + 1,
                      lastRefreshAt: action.at,
                    },
                  }
                : inst
            );
            return {
              instances,
              systemMetrics: deriveSystemMetrics(instances, s.systemMetrics.uptimeSec),
            };
          }

          case "INSTANCE_RETRY": {
            const instances = s.instances.map((inst) =>
              inst.id === action.instanceId
                ? {
                    ...inst,
                    retryCount: inst.retryCount + 1,
                    metrics: {
                      ...inst.metrics,
                      errorCount: inst.metrics.errorCount + 1,
                    },
                  }
                : inst
            );
            return {
              instances,
              systemMetrics: deriveSystemMetrics(instances, s.systemMetrics.uptimeSec),
            };
          }

          case "INSTANCE_FAILED": {
            const instances = s.instances.map((inst) =>
              inst.id === action.instanceId
                ? { ...inst, status: "failed" as const }
                : inst
            );
            return {
              instances,
              systemMetrics: deriveSystemMetrics(instances, s.systemMetrics.uptimeSec),
            };
          }

          case "INSTANCE_COMPLETED": {
            const instances = s.instances.map((inst) =>
              inst.id === action.instanceId
                ? {
                    ...inst,
                    status: "completed" as const,
                    metrics: { ...inst.metrics, completedAt: action.at },
                  }
                : inst
            );
            return {
              instances,
              systemMetrics: deriveSystemMetrics(instances, s.systemMetrics.uptimeSec),
            };
          }

          case "INSTANCE_PAUSED": {
            const instances = s.instances.map((inst) =>
              inst.id === action.instanceId
                ? { ...inst, status: "paused" as const }
                : inst
            );
            return {
              instances,
              systemMetrics: deriveSystemMetrics(instances, s.systemMetrics.uptimeSec),
            };
          }

          case "INSTANCE_RESUMED": {
            const instances = s.instances.map((inst) =>
              inst.id === action.instanceId
                ? { ...inst, status: "running" as const }
                : inst
            );
            return {
              instances,
              systemMetrics: deriveSystemMetrics(instances, s.systemMetrics.uptimeSec),
            };
          }

          case "LOG": {
            return { logs: appendLog(s.logs, action.entry) };
          }

          default:
            return {};
        }
      });
    };

    orchestratorRef = new Orchestrator(config, dispatch);

    set({
      status: "running",
      instances,
      startedAt: now,
      logs: [systemLog(`Session started – ${instances.length} instance(s) configured.`)],
      systemMetrics: deriveSystemMetrics(instances, 0),
    });

    orchestratorRef.start(instances);
  },

  stopOrchestrator: () => {
    if (orchestratorRef) {
      orchestratorRef.stop();
      orchestratorRef = null;
    }

    set((s) => {
      const stoppedInstances = s.instances.map((inst) =>
        inst.status === "running" || inst.status === "paused"
          ? { ...inst, status: "idle" as const }
          : inst
      );
      return {
        status: "stopped" as OrchestratorStatus,
        instances: stoppedInstances,
        startedAt: null,
        logs: appendLog(
          s.logs,
          systemLog("Session stopped by user.")
        ),
        systemMetrics: deriveSystemMetrics(stoppedInstances, 0),
      };
    });
  },

  // ── Per-instance controls ──────────────────────────────────────────────────
  pauseInstance: (instanceId) => {
    orchestratorRef?.pause(instanceId);
  },

  resumeInstance: (instanceId) => {
    orchestratorRef?.resume(instanceId);
  },

  // ── Log management ─────────────────────────────────────────────────────────
  clearLogs: () => {
    set({ logs: [] });
  },

  // ── Uptime ticker ──────────────────────────────────────────────────────────
  tickUptime: () => {
    set((s) => {
      if (s.status !== "running") return {};
      const uptimeSec = s.startedAt
        ? Math.floor((Date.now() - s.startedAt) / 1000)
        : 0;
      return {
        systemMetrics: { ...s.systemMetrics, uptimeSec },
      };
    });
  },
}));
