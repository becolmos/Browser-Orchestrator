/**
 * ConfigPanel
 *
 * Allows the user to configure the orchestrator before starting a session.
 * Validates inputs inline and prevents starting with invalid configuration.
 * Disabled while the orchestrator is running.
 */

"use client";

import { useState } from "react";
import { useOrchestratorStore } from "@/lib/store";
import { validateConfig, type OrchestratorConfig } from "@/lib/types";

// ─── Field wrapper ────────────────────────────────────────────────────────────

function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-semibold uppercase tracking-widest text-neutral-400">
        {label}
      </label>
      {children}
      {hint && !error && (
        <p className="text-xs text-neutral-500">{hint}</p>
      )}
      {error && (
        <p className="text-xs text-red-400 font-medium">{error}</p>
      )}
    </div>
  );
}

// ─── Input primitives ─────────────────────────────────────────────────────────

const inputBase =
  "w-full rounded-md border border-neutral-700 bg-neutral-800 px-3 py-2 text-sm text-neutral-100 placeholder-neutral-500 outline-none transition focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed";

function TextInput({
  value,
  onChange,
  placeholder,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  return (
    <input
      type="text"
      className={inputBase}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      disabled={disabled}
    />
  );
}

function NumberInput({
  value,
  onChange,
  min,
  max,
  disabled,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
}) {
  return (
    <input
      type="number"
      className={inputBase}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      min={min}
      max={max}
      disabled={disabled}
    />
  );
}

// ─── Toggle ───────────────────────────────────────────────────────────────────

function Toggle({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`
        relative inline-flex h-6 w-11 items-center rounded-full transition
        focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 focus:ring-offset-neutral-900
        disabled:opacity-40 disabled:cursor-not-allowed
        ${checked ? "bg-indigo-600" : "bg-neutral-700"}
      `}
    >
      <span
        className={`
          inline-block h-4 w-4 transform rounded-full bg-white shadow transition
          ${checked ? "translate-x-6" : "translate-x-1"}
        `}
      />
      <span className="sr-only">{label}</span>
    </button>
  );
}

// ─── ConfigPanel ──────────────────────────────────────────────────────────────

export function ConfigPanel() {
  const { config, status, updateConfig, startOrchestrator, stopOrchestrator } =
    useOrchestratorStore();

  const isRunning = status === "running";
  const [touched, setTouched] = useState(false);

  const errors = touched ? validateConfig(config) : [];
  const errorMap = Object.fromEntries(errors.map((e) => [e.field, e.message]));

  function handleStart() {
    setTouched(true);
    const errs = validateConfig(config);
    if (errs.length > 0) return;
    startOrchestrator();
  }

  function patch<K extends keyof OrchestratorConfig>(
    key: K,
    value: OrchestratorConfig[K]
  ) {
    updateConfig({ [key]: value });
  }

  return (
    <section className="rounded-xl border border-neutral-800 bg-neutral-900 p-6">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-neutral-100">
            Configuration
          </h2>
          <p className="mt-0.5 text-xs text-neutral-500">
            Set up your orchestration session
          </p>
        </div>

        {/* Status badge */}
        <span
          className={`
            rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wider
            ${
              status === "running"
                ? "bg-emerald-900/60 text-emerald-400 ring-1 ring-emerald-700"
                : status === "stopped"
                ? "bg-neutral-800 text-neutral-400 ring-1 ring-neutral-700"
                : "bg-neutral-800 text-neutral-500 ring-1 ring-neutral-700"
            }
          `}
        >
          {status}
        </span>
      </div>

      {/* Fields */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        {/* URL Template */}
        <div className="sm:col-span-2">
          <Field
            label="URL Template"
            hint="Use {i} as a placeholder for the instance index (1-based)."
            error={errorMap.urlTemplate}
          >
            <TextInput
              value={config.urlTemplate}
              onChange={(v) => patch("urlTemplate", v)}
              placeholder="https://example.com?session={i}"
              disabled={isRunning}
            />
          </Field>
        </div>

        {/* Instance Count */}
        <Field
          label="Instance Count"
          hint="Number of browser windows to open (1–50)."
          error={errorMap.instanceCount}
        >
          <NumberInput
            value={config.instanceCount}
            onChange={(v) => patch("instanceCount", v)}
            min={1}
            max={50}
            disabled={isRunning}
          />
        </Field>

        {/* Refresh Interval */}
        <Field
          label="Refresh Interval (s)"
          hint="Seconds between each refresh (min 5)."
          error={errorMap.refreshIntervalSec}
        >
          <NumberInput
            value={config.refreshIntervalSec}
            onChange={(v) => patch("refreshIntervalSec", v)}
            min={5}
            disabled={isRunning}
          />
        </Field>

        {/* TTL */}
        <Field
          label="TTL per Instance (s)"
          hint="0 = unlimited. Instance stops after this many seconds."
          error={errorMap.ttlSec}
        >
          <NumberInput
            value={config.ttlSec}
            onChange={(v) => patch("ttlSec", v)}
            min={0}
            disabled={isRunning}
          />
        </Field>

        {/* Max Retries */}
        <Field
          label="Max Retries"
          hint="Consecutive failures before marking instance as failed."
          error={errorMap.maxRetries}
        >
          <NumberInput
            value={config.maxRetries}
            onChange={(v) => patch("maxRetries", v)}
            min={0}
            max={20}
            disabled={isRunning}
          />
        </Field>

        {/* Stagger */}
        <Field
          label="Stagger Delay (ms)"
          hint="Delay between starting each instance (0–10 000 ms)."
          error={errorMap.staggerMs}
        >
          <NumberInput
            value={config.staggerMs}
            onChange={(v) => patch("staggerMs", v)}
            min={0}
            max={10000}
            disabled={isRunning}
          />
        </Field>

        {/* Dry Run */}
        <Field
          label="Dry Run"
          hint="Simulate without opening real browser windows."
        >
          <div className="flex items-center gap-3 pt-1">
            <Toggle
              checked={config.dryRun}
              onChange={(v) => patch("dryRun", v)}
              label="Dry Run"
              disabled={isRunning}
            />
            <span className="text-sm text-neutral-400">
              {config.dryRun ? "Enabled – no windows will open" : "Disabled"}
            </span>
          </div>
        </Field>
      </div>

      {/* Validation summary */}
      {touched && errors.length > 0 && (
        <div className="mt-4 rounded-lg border border-red-800/60 bg-red-950/30 px-4 py-3">
          <p className="text-xs font-semibold text-red-400">
            Please fix {errors.length} error{errors.length > 1 ? "s" : ""} before starting.
          </p>
        </div>
      )}

      {/* Actions */}
      <div className="mt-6 flex gap-3">
        {!isRunning ? (
          <button
            onClick={handleStart}
            className="
              flex-1 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white
              transition hover:bg-indigo-500 active:scale-[0.98]
              focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 focus:ring-offset-neutral-900
            "
          >
            Start Session
          </button>
        ) : (
          <button
            onClick={stopOrchestrator}
            className="
              flex-1 rounded-lg bg-red-700 px-4 py-2.5 text-sm font-semibold text-white
              transition hover:bg-red-600 active:scale-[0.98]
              focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 focus:ring-offset-neutral-900
            "
          >
            Stop Session
          </button>
        )}
      </div>
    </section>
  );
}
