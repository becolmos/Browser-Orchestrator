/**
 * Orchestrator Engine
 *
 * Deterministic state machine that manages the full lifecycle of every
 * BrowserInstance. It is intentionally framework-agnostic: it receives a
 * `dispatch` callback from the Zustand store and calls it whenever state
 * needs to change. This keeps side-effects isolated and testable.
 *
 * Responsibilities:
 *  - Spawn instances with configurable stagger
 *  - Schedule periodic refresh ticks
 *  - Enforce TTL expiry
 *  - Handle retries and failure promotion
 *  - Emit structured log entries
 *  - Tear down cleanly on stop
 */

import type {
  BrowserInstance,
  InstanceMetrics,
  InstanceStatus,
  LogEntry,
  LogLevel,
  OrchestratorConfig,
} from "./types";
import { generateId, resolveUrl } from "./types";

// ─── Dispatch contract ────────────────────────────────────────────────────────

export type OrchestratorAction =
  | { type: "INSTANCE_STARTED"; instanceId: string; timerId: ReturnType<typeof setInterval> }
  | { type: "INSTANCE_REFRESHED"; instanceId: string; at: number }
  | { type: "INSTANCE_RETRY"; instanceId: string }
  | { type: "INSTANCE_FAILED"; instanceId: string }
  | { type: "INSTANCE_COMPLETED"; instanceId: string; at: number }
  | { type: "INSTANCE_PAUSED"; instanceId: string }
  | { type: "INSTANCE_RESUMED"; instanceId: string }
  | { type: "LOG"; entry: LogEntry };

export type DispatchFn = (action: OrchestratorAction) => void;

// ─── Internal per-instance runtime ───────────────────────────────────────────

interface InstanceRuntime {
  timerId: ReturnType<typeof setInterval>;
  ttlTimeoutId: ReturnType<typeof setTimeout> | null;
  retryCount: number;
  status: InstanceStatus;
}

// ─── Orchestrator class ───────────────────────────────────────────────────────

export class Orchestrator {
  private runtimes = new Map<string, InstanceRuntime>();
  private staggerTimeouts: ReturnType<typeof setTimeout>[] = [];
  private dispatch: DispatchFn;
  private config: OrchestratorConfig;

  constructor(config: OrchestratorConfig, dispatch: DispatchFn) {
    this.config = config;
    this.dispatch = dispatch;
  }

  // ─── Public API ─────────────────────────────────────────────────────────────

  /**
   * Start all instances with optional stagger delay between each.
   */
  start(instances: BrowserInstance[]): void {
    this.log(null, "info", `Orchestrator starting ${instances.length} instance(s).`);

    instances.forEach((instance, idx) => {
      const delay = idx * this.config.staggerMs;
      const t = setTimeout(() => {
        this.startInstance(instance);
      }, delay);
      this.staggerTimeouts.push(t);
    });
  }

  /**
   * Gracefully stop all instances and clear all timers.
   */
  stop(): void {
    this.log(null, "info", "Orchestrator stopping all instances.");

    // Cancel pending stagger starts
    this.staggerTimeouts.forEach(clearTimeout);
    this.staggerTimeouts = [];

    // Tear down each running instance
    for (const [instanceId, runtime] of this.runtimes.entries()) {
      this.teardown(instanceId, runtime);
    }
    this.runtimes.clear();
  }

  /**
   * Pause a single instance (keeps timer alive but skips refresh action).
   */
  pause(instanceId: string): void {
    const runtime = this.runtimes.get(instanceId);
    if (!runtime || runtime.status !== "running") return;
    runtime.status = "paused";
    this.dispatch({ type: "INSTANCE_PAUSED", instanceId });
    this.log(instanceId, "info", `Instance #${instanceId} paused.`);
  }

  /**
   * Resume a paused instance.
   */
  resume(instanceId: string): void {
    const runtime = this.runtimes.get(instanceId);
    if (!runtime || runtime.status !== "paused") return;
    runtime.status = "running";
    this.dispatch({ type: "INSTANCE_RESUMED", instanceId });
    this.log(instanceId, "info", `Instance #${instanceId} resumed.`);
  }

  // ─── Private: instance lifecycle ────────────────────────────────────────────

