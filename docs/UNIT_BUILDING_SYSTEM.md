# 🏭 Sistem Assignment Unit-Building

> **Catatan versi:** Dokumen ini telah disinkronkan dengan implementasi v2 pasca-refactor (`lib/game/constants.ts`, `lib/game/calculations.ts`, dan `lib/game/simulation.ts`).

## Overview

Sistem assignment unit ke building menciptakan mekanisme risk/reward yang strategis. Semakin banyak unit yang di-assign, semakin tinggi output **DAN** input yang dibutuhkan.

## Mekanika Dasar

### 1. Output Scaling (Production Rate)

**Formula:**
```text
Total Output = productionRate × (building.efficiency + Σ effectiveUnitEfficiency)
```

**Contoh (Bone Mill):**
- Bone Mill base: `2.0 flesh/s` output, `2.0 bone/s` input
- Building efficiency (Level 1): `1.0`
- Assign 2 Zombies (`0.6` efficiency per unit)
- **Result:** `2.0 × (1.0 + 0.6 + 0.6)` = **4.4 flesh/s**

### 2. Input Scaling (Maintenance Cost)

**Formula:**
```text
Total Input = maintenanceCost × (1 + unitEfficiencyBonus × 0.5)
```

**Contoh (Bone Mill):**
- Bone Mill base input: `2.0 bone/s`
- Unit efficiency bonus: `1.2` (dari 2 zombies)
- **Result:** `2.0 × (1 + 1.2 × 0.5)` = **3.2 bone/s**

### 3. Risk/Reward Balance (Contoh Skeleton `0.8` eff/unit)

| Workers | Output Boost | Input Increase | Net Efficiency |
|---------|--------------|----------------|----------------|
| 0       | 100%         | 100%           | 1.00           |
| 1 (0.8) | 180%         | 140%           | 1.29           |
| 2 (1.6) | 260%         | 180%           | 1.44           |
| 3 (2.4) | 340%         | 220%           | 1.55           |
| 5 (4.0) | 500%         | 300%           | 1.67           |

**Insight:** Lebih banyak workers = rasio efisiensi lebih tinggi, TAPI butuh supply chain yang kuat dan kapasitas slot building (default 5, dapat naik menjadi 7 atau 10 melalui research)!

## Unit Types & Efficiency

| Unit Type | Efficiency | Decay Rate | Maintenance | Best For |
|-----------|------------|------------|-------------|----------|
| Skeleton  | 0.8        | 0.02/s     | 0.08 bone/s | Morgue, Graveyard |
| Zombie    | 0.6        | 0.05/s     | 0.08 bone/s | Bone Mill |
| Ghoul     | 0.7        | 0.03/s     | 0.10 bone/s | Decay Pit |
| Ghost     | 0.9        | 0.01/s     | 0.12 bone/s | Necro Factory |
| Vampire   | 1.0        | 0.00/s     | 0.15 bone/s | Ritual Chamber |

## Building Preferences & Base Stats

| Building | Base Cost | Output | Input | Preferred Unit |
|----------|----------:|--------|-------|----------------|
| Graveyard | 20 bone | 1.00 corpse/s | 0.10 bone/s | Skeleton |
| Morgue | 30 bone | 1.50 bone/s | 0.20 bone/s | Skeleton |
| Bone Mill | 50 bone | 2.00 flesh/s | 2.00 bone/s | Zombie |
| Necro Factory | 100 bone | 0.20 soul_residue/s | 0.30 bone/s | Ghost |
| Ritual Chamber | 150 bone | 0.10 ritual_energy/s | 0.50 bone/s | Vampire |
| Decay Pit | 200 bone | 0.15 biomatter_fuel/s | 0.60 bone/s | Ghoul |

## Implementation Details

### 1. Domain Simulation (`lib/game/simulation.ts`)

```typescript
// Inside applySingleTickMut(state, completedResearches, options)
const unitsById = indexUnitsById(state.units);

for (const building of state.buildings) {
  if (!building.isActive) continue;

  let unitEfficiencyBonus = 0;
  for (const unitId of building.assignedUnits) {
    const unit = unitsById.get(unitId);
    if (unit) {
      unitEfficiencyBonus += getCachedUnitStats(unit.type).efficiency;
    }
  }

  const buildingStats = getCachedBuildingStats(building.type);
  const totalEfficiency = building.efficiency + unitEfficiencyBonus;
  const maintenanceMultiplier = calculateMaintenanceMultiplier(unitEfficiencyBonus);
  // Transactional check: consume all inputs first, then produce outputs
}
```

### 2. Calculation Helpers (`lib/game/calculations.ts`)

```typescript
export function calculateUnitEfficiencyBonus(units: readonly Pick<Unit, 'efficiency'>[]): number {
  let sum = 0;
  for (const unit of units) sum += unit.efficiency;
  return sum;
}

export function calculateMaintenanceMultiplier(unitEfficiencyBonus: number): number {
  return 1 + unitEfficiencyBonus * BUILDING_INPUT_SCALING_FACTOR; // 0.5
}

export function calculateGroupedBuildingRates(
  groupBuildings: readonly Building[],
  unitsById: ReadonlyMap<string, Unit>,
  completedResearches: readonly string[] = [],
): GroupedBuildingRates { ... }
```

### 3. UI Display (`components/ui/BuildingCard.tsx`)

`BuildingCard` menerima `groupBuildings` (per `(type, level)`) dan `unitsById`, lalu memanggil `calculateGroupedBuildingRates` sehingga angka output, input upkeep, dan status `Input Starved` identik dengan simulasi runtime `applySingleTickMut` termasuk modifier research.

## Testing Scenarios

### Scenario 1: Bone Mill Scaling
```text
Base: 2.0 flesh/s output, 2.0 bone/s input
+1 Zombie (0.6): 3.2 flesh/s, 2.6 bone/s
+2 Zombies (1.2): 4.4 flesh/s, 3.2 bone/s
+5 Zombies (3.0): 8.0 flesh/s, 5.0 bone/s
```

### Scenario 2: Resource Starvation
```text
Bone Mill membutuhkan 3.2 bone/s
Jika stok bone < 3.2 pada tick tersebut:
Result: Bone Mill pauses (canProduce = false), tidak ada input parsial yang terpotong.
```
