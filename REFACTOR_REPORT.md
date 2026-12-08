# Laporan Major Refactor & Reengineering — Necroconomics

**Branch:** `refactor/major-reengineering` (bercabang dari `master`)  
**Stack:** Next.js 16.2.4 (App Router), React 19.2.4, Tailwind CSS 4, Zustand 5 (`immer` + `persist`), TypeScript (`strict: true`), Vitest 4  
**Tanggal:** 2026-12-08

---

## 1. Ringkasan Perubahan per Fase

### Fase 0 – Baseline & Golden Tests (`c1dee34`)
- Membuat branch `refactor/major-reengineering`.
- Menambahkan test runner `vitest@^4.1.12` dan `@vitest/coverage-v8@^4.1.12` sebagai `devDependencies` (Vitest 4 dipilih karena kompatibel dengan `@types/node@^20`, sedangkan Vitest 5 mensyaratkan `@types/node@^22`).
- Menambahkan konfigurasi & skrip test sebelum mengubah kode aplikasi apa pun.
- **File dibuat:** `vitest.config.mts`, `vitest.setup.ts`, `lib/game/__tests__/constants.golden.test.ts`, `lib/game/__tests__/calculations.test.ts`, `stores/__tests__/processTick.baseline.test.ts`.
- **File diubah:** `package.json`, `eslint.config.mjs`.

### Fase 1 – Pure Domain Layer & Strict Types (`ee6ee61`)
- Mengekstrak seluruh logika game murni (tanpa dependensi React/Zustand) ke `lib/game/` dan menstandarkan kontrak tipe ke `camelCase` (`GAME_SAVE_VERSION = 2`).
- Menyatukan `stats.totalCorpsesProcessed` (menghapus duplikasi `totalCorpsesProcessed` di root `GameState`).
- Memusatkan konstanta tersembunyi (`HARVEST_YIELD`, `BUTCHER_RECIPE`, `UNIT_DEATH_SALVAGE`, `NATURAL_CORPSE_SPAWN_CHANCE`, `BUILDING_INPUT_SCALING_FACTOR`, `PHASE_THRESHOLDS`, serta `RESOURCE_METADATA`, `UNIT_METADATA`, `BUILDING_METADATA`, `PHASE_METADATA`).
- Menginjeksi `Rng` pada `shouldUnitGoInsane` dan `applySingleTickMut`, serta `now` pada `calculateOfflineProgress`.
- Membuat modul migrasi `v1 -> v2` (`migrateGameState`, `migrateResearchState`, `parseCloudSavePayload`).
- **File dibuat:** `lib/game/simulation.ts`, `lib/game/actions.ts`, `lib/game/formatters.ts`, `lib/game/migration.ts`, `lib/game/__tests__/simulation.test.ts`, `lib/game/__tests__/actions.test.ts`, `lib/game/__tests__/migration.test.ts`.
- **File diubah:** `types/game.ts`, `types/research.ts`, `lib/game/constants.ts`, `lib/game/researches.ts`, `lib/game/calculations.ts`, `lib/game/debug.ts`, serta penyesuaian sementara di store/komponen/test agar build & test lolos.

### Fase 2 – State Management, Cloud Save Service & Game Loop (`70d8159`)
- Mendesain ulang `stores/useGameStore.ts` dengan `persist` `version: 2`, `migrate`, `partialize: serializeGameState`, aksi domain atomik (`harvestCorpse`, `butcherCorpse`, `raiseUnit`, `buildFacility`, `upgradeBuilding`, `assignUnitToBuilding`, `assignPreferredWorker`, `unassignUnit`, `unassignWorkerFromBuildingType`), `applyOfflineProgress`, `touchLastSaved`, dan selector granular. Menghapus fungsi kosong `processDecay`.
- Mendesain ulang `stores/useResearchStore.ts` dengan `persist` `version: 2`, `migrate`, `startResearchWithCost` atomik, `resetResearch`, dan `loadResearch`.
- Menyinkronkan kedua store: `resetGame` mereset `useGameStore` dan `useResearchStore`; `applyOfflineProgress` memajukan keduanya dalam satu batch tanpa menambah `uptimeSeconds`.
- Memperbaiki `stores/useUIStore.ts`: memindahkan `setTimeout` keluar dari Immer producer, memakai `GAME_CONFIG.NOTIFICATION_TIMEOUT`, dan membersihkan timer saat dismiss/overflow.
- Memisahkan Cloud Save ke `lib/services/cloudSave.ts` + null-safe lazy client di `lib/supabase.ts` (envelope v2 `{ version: 2, game, research }`, backward-compatible dengan save v1).
- Memasang `<GameLoopProvider />` sekali di `app/layout.tsx` dengan interval tunggal `[]` dan listener `visibilitychange`/`pagehide`.
- **File dibuat:** `lib/services/cloudSave.ts`, `components/providers/GameLoopProvider.tsx`, `stores/__tests__/stores.test.ts`.
- **File diubah:** `stores/useGameStore.ts`, `stores/useResearchStore.ts`, `stores/useUIStore.ts`, `lib/supabase.ts`, `lib/hooks/useGameLoop.ts`, `app/layout.tsx`, `app/page.tsx`, `app/research/page.tsx`, `components/ui/GameHeader.tsx`.

