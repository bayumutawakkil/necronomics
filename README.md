# 🏴 Necroconomics — Dark Absurdist Idle Colony Management

A website-based idle colony management game where **death powers your economy**. Build an undead workforce, optimize production chains, and manage the inevitable decay of your workers.

## 🎮 Quick Start

```bash
npm install
npm run dev            # Start development server at http://localhost:3000
npm run build          # Build for production (Turbopack)
npm run lint           # Run ESLint
npm test               # Run Vitest unit & golden balance tests
npm run test:coverage  # Run Vitest with V8 coverage report
```

## 🛠️ Tech Stack

- **Framework:** Next.js 16 (App Router)
- **UI:** React 19 + Tailwind CSS 4
- **State:** Zustand 5 with `immer` & `persist` (v2 migration)
- **Language:** TypeScript (`strict: true`)
- **Testing:** Vitest + `@vitest/coverage-v8`
- **Cloud Backup (Optional):** Supabase JS

## 📁 Project Structure

```text
app/                    Next.js App Router layout & thin entry pages (/, /research)
components/
  colony/               Colony dashboard panels, mobile tabs, metrics drawer
  header/               Sticky header, nav, phase badge, resource strip, cloud save menu
  providers/            Root-level GameLoopProvider
  research/             Research Lab UI, banner, and cards
  ui/                   Reusable cards, icons, tooltips, toasts, and stats panel
lib/
  game/                 Pure TypeScript domain (constants, calculations, simulation, actions, migration, formatters)
  hooks/                React hooks (useGameLoop, useColonyActions, useCloudSave, useResourceDepletion)
  services/             Optional Supabase cloud backup/restore service
stores/                 Synchronized Zustand stores (useGameStore, useResearchStore, useUIStore)
types/                  Strict TypeScript contracts (game.ts, research.ts)
docs/                   Detailed Indonesian game & system documentation
```

## 🎨 Theme (Obsidian Crypt)

- **Crypt 950** (`#07060c`) — Primary background
- **Bone** (`#e5dec9`) — Display & primary text accents
- **Soul** (`#9353ff`) — Arcane / active focus accents
- **Blood** (`#dc2626`) — Danger / depletion alerts
- **Moss** (`#22c55e`) — Growth / positive flow

## 📚 Documentation & Mechanics

- [`docs/GAME_DOCUMENTATION.md`](./docs/GAME_DOCUMENTATION.md) — Dokumentasi lengkap mekanik, arsitektur v2, persistensi, dan research.
- [`docs/UNIT_BUILDING_SYSTEM.md`](./docs/UNIT_BUILDING_SYSTEM.md) — Penjelasan detail sistem assignment worker-building.
- [`docs/QUICK_REFERENCE.md`](./docs/QUICK_REFERENCE.md) — Referensi cepat formula & statistik unit/building.
- [`REFACTOR_REPORT.md`](./REFACTOR_REPORT.md) — Laporan lengkap major refactor & verifikasi.

### Unit-Building Assignment Scaling

- **Output:** `baseRate × (building.efficiency + Σ unit.efficiency)`
- **Input:** `baseCost × (1 + unitEfficiencyBonus × 0.5)`
- **Contoh Bone Mill** (base `2.0 flesh/s` output, `2.0 bone/s` input) + **2 Zombies** (`0.6` eff each):
  - Output: `2.0 × (1.0 + 1.2)` = **4.4 flesh/s** (+120%)
  - Input: `2.0 × (1 + 1.2 × 0.5)` = **3.2 bone/s** (+60%)

## 🎯 Design Philosophy

1. **Death as Resource** — Economy powered by corpses
2. **Decay as Time Pressure** — Everything deteriorates
3. **Dark Absurdism** — Serious systems, absurd narrative