  private startInstance(instance: BrowserInstance): void {
    const { id, url, index } = instance;

    // Open the browser window (no-op in dry-run)
    if (!this.config.dryRun) {
      this.openWindow(url);
    }

    // Schedule periodic refresh
    const intervalMs = this.config.refreshIntervalSec * 1000;
    const timerId = setInterval(() => {
      this.tick(id);
    }, intervalMs);

    // Schedule TTL expiry if configured
    let ttlTimeoutId: ReturnType<typeof setTimeout> | null = null;
    if (this.config.ttlSec > 0) {
      ttlTimeoutId = setTimeout(() => {
        this.completeInstance(id);
      }, this.config.ttlSec * 1000);
    }

    const runtime: InstanceRuntime = {
      timerId,
      ttlTimeoutId,
      retryCount: 0,
      status: "running",
    };

    this.runtimes.set(id, runtime);
    this.dispatch({ type: "INSTANCE_STARTED", instanceId: id, timerId });
    this.log(
      id,
      "info",
      `Instance #${index} started → ${this.config.dryRun ? "[DRY-RUN] " : ""}${url}`
    );
  }

  /**
   * Called on every refresh tick for a given instance.
   */
  private tick(instanceId: string): void {
    const runtime = this.runtimes.get(instanceId);
    if (!runtime) return;

    // Skip tick if paused or already terminal
    if (runtime.status === "paused") return;
    if (runtime.status === "failed" || runtime.status === "completed") {
      this.teardown(instanceId, runtime);
      return;
    }

    try {
      this.performRefresh(instanceId);
      runtime.retryCount = 0; // reset on success
      this.dispatch({ type: "INSTANCE_REFRESHED", instanceId, at: Date.now() });
      this.log(instanceId, "debug", `Instance refreshed.`);
    } catch (err) {
      this.handleRefreshError(instanceId, runtime, err);
    }
  }

  /**
   * Simulate or execute the actual refresh action.
   * In a real browser-extension context this would call the extension API.
   * Here we model it as a potentially-failing operation.
   */
  private performRefresh(instanceId: string): void {
    // Simulate occasional transient errors in non-dry-run mode (5% chance)
    // This makes the retry/failure logic observable during development.
    if (!this.config.dryRun && Math.random() < 0.05) {
      throw new Error(`Transient network error on instance ${instanceId}`);
    }
    // In production this would call: window.open(url) or postMessage to tab
  }

  private handleRefreshError(
    instanceId: string,
    runtime: InstanceRuntime,
    err: unknown
  ): void {
    runtime.retryCount += 1;
    const msg = err instanceof Error ? err.message : String(err);

    if (runtime.retryCount >= this.config.maxRetries) {
      this.log(
        instanceId,
        "error",
        `Instance failed after ${runtime.retryCount} retries: ${msg}`
      );
      runtime.status = "failed";
      this.dispatch({ type: "INSTANCE_FAILED", instanceId });
      this.teardown(instanceId, runtime);
    } else {
      this.log(
        instanceId,
        "warn",
        `Retry ${runtime.retryCount}/${this.config.maxRetries}: ${msg}`
      );
      this.dispatch({ type: "INSTANCE_RETRY", instanceId });
    }
  }

  private completeInstance(instanceId: string): void {
    const runtime = this.runtimes.get(instanceId);
    if (!runtime) return;
    runtime.status = "completed";
    this.dispatch({ type: "INSTANCE_COMPLETED", instanceId, at: Date.now() });
    this.log(instanceId, "info", `Instance TTL expired – completed.`);
    this.teardown(instanceId, runtime);
  }

  // ─── Private: cleanup ───────────────────────────────────────────────────────

  private teardown(instanceId: string, runtime: InstanceRuntime): void {
    clearInterval(runtime.timerId);
    if (runtime.ttlTimeoutId !== null) {
      clearTimeout(runtime.ttlTimeoutId);
    }
    this.runtimes.delete(instanceId);
  }

  // ─── Private: browser window ────────────────────────────────────────────────

  private openWindow(url: string): void {
    if (typeof window !== "undefined") {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  }

  // ─── Private: logging ────────────────────────────────────────────────────────

  private log(instanceId: string | null, level: LogLevel, message: string): void {
    const entry: LogEntry = {
      id: generateId(),
      timestamp: Date.now(),
      level,
      instanceId,
      message,
    };
    this.dispatch({ type: "LOG", entry });
  }
}

// ─── Factory ──────────────────────────────────────────────────────────────────

/**
 * Build the initial BrowserInstance array from config.
 * Instances start in "idle" state; the orchestrator transitions them.
 */
export function buildInstances(config: OrchestratorConfig): BrowserInstance[] {
  const defaultMetrics = (): InstanceMetrics => ({
    refreshCount: 0,
    errorCount: 0,
    lastRefreshAt: null,
    startedAt: null,
    completedAt: null,
  });

  return Array.from({ length: config.instanceCount }, (_, i) => {
    const index = i + 1;
    return {
      id: generateId(),
      index,
      url: resolveUrl(config.urlTemplate, index),
      status: "idle" as InstanceStatus,
      metrics: defaultMetrics(),
      retryCount: 0,
      timerId: null,
    };
  });
}