### Fase 3 – Dekomposisi Komponen (`9827bb8`)
- Memecah `components/ui/GameHeader.tsx` (~576 baris), `app/page.tsx` (~853 baris), dan `app/research/page.tsx` (~655 baris) menjadi komponen fokus dan custom hooks.
- Memperbaiki `BuildingCard` agar memakai `calculateGroupedBuildingRates` (per-building aktual, bukan perkalian rata-rata) dan menargetkan level grup yang tepat saat Assign/Remove.
- Memperbaiki `StatsPanel` (Economic Ledger) agar menerima `completedResearches` dan menghitung inflow/outflow sesuai modifier aktif.
- Mengisolasi langganan `selectTick` hanya di `MetricsDrawer` agar komponen dashboard lain tidak re-render setiap detik hanya karena counter tick.
- **File dibuat:**
  - `components/header/`: `GameHeader.tsx`, `PhaseBadge.tsx`, `PrimaryNav.tsx`, `CloudSaveMenu.tsx`, `ResourceStrip.tsx`
  - `components/colony/`: `ColonyDashboard.tsx`, `MobileSectionTabs.tsx`, `StarterGuideBanner.tsx`, `RitualsPanel.tsx`, `FacilityBuildGrid.tsx`, `InfrastructurePanel.tsx`, `WorkforcePanel.tsx`, `MetricsDrawer.tsx`
  - `components/research/`: `ResearchLab.tsx`, `OngoingResearchBanner.tsx`, `ResearchCard.tsx`
  - `lib/hooks/`: `useCloudSave.ts`, `useColonyActions.ts`, `useResourceDepletion.ts`
- **File dihapus:** `components/ui/GameHeader.tsx`.
- **File diubah:** `app/page.tsx`, `app/research/page.tsx`, `components/ui/ActionButton.tsx`, `components/ui/BuildingCard.tsx`, `components/ui/UnitCard.tsx`, `components/ui/ResourceCard.tsx`, `components/ui/StatsPanel.tsx`, `lib/hooks/useGameLoop.ts`.

### Fase 4 – UI/UX, Aksesibilitas, Mobile & Reduced Motion (`a80915e`)
- Menghilangkan label `/2.0K` yang menyesatkan pada `ResourceCard`, menambahkan `tabIndex={0}`, penjelasan stockpile tak terbatas pada tooltip, serta `role="progressbar"` dengan atribut ARIA.
- Memperjelas alasan tombol disabled di `ActionButton`, `FacilityBuildGrid`, `BuildingCard`, dan `ResearchCard` (baik secara visual maupun `aria-label` / `title`).
- Menambahkan penutupan `Escape` dan batas lebar viewport (`max-w-[min(240px,calc(100vw-2rem))]`) pada `Tooltip.tsx`.
- Membedakan `role="status"` (`info`) dan `role="alert"` (`warning`/`crisis`) pada `Toast.tsx`.
- Menambahkan skip link `"Skip to main content"` (`#main-content`) di `app/layout.tsx`.
- Memperluas `@media (prefers-reduced-motion: reduce)` di `app/globals.css` untuk mencakup `.animate-fade-in-up`, `.animate-toast-timer`, `scroll-behavior`, dan transisi.
- **File diubah:** `app/layout.tsx`, `app/globals.css`, `components/ui/Tooltip.tsx`, `components/ui/Toast.tsx`, `components/ui/ResourceRatesPanel.tsx`.

