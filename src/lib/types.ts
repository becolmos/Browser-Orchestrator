/**
 * Core domain types for the Browser Orchestrator.
 * All state transitions are driven by these types.
 */

// ─── Instance lifecycle states ────────────────────────────────────────────────

export type InstanceStatus =
  | "idle"       // Created but not yet started
  | "running"    // Actively refreshing
  | "paused"     // Temporarily halted by user
  | "failed"     // Exceeded max retries
  | "completed"; // TTL expired, lifecycle finished

// ─── Log levels ───────────────────────────────────────────────────────────────

export type LogLevel = "info" | "warn" | "error" | "debug";

export interface LogEntry {
  id: string;
  timestamp: number;
  level: LogLevel;
  instanceId: string | null; // null = system-level log
  message: string;
}

// ─── Per-instance metrics ─────────────────────────────────────────────────────

export interface InstanceMetrics {
  refreshCount: number;
  errorCount: number;
  lastRefreshAt: number | null;
  startedAt: number | null;
  completedAt: number | null;
}

// ─── Instance model ───────────────────────────────────────────────────────────

export interface BrowserInstance {
  id: string;
  index: number;          // 1-based display index
  url: string;            // Resolved URL (variables already substituted)
  status: InstanceStatus;
  metrics: InstanceMetrics;
  retryCount: number;
  timerId: ReturnType<typeof setInterval> | null; // internal, not serialised
}

// ─── Orchestrator configuration ───────────────────────────────────────────────

export interface OrchestratorConfig {
  /** URL template – use {i} for 1-based instance index */
  urlTemplate: string;
  /** Number of browser instances to spawn */
  instanceCount: number;
  /** Refresh interval in seconds (min 5) */
  refreshIntervalSec: number;
  /** Time-to-live per instance in seconds (0 = unlimited) */
  ttlSec: number;
  /** Maximum consecutive retries before marking instance as failed */
  maxRetries: number;
  /** Dry-run mode: simulate without opening real windows */
  dryRun: boolean;
  /** Stagger delay between instance starts in milliseconds */
  staggerMs: number;
}

// ─── Aggregate system metrics ─────────────────────────────────────────────────

export interface SystemMetrics {
  totalRefreshes: number;
  totalErrors: number;
  runningCount: number;
  failedCount: number;
  completedCount: number;
  idleCount: number;
  pausedCount: number;
  uptimeSec: number;
}

// ─── Orchestrator state ───────────────────────────────────────────────────────

export type OrchestratorStatus = "idle" | "running" | "stopped";

export interface OrchestratorState {
  status: OrchestratorStatus;
  config: OrchestratorConfig;
  instances: BrowserInstance[];
  logs: LogEntry[];
  systemMetrics: SystemMetrics;
  startedAt: number | null;
}

// ─── Config validation ────────────────────────────────────────────────────────

export interface ValidationError {
  field: keyof OrchestratorConfig;
  message: string;
}

export function validateConfig(config: OrchestratorConfig): ValidationError[] {
  const errors: ValidationError[] = [];

  if (!config.urlTemplate.trim()) {
    errors.push({ field: "urlTemplate", message: "URL template is required." });
  } else {
    try {
      // Validate by substituting {i} with a test value
      const testUrl = config.urlTemplate.replace(/\{i\}/g, "1");
      new URL(testUrl);
    } catch {
      errors.push({
        field: "urlTemplate",
        message: "Must be a valid URL. Use {i} as a placeholder.",
      });
    }
  }

  if (config.instanceCount < 1 || config.instanceCount > 50) {
    errors.push({
      field: "instanceCount",
      message: "Instance count must be between 1 and 50.",
    });
  }

  if (config.refreshIntervalSec < 5) {
    errors.push({
      field: "refreshIntervalSec",
      message: "Refresh interval must be at least 5 seconds.",
    });
  }

  if (config.ttlSec < 0) {
    errors.push({ field: "ttlSec", message: "TTL cannot be negative." });
  }

  if (config.maxRetries < 0 || config.maxRetries > 20) {
    errors.push({
      field: "maxRetries",
      message: "Max retries must be between 0 and 20.",
    });
  }

  if (config.staggerMs < 0 || config.staggerMs > 10000) {
    errors.push({
      field: "staggerMs",
      message: "Stagger delay must be between 0 and 10 000 ms.",
    });
  }

  return errors;
}

// ─── Utility ──────────────────────────────────────────────────────────────────

export function resolveUrl(template: string, index: number): string {
  return template.replace(/\{i\}/g, String(index));
}

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export const DEFAULT_CONFIG: OrchestratorConfig = {
  urlTemplate: "https://example.com?session={i}",
  instanceCount: 3,
  refreshIntervalSec: 30,
  ttlSec: 0,
  maxRetries: 3,
  dryRun: false,
  staggerMs: 500,
};
