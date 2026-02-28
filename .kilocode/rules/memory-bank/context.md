# Active Context: Browser Orchestrator SPA

## Current State

**Project Status**: ✅ Production-ready Browser Orchestrator SPA

The application is a fully functional, dark-mode SPA for autonomous orchestration and monitoring of multiple browser instances. Zero TypeScript errors, zero lint warnings, clean production build.

## Recently Completed

- [x] Core domain types with full validation (`src/lib/types.ts`)
- [x] Orchestrator engine – deterministic state machine (`src/lib/orchestrator.ts`)
- [x] Zustand store – single source of truth (`src/lib/store.ts`)
- [x] ConfigPanel – validated form with start/stop controls
- [x] InstanceCard – per-instance status, metrics, pause/resume
- [x] MetricsPanel – live aggregate stats + distribution bar
- [x] LogPanel – filterable log viewer with auto-scroll
- [x] InstanceGrid – responsive grid with empty state
- [x] Dark-mode SPA layout with sticky header
- [x] Production build verified (Next.js 16 + Turbopack)
- [x] Committed and pushed to remote

## Current Structure

| File/Directory | Purpose | Status |
|----------------|---------|--------|
| `src/app/page.tsx` | Main SPA layout | ✅ Done |
| `src/app/layout.tsx` | Root layout + metadata | ✅ Done |
| `src/app/globals.css` | Tailwind + scrollbar styles | ✅ Done |
| `src/lib/types.ts` | Domain types + validation | ✅ Done |
| `src/lib/orchestrator.ts` | State machine engine | ✅ Done |
| `src/lib/store.ts` | Zustand store | ✅ Done |
| `src/components/ConfigPanel.tsx` | Session configuration UI | ✅ Done |
| `src/components/InstanceCard.tsx` | Per-instance card | ✅ Done |
| `src/components/InstanceGrid.tsx` | Responsive instance grid | ✅ Done |
| `src/components/MetricsPanel.tsx` | Aggregate metrics dashboard | ✅ Done |
| `src/components/LogPanel.tsx` | Filterable activity log | ✅ Done |

## Architecture Summary

```
User → ConfigPanel → useOrchestratorStore → Orchestrator (class)
                                          ↓ dispatch(action)
                                     Zustand state update
                                          ↓
                    MetricsPanel / InstanceGrid / LogPanel (reactive)
```

### Key Design Decisions

1. **Orchestrator as a plain class** – not stored in React state; avoids serialisation issues with timers/closures
2. **Action-driven store** – all mutations via explicit typed actions (like Redux but lighter)
3. **Log capping** – max 500 entries to prevent unbounded memory growth
4. **Stagger delay** – configurable ms between instance starts to avoid thundering herd
5. **Dry-run mode** – simulate without opening real windows; 5% simulated error rate for testing retry logic
6. **TTL via `setTimeout`** – clean expiry without polling
7. **Uptime ticker** – 1-second `setInterval` in `MetricsPanel` only while running

## Configuration Options

| Field | Default | Range |
|-------|---------|-------|
| URL Template | `https://example.com?session={i}` | Valid URL with optional `{i}` |
| Instance Count | 3 | 1–50 |
| Refresh Interval | 30s | ≥5s |
| TTL | 0 (unlimited) | ≥0s |
| Max Retries | 3 | 0–20 |
| Stagger Delay | 500ms | 0–10 000ms |
| Dry Run | false | boolean |

## Session History

| Date | Changes |
|------|---------|
| Initial | Template created with base setup |
| 2026-02-28 | Full Browser Orchestrator SPA implemented and deployed |