### Fase 5 – Pembersihan Repo, Sinkronisasi Dokumentasi & Laporan
- Menghapus dependensi yang tidak pernah diimpor: `framer-motion` dan `@headlessui/react`.
- Menghapus file mati/template bawaan yang tidak terpakai: `components/ui/GamePanel.tsx`, `tailwind.config.js`, `.github/copilot-instructions.md`, `public/file.svg`, `public/globe.svg`, `public/next.svg`, `public/vercel.svg`, `public/window.svg`.
- Menulis ulang `CLAUDE.md` agar sesuai proyek Necroconomics (sebelumnya berisi template skill Phaser/Vite 436 baris).
- Menambahkan `lib/game/__tests__/formatters.test.ts`.
- Menyinkronkan `docs/GAME_DOCUMENTATION.md`, `docs/UNIT_BUILDING_SYSTEM.md`, `docs/QUICK_REFERENCE.md`, `README.md`, serta menambahkan catatan historis pada `CHANGELOG_MAJOR_UPDATE.md` dan `CHANGELOG_UNIT_SCALING.md`.
- Menulis `REFACTOR_REPORT.md` ini.

---

## 2. Keputusan Desain & Penanganan Item Bagian 2

| Item Investigasi | Keputusan | Alasan |
|---|---|---|
| **Test Runner** | Menambah `vitest` (`^4.1.12`) & `@vitest/coverage-v8` (`^4.1.12`) | Disetujui pemilik proyek; mendukung path alias `@/` dari `tsconfig.json`, fake timers, dan laporan coverage V8 tanpa runner custom. |
| **Persist & Migrasi Skema** | `version: 2` + `migrateGameState` & `migrateResearchState` | Menjaga save v1 (`snake_case`) tetap termuat mulus ke skema v2 (`camelCase`) sekaligus membersihkan assignment yatim dan menghitung ulang `unitCurrentCounts`. |
| **`processDecay` kosong** | Dihapus | Decay sudah dijalankan penuh di `applySingleTickMut`; fungsi kosong memicu warning ESLint dan kebingungan arsitektur. |
| **Dua store (`useGameStore` + `useResearchStore`)** | Dipertahankan 2 store, disinkronkan penuh | Disetujui pemilik proyek; memisahkan domain ekonomi dan riset sambil memastikan `resetGame`, `applyOfflineProgress`, dan Cloud Save menyinkronkan keduanya. |
| **`removeResource` non-atomik** | Diubah menjadi atomik di dalam satu `set()` | Mencegah kondisi race antara pembacaan `get()` dan mutasi `set()`. |
| **Butcher lewat `useGameStore.setState` di UI** | Dipindah ke `butcherCorpseMut` + action `butcherCorpse()` | Seluruh aturan bisnis dan penghitung `totalCorpsesProcessed` kini berada di layer domain yang dapat diuji tanpa React. |
| **Duplikasi `totalCorpsesProcessed`** | Disatukan ke `stats.totalCorpsesProcessed` | Menghapus field duplikat di root state; migrasi v1->v2 mengambil `Math.max(stats, root)`. |
| **`necrotic_cement`, `magic_battery`, `insanity_risk`** | Dipertahankan sebagai field `@reserved`/dormant | Disetujui pemilik proyek; tidak mengubah balance maupun merusak data lama, sementara resource dormant tersembunyi rapi di header kecuali pemain menekan *Show All Stockpiles*. |
| **Ghoul tanpa unlock gate di UI** | Dipertahankan tersedia sejak awal (`getUnitUnlockStatus`) | Ternyata `handleRaiseGhoul` sudah ada dan aktif di `app/page.tsx` sejak awal; gating baru tidak ditambahkan diam-diam agar balance awal tidak berubah. |
| **RNG `Math.random()` di `calculations.ts`** | Diubah menjadi parameter `rng: Rng = Math.random` | Memungkinkan pengujian deterministik tanpa monkey-patching global. |
| **Offline progress 28.800x `processTick()`** | Diganti single-pass batch `simulateOfflineTicks` | Menghindari hingga 28.800 update state Zustand & re-render, tidak menambah `uptimeSeconds` saat offline, dan ikut menyelesaikan riset di tengah waktu offline. |
| **`AUTO_SAVE_INTERVAL`** | Dipakai di `applySingleTickMut` (`tick % GAME_CONFIG.AUTO_SAVE_INTERVAL === 0`) | Menghilangkan magic number `60` yang sebelumnya hardcoded di `useGameStore.ts`. |
| **Cloud Save (`lib/supabase.ts`)** | Dirapikan ke `lib/services/cloudSave.ts` + envelope v2 | Disetujui pemilik proyek; menyertakan `research` state, validasi/sanitasi JSON via `parseCloudSavePayload`, graceful disable jika env kosong, serta mempertahankan `TODO(security)` untuk migrasi ke Auth + RLS. |
| **Dead code & unused deps** | Hapus `framer-motion`, `@headlessui/react`, `GamePanel.tsx`, `tailwind.config.js`, `.github/copilot-instructions.md`, starter SVGs | Mengurangi dependensi dan membersihkan kode/aset yang nol pemakaian di seluruh repo. |

