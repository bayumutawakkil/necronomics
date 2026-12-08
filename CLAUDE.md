@AGENTS.md

# Necroconomics — Project Guide

Client-side dark-absurdist idle colony-management simulation built with **Next.js 16 (App Router)**, **React 19**, **Tailwind CSS 4**, **Zustand 5** (`immer` + `persist`), and strict **TypeScript**.

## Commands

```bash
npm run dev            # Start Next.js dev server
npm run build          # Production build (Turbopack)
npm run lint           # Run ESLint
npm test               # Run Vitest unit & golden balance tests
npm run test:coverage  # Run Vitest with V8 coverage report
```

## Architecture Overview

- `types/`: Strict `camelCase` TypeScript contracts (`game.ts`, `research.ts`).
- `lib/game/`: Pure, framework-free domain layer:
  - `constants.ts` — balance numbers (`GAME_CONFIG`, `UNIT_STATS`, `BUILDING_STATS`, `UNIT_COST_SCALING`) and centralized UI metadata (`RESOURCE_METADATA`, `UNIT_METADATA`, `BUILDING_METADATA`, `PHASE_METADATA`).
  - `researches.ts` — 14-node research tree definitions and categories.
  - `calculations.ts` — pure scaling, effective stats, rate breakdowns, and injectable-RNG/time helpers.
  - `simulation.ts` — `applySingleTickMut`, `simulateTick`, `advanceResearchProgressMut`, and single-pass `simulateOfflineTicks`.
  - `actions.ts` — atomic domain state transitions and unlock/availability queries.
  - `migration.ts` — v1 (`snake_case`) to v2 (`camelCase`) localStorage and Supabase cloud save migrations.
  - `formatters.ts` — pure display formatting helpers.
- `lib/services/cloudSave.ts` & `lib/supabase.ts`: Optional Supabase cloud backup/restore (v2 envelope `{ version: 2, game, research }`, backward-compatible with v1 raw saves).
- `stores/`: Synchronized Zustand stores (`useGameStore`, `useResearchStore`, `useUIStore`) with `persist` v2 migrations and granular selectors.
- `lib/hooks/` & `components/providers/GameLoopProvider.tsx`: Global 1s tick loop mounted once in `app/layout.tsx`, hydration-safe batch offline progress, colony action wrappers, and cloud sync hooks.
- `components/`: Focused UI modules grouped by domain (`header/`, `colony/`, `research/`, `ui/`).
- `app/`: Thin Next.js App Router entry pages (`/` and `/research`) and root layout.

## Key Invariants

- Do NOT modify balance constants or scaling formulas without explicit approval and updating golden tests (`lib/game/__tests__/constants.golden.test.ts`).
- Keep all code comments in English; keep `docs/*.md`, `CHANGELOG_*.md`, and `REFACTOR_REPORT.md` in Bahasa Indonesia.
- Keep `lib/game/` free of React and Zustand imports.
