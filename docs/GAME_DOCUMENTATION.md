# Necroconomics

Dokumentasi teknis dan desain untuk **Necroconomics**, incremental colony-management
game berbasis web dengan tema ekonomi undead. Dokumen ini menggambarkan perilaku
aktual pada branch `refactor/major-reengineering`.

> **Status dokumentasi:** sinkron dengan source code v2 pasca-refactor. Nilai balance
> bersumber dari [`lib/game/constants.ts`](../lib/game/constants.ts) dan definisi
> riset bersumber dari [`lib/game/researches.ts`](../lib/game/researches.ts).

## 1. Gambaran Umum Game

### Nama

**Necroconomics — The Dead Economy**

### Konsep dan tema

Pemain mengelola koloni industri yang seluruh ekonominya digerakkan oleh kematian.
Mayat dipanen dan diproses menjadi tulang serta daging, lalu digunakan untuk
membangun fasilitas dan membangkitkan tenaga kerja undead. Setiap undead memiliki
efisiensi, biaya pemeliharaan, dan sebagian besar memiliki tingkat pembusukan.

Tiga pilar desain:

1. **Death as Resource** — corpse adalah bahan baku awal ekonomi.
2. **Decay as Time Pressure** — unit yang membusuk akhirnya mati dan harus diganti.
3. **Dark Absurdism** — sistem manajemen yang serius dengan presentasi necromantic
   yang absurd.

### Loop utama gameplay

1. **Harvest** corpse secara aktif (`+1 corpse`) atau menunggu natural spawning.
2. **Butcher** 5 corpse menjadi 8 bone dan 4 flesh.
3. Gunakan bone/flesh untuk **raise undead** dan **membangun fasilitas**.
4. **Assign** worker ke fasilitas yang sesuai.
5. Setiap detik, fasilitas mengonsumsi input dan menghasilkan output jika seluruh input cukup.
6. Pantau resource flow, freshness, dan bottleneck.
7. Buka unit baru melalui milestone dan buka riset melalui resource serta prerequisite.
8. Biarkan game berjalan untuk memperoleh passive income, termasuk batch offline progress
   ketika pemain kembali.

## 2. Mekanik Gameplay

### 2.1 Resource dan currency

Ekonomi menggunakan delapan tipe resource (enam aktif dan dua reserved/dormant):

| Resource | Status | Fungsi utama |
|---|---|---|
| `corpse` | Aktif (Core) | Bahan baku awal; dipanen, muncul natural, dan dipakai membangkitkan unit awal. |
| `bone` | Aktif (Core) | Resource konstruksi, upgrade, unit maintenance, dan biaya riset. |
| `flesh` | Aktif (Core) | Produk butcher dan biaya zombie/ghoul serta riset. |
| `soul_residue` | Aktif (Core) | Produk Necro Factory; dipakai untuk ghost, vampire, dan riset tingkat lanjut. |
| `biomatter_fuel` | Aktif (Advanced) | Output Decay Pit. |
| `ritual_energy` | Aktif (Advanced) | Output Ritual Chamber dan biaya vampire. |
| `necrotic_cement` | Reserved/Dormant | Tersedia di model data; disembunyikan di header strip kecuali tombol *Show All Stockpiles* dibuka. |
| `magic_battery` | Reserved/Dormant | Tersedia di model data; disembunyikan di header strip kecuali tombol *Show All Stockpiles* dibuka. |

State awal:

```ts
{
  corpse: 10,
  bone: 0,
  flesh: 0,
  soul_residue: 0,
  necrotic_cement: 0,
  biomatter_fuel: 0,
  magic_battery: 0,
  ritual_energy: 0
}
```

`ResourceCard` menampilkan jumlah yang dibulatkan (`K`, `M`, `B`), rate per detik,
dan progress bar visual menuju milestone visual 2.000 (resource tidak memiliki hard cap).

### 2.2 Income aktif

- **Harvest Corpse:** menambah `+1 corpse`.
- **Butcher Corpses:** menukar `5 corpse -> 8 bone + 4 flesh` dan menambah `stats.totalCorpsesProcessed` sebesar `5`.

### 2.3 Income pasif

Game loop berjalan setiap `1.000 ms` melalui `GameLoopProvider` di root layout. Pada setiap tick (`applySingleTickMut`):

- building aktif (`isActive`) mencoba mengonsumsi input dan memproduksi output secara transaksional;
- setiap unit membayar maintenance (di-clamp ke 0);
- freshness unit berkurang sesuai `decayRate` efektif;
- unit yang mencapai `freshness <= 0` mati, memberi salvage `+2 bone + 3 flesh`, membersihkan assignment building, dan menurunkan `unitCurrentCounts`;
- ada peluang `1%` (`NATURAL_CORPSE_SPAWN_CHANCE = 0.01`) untuk menghasilkan `1 corpse` natural;
- `gamePhase` dan `resourceRates` diperbarui;
- setiap `60` tick, `lastSaved` diperbarui.

### 2.4 Unit undead