---

## 3. Daftar Bug & Ketidaksesuaian yang Ditemukan dan Diperbaiki

1. **`BuildingCard` inflasi bonus pekerja saat `count > 1` (Diperbaiki):** Rumus UI sebelumnya menghitung `totalEfficiency = building.efficiency + unitEfficiencyBonus`, lalu mengalikan `(rate * totalEfficiency * count)`, sehingga bonus pekerja terhitung `count` kali secara kuadratik. Kini memakai `calculateGroupedBuildingRates` berdasarkan unit aktual per building.
2. **Economic Ledger (`calculateResourceFlowBreakdown`) mengabaikan research & perbedaan level building (Diperbaiki):** Sebelumnya memakai `firstB.efficiency * count` dan tabel `defaultUnitMaintenance` hardcoded. Kini menghitung tiap building dengan `getBuildingEffectiveStats` dan `getUnitEffectiveStats` sesuai runtime.
3. **Hilangnya resource saat `startResearch` gagal (Diperbaiki):** Sebelumnya `app/research/page.tsx` memotong resource lebih dulu sebelum memanggil `startResearch()` (jika lab sedang sibuk, resource terpotong tanpa memulai riset). Kini atomik via `startResearchWithCost()`.
4. **Offline progress memicu hingga 28.800x update store, menambah `uptimeSeconds`, dan mengabaikan research (Diperbaiki):** Kini diproses dalam satu batch melalui `simulateOfflineTicks` setelah kedua store selesai hidrasi.
5. **Akumulasi float IEEE 754 pada durasi research (Diperbaiki):** Penambahan `(1 / 30) * 100` sebanyak 30 kali menghasilkan `99.99999999999999`, menyebabkan riset 30 detik baru selesai pada tick ke-31. Ambang selesai diperbaiki ke `>= 100 - 1e-6`.
6. **`setTimeout` di dalam Immer `set()` pada `useUIStore.ts` (Diperbaiki):** Timer dipindahkan keluar dari Immer producer dengan manajemen cleanup Map agar tidak bocor saat toast ditutup manual atau terpotong batas 5 item.
7. **`resetGame()` tidak mereset `useResearchStore` & `getSaveData()` mengembalikan method store (Diperbaiki):** `resetGame()` kini mereset kedua store; `getSaveData()` memakai `serializeGameState()` murni.
8. **Tab mobile `top-[118px]` hardcoded rawan tumpang tindih dengan header (Diperbaiki):** `MobileSectionTabs` kini dirender melalui `bottomSlot` di dalam sticky `GameHeader`.
9. **Ketidaksesuaian dokumentasi vs kode (Diperbaiki):**
   - `CLAUDE.md` (bukan `.github/copilot-instructions.md`) ternyata berisi template Phaser/Vite 436 baris.
   - `docs/GAME_DOCUMENTATION.md` §7.3 menyebut Ghoul belum punya handler di `app/page.tsx`, padahal sudah ada.
   - `docs/UNIT_BUILDING_SYSTEM.md`, `docs/QUICK_REFERENCE.md`, dan `README.md` mencantumkan angka lama (`Bone Mill 5.0 bone/s`, `Morgue 0.5 bone/s`, warna tema `#1a1208`/`#f5ede0`) yang tidak sesuai `constants.ts` dan `globals.css`.

---

## 4. Hasil Build, Lint, dan Test

Seluruh pemeriksaan dijalankan setelah perubahan final pada Fase 5:

- **`npm run test:coverage`:** **8 file test, 51/51 test lulus** (durasi ~1.14s):
  - `lib/game/__tests__/constants.golden.test.ts` (5 tests)
  - `lib/game/__tests__/calculations.test.ts` (15 tests)
  - `lib/game/__tests__/actions.test.ts` (6 tests)
  - `lib/game/__tests__/simulation.test.ts` (3 tests)
  - `lib/game/__tests__/migration.test.ts` (4 tests)
  - `lib/game/__tests__/formatters.test.ts` (4 tests)
  - `stores/__tests__/processTick.baseline.test.ts` (7 tests)
  - `stores/__tests__/stores.test.ts` (7 tests)
- **Coverage V8 (`lib/game/**/*.ts` & `stores/**/*.ts`, mengecualikan `__tests__` & `debug.ts`):**
  - **All files:** `83.88%` Statements · `77.65%` Branches · `68.28%` Functions · `86.97%` Lines
  - **Domain (`lib/game/`):** `92.48%` Statements · `80.53%` Branches · `93.45%` Functions · `93.83%` Lines (`constants.ts` 100%, `researches.ts` 100%, `simulation.ts` 98.18% Stmts, `calculations.ts` 95.59% Stmts, `migration.ts` 93.57% Stmts, `formatters.ts` 87.75% Stmts, `actions.ts` 83.22% Stmts)
  - **Stores (`stores/`):** `60.72%` Statements · `42.5%` Branches · `45.83%` Functions · `67.13%` Lines
- **`npm run lint`:** Lolos dengan **0 errors, 0 warnings**.
- **`npm run build`:** Lolos bersih (`next build` Turbopack: compile 4.3s, TypeScript 8.6s, prerender static `/` dan `/research`).

---

## 5. Perubahan Perilaku yang Terlihat Pemain & Bukti Balance Parity

### Perubahan Perilaku yang Terlihat Pemain
1. **Offline progress lebih responsif & akurat:** Simulasi offline berjalan dalam satu batch saat kembali (termasuk kemajuan & penyelesaian riset selama offline, dengan toast ringkasan jika >= 10 detik) dan tidak lagi menambah statistik `Uptime` online.
2. **Angka produksi & ledger konsisten:** Kartu `BuildingCard` (terutama saat memiliki lebih dari 1 bangunan di level yang sama) dan tab `Economic Ledger` kini menampilkan angka laju resource yang identik dengan simulasi per detik.
3. **Alasan tombol disabled & gauge resource lebih jelas:** `ResourceCard` tidak lagi menampilkan `/2.0K` yang menyerupai hard cap; tombol aksi/konstruksi/riset menampilkan kekurangan resource secara eksplisit dan ramah pembaca layar.
4. **Reset & Cloud Save sinkron:** Cloud Save kini membackup dan memulihkan progres Research bersamaan dengan state Colony.

### Bukti Balance Parity (Tidak Ada Perubahan Balance)
- Seluruh nilai `GAME_CONFIG`, `UNIT_STATS`, `UNIT_COST_SCALING` (`1.1`), `BUILDING_STATS`, dan ke-14 entri `RESEARCHES` diverifikasi oleh golden test di `lib/game/__tests__/constants.golden.test.ts`.
- Rumus scaling unit `1.1^n`, upgrade `ceil(base * level^1.5)` dan `1.2^(level-1)`, input scaling `1 + unitBonus * 0.5`, butcher `5 corpse -> 8 bone + 4 flesh`, salvage kematian `+2 bone + 3 flesh`, dan skenario 10-tick multi-building + research diverifikasi lulus identik di `calculations.test.ts` dan `processTick.baseline.test.ts`.

---

## 6. Hal yang Membutuhkan Keputusan Pemilik Proyek

1. **Resource Dormant (`necrotic_cement`, `magic_battery`):** Apakah akan dibuatkan fasilitas/resep produksi di pembaruan berikutnya, atau dihapus dari model data?
2. **Mekanik Insanity (`insanityRisk`, `shouldUnitGoInsane`):** Apakah unit yang mengalami insanity akan memicu event khusus/pemberontakan/penalti efisiensi di `applySingleTickMut`, atau dihapus?
3. **Refund Pembatalan Research:** Saat pemain membatalkan riset berjalan, saat ini biaya tidak dikembalikan (hanya ada tombol konfirmasi `"Confirm (No Refund)"`). Apakah perilaku ini tetap dipertahankan atau diubah menjadi partial refund?
4. **Unlock Gate Ghoul:** Ghoul saat ini terbuka sejak awal meskipun biayanya relatif menengah (`3 corpse + 8 bone + 10 flesh`). Apakah perlu diberi milestone unlock seperti Zombie/Ghost/Vampire?
5. **Keamanan Cloud Save (`TODO(security)`):** Cloud Save saat ini menggunakan UUID Save ID anonim tanpa autentikasi. Sebelum rilis publik berskala luas, disarankan beralih ke Supabase Auth (cookie session `HttpOnly`) + Row-Level Security (RLS) di tabel `saves`.