| Unit | Efisiensi | Decay freshness/tick | Maintenance default | Peran utama |
|---|---:|---:|---|---|
| Skeleton | 0,8 | 0,02 | 0,08 bone/s | Morgue, Graveyard |
| Zombie | 0,6 | 0,05 | 0,08 bone/s | Bone Mill |
| Ghoul | 0,7 | 0,03 | 0,10 bone/s | Decay Pit |
| Ghost | 0,9 | 0,01 | 0,12 bone/s | Necro Factory |
| Vampire | 1,0 | 0,00 | 0,15 bone/s | Ritual Chamber |

Field `insanityRisk` dipertahankan sebagai field `@reserved` di model unit dan `UNIT_STATS`, dan belum diproses di `applySingleTickMut` hingga mekanik insanity diputuskan.

### 2.5 Biaya pembuatan unit dan gating

| Unit | Biaya dasar | Syarat unlock | Corpses processed saat raise |
|---|---|---|---:|
| Skeleton | 1 corpse + 5 bone | Tersedia sejak awal | +1 |
| Zombie | 2 corpse + 3 bone + 5 flesh | 50 corpse diproses | +2 |
| Ghoul | 3 corpse + 8 bone + 10 flesh | Tersedia sejak awal | +3 |
| Ghost | 10 soul residue + 5 bone | 5 building dibangun | 0 |
| Vampire | 20 ritual energy + 5 soul residue + 10 bone | 10 building dibangun | 0 |

Scaling biaya per tipe unit:

```text
multiplier = 1.1 ^ currentAliveCount
scaledCost = ceil(effectiveBaseCost × multiplier)
```

### 2.6 Building dan produksi

Semua building dibuat pada level 1 (`efficiency: 1.0`, `isActive: true`, max 5 worker per building, upgradable hingga level 10).

| Building | Biaya | Output dasar | Input dasar | Preferred unit |
|---|---:|---|---|---|
| Graveyard | 20 bone | 1,00 corpse/s | 0,10 bone/s | Skeleton |
| Morgue | 30 bone | 1,50 bone/s | 0,20 bone/s | Skeleton |
| Bone Mill | 50 bone | 2,00 flesh/s | 2,00 bone/s | Zombie |
| Necro Factory | 100 bone | 0,20 soul residue/s | 0,30 bone/s | Ghost |
| Ritual Chamber | 150 bone | 0,10 ritual energy/s | 0,50 bone/s | Vampire |
| Decay Pit | 200 bone | 0,15 biomatter fuel/s | 0,60 bone/s | Ghoul |

Formula upgrade, produksi, dan input:

```text
upgradeCost = ceil(baseBuildingCost × newLevel^1.5) bone
newEfficiency = 1.2^(newLevel - 1)

unitBonus = Σ effectiveEfficiency(assignedUnits)
totalEfficiency = building.efficiency + unitBonus
maintenanceMultiplier = 1 + (unitBonus × 0.5)

output/s = effectiveProductionRate × totalEfficiency
input/s  = effectiveMaintenanceCost × maintenanceMultiplier
```

Assignment worker melalui kartu **Infrastructure** menargetkan grup `(type, level)` kartu yang bersangkutan dan menegakkan batas maksimum worker per building (`getMaxUnitsPerBuilding`).

### 2.7 Progression phase

Ditentukan oleh `stats.totalCorpsesProcessed`:

- `early`: `< 100`
- `mid`: `>= 100`
- `late`: `>= 1.000`
- `endgame`: `>= 10.000`

### 2.8 Research system

Hanya satu riset yang dapat berjalan pada satu waktu. `startResearchWithCost` memvalidasi kesibukan lab, prerequisite, dan kecukupan resource secara atomik sebelum mengurangi resource. Progress bertambah 1 detik per tick (termasuk selama simulasi offline) dan selesai pada `progress >= 100 - 1e-6`. Pembatalan riset tidak mengembalikan resource.

Daftar 14 riset tetap identik di [`lib/game/researches.ts`](../lib/game/researches.ts).

## 3. Struktur Teknis

### 3.1 Framework dan library

| Teknologi | Peran |
|---|---|
| Next.js 16 App Router | Framework aplikasi dan routing (`/`, `/research`) |
| React 19 | Komponen UI modular |
| TypeScript (`strict: true`) | Kontrak tipe `camelCase` v2 |
| Tailwind CSS 4 | Styling dan responsive layout |
| Zustand 5 (`immer` + `persist`) | State management dengan migrasi v1 -> v2 |
| Supabase JS | Cloud save/load opsional (service terpisah) |
| Vitest + `@vitest/coverage-v8` | Unit test, golden balance test, dan coverage |

### 3.2 Struktur folder

```text
app/
  page.tsx                              # Entry route Colony (/)
  research/page.tsx                     # Entry route Research Lab (/research)
  layout.tsx                            # Root layout, skip link, GameLoopProvider, Toast
  globals.css                           # Tema Obsidian Crypt & prefers-reduced-motion

components/
  providers/GameLoopProvider.tsx        # Mount loop simulasi tunggal di root layout
  header/                               # GameHeader, PhaseBadge, PrimaryNav, CloudSaveMenu, ResourceStrip
  colony/                               # ColonyDashboard, RitualsPanel, InfrastructurePanel, WorkforcePanel, MetricsDrawer, dll.
  research/                             # ResearchLab, OngoingResearchBanner, ResearchCard
  ui/                                   # ActionButton, BuildingCard, UnitCard, ResourceCard, ResourceRatesPanel, StatsPanel, Toast, Tooltip, Icons

lib/
  game/
    constants.ts                        # Konfigurasi balance & metadata terpusat
    researches.ts                       # Definisi 14 research nodes
    calculations.ts                     # Kalkulasi murni, flow breakdown, grouped rates
    simulation.ts                       # applySingleTickMut, simulateTick, simulateOfflineTicks
    actions.ts                          # Entity factories & transisi aksi domain
    migration.ts                        # Skema v2, sanitasi, & migrasi v1 -> v2
    formatters.ts                       # Helper format angka, durasi, & efek riset
    debug.ts                            # Utilitas debug dev console
  hooks/
    useGameLoop.ts                      # Hydration-safe offline batch + interval tunggal 1s
    useColonyActions.ts                 # Wrapper aksi colony untuk UI + toast/pulse
    useCloudSave.ts                     # Hook backup/restore Supabase
    useResourceDepletion.ts             # Deteksi resource habis
  services/
    cloudSave.ts                        # Service backup/restore Supabase (v2 envelope + v1 compat)
  supabase.ts                           # Lazy Supabase client (null-safe jika env kosong)

stores/
  useGameStore.ts                       # Store koloni + persist v2 + selector granular
  useResearchStore.ts                   # Store riset + persist v2 + startResearchWithCost
  useUIStore.ts                         # Notifikasi UI (timer dikelola di luar Immer)

types/
  game.ts                               # Contract GameState v2, Unit, Building, Resources
  research.ts                           # Contract ResearchId, ResearchState v2
```

## 4. Penyimpanan, Migrasi, Offline Progress & Cloud Backup

### 4.1 Local save & migrasi v1 -> v2

Kedua store memakai `persist` dengan `version: 2`:

- `necroconomics-game-state` → `migrateGameState` (mengonversi field v1 `snake_case` ke `camelCase`, menyatukan `totalCorpsesProcessed` ke `stats.totalCorpsesProcessed`, menghitung ulang `unitCurrentCounts` dari array `units` hidup, membersihkan assignment yatim, menghapus field usang `productionChains` & `unitCostMultipliers`).
- `necroconomics-research-state` → `migrateResearchState` (memvalidasi `ResearchId`, menghapus riset aktif yang sudah selesai atau tidak valid, menghapus field usang `availableResearches`).

`resetGame()` mereset **kedua** store (`useGameStore` dan `useResearchStore`) secara sinkron.

### 4.2 Offline progress (Single-Pass Batch)

Setelah kedua store selesai hidrasi, `useGameLoop` memanggil `applyOfflineProgress()`, yang menghitung `offlineTicks = min(max(0, floor((now - lastSaved) / 1000)), 28800)` dan menjalankan `simulateOfflineTicks`:

- melakukan simulasi satu per satu di dalam satu salinan state (tanpa memicu ratusan/ribuan `setState` React);
- ikut memajukan `currentResearch` setiap tick sehingga riset yang selesai di tengah periode offline langsung berlaku pada tick offline berikutnya;
- **tidak** menambah `stats.uptimeSeconds` saat offline (`uptimeSeconds` tetap merepresentasikan waktu aktif bermain);
- memperbarui `resourceRates` dan `lastSaved` satu kali di akhir batch.

Selain itu, listener `visibilitychange` (saat tab tersembunyi) dan `pagehide` memperbarui `lastSaved` agar jeda offline dihitung akurat.

### 4.3 Cloud backup Supabase (v2 Envelope)

`lib/services/cloudSave.ts` menyimpan payload `{ version: 2, game, research }` ke tabel `saves` Supabase. Saat restore, `parseCloudSavePayload` mendukung baik payload v2 maupun save v1 lama (`GameState` mentah) dan melewati proses migrasi/sanitasi yang sama sebelum dimuat ke kedua store. Jika environment variable Supabase tidak tersedia, UI Cloud Save dinonaktifkan dengan aman tanpa mengganggu save lokal.

## 5. Issue yang Tersisa / Keputusan Produk

1. **Resource reserved (`necrotic_cement`, `magic_battery`)** belum memiliki producer aktif.
2. **Mekanik insanity (`insanityRisk` & `shouldUnitGoInsane`)** belum diaktifkan pada `applySingleTickMut`.
3. **Pembatalan research** belum memberikan refund resource (sesuai perilaku asli).
4. **Cloud Save autentikasi** masih memakai Save ID anonim (ditandai `TODO(security)` untuk migrasi ke Supabase Auth + RLS).
