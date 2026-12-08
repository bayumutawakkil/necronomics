# 🚀 Quick Reference: Unit-Building System

## 📐 Formulas

### Output (Production)
```text
Total Output = baseRate × (building.efficiency + Σ effectiveUnitEfficiency)
```

### Input (Maintenance)
```text
Total Input = baseCost × (1 + unitEfficiencyBonus × 0.5)
```

### Net Efficiency
```text
Net Efficiency = (Output Multiplier) / (Input Multiplier)
```

## 🎮 Unit Stats

| Type     | Efficiency | Decay  | Maintenance | Best For |
|----------|------------|--------|-------------|----------|
| Skeleton | 0.8        | 0.02/s | 0.08 bone/s | Morgue, Graveyard |
| Zombie   | 0.6        | 0.05/s | 0.08 bone/s | Bone Mill |
| Ghoul    | 0.7        | 0.03/s | 0.10 bone/s | Decay Pit |
| Ghost    | 0.9        | 0.01/s | 0.12 bone/s | Necro Factory |
| Vampire  | 1.0        | 0.00/s | 0.15 bone/s | Ritual Chamber |

## 🏭 Building Stats

| Building       | Base Cost | Output            | Input       | Preferred Unit |
|----------------|-----------|-------------------|-------------|----------------|
| Graveyard      | 20 bone   | 1.0 corpse/s      | 0.1 bone/s  | Skeleton       |
| Morgue         | 30 bone   | 1.5 bone/s        | 0.2 bone/s  | Skeleton       |
| Bone Mill      | 50 bone   | 2.0 flesh/s       | 2.0 bone/s  | Zombie         |
| Necro Factory  | 100 bone  | 0.2 soul/s        | 0.3 bone/s  | Ghost          |
| Ritual Chamber | 150 bone  | 0.1 ritual/s      | 0.5 bone/s  | Vampire        |
| Decay Pit      | 200 bone  | 0.15 fuel/s       | 0.6 bone/s  | Ghoul          |

## 💡 Quick Examples

### Example 1: Bone Mill + 2 Zombies
```text
Base: 2.0 flesh/s output, 2.0 bone/s input
Units: 2 × 0.6 efficiency = 1.2 bonus

Output: 2.0 × (1.0 + 1.2) = 4.4 flesh/s (+120%)
Input:  2.0 × (1 + 1.2 × 0.5) = 3.2 bone/s (+60%)
Net:    2.2 ÷ 1.6 = 1.375x efficiency
```

### Example 2: Morgue + 3 Skeletons
```text
Base: 1.5 bone/s output, 0.2 bone/s input
Units: 3 × 0.8 efficiency = 2.4 bonus

Output: 1.5 × (1.0 + 2.4) = 5.1 bone/s (+240%)
Input:  0.2 × (1 + 2.4 × 0.5) = 0.44 bone/s (+120%)
Net:    3.4 ÷ 2.2 = 1.545x efficiency
```

## 🔧 Code Snippets

### Get Building Production & Maintenance
```typescript
import {
  calculateBuildingProduction,
  calculateBuildingMaintenance,
} from '@/lib/game/calculations';

const output = calculateBuildingProduction(
  building.productionRate.bone ?? 0,
  building.efficiency,
  assignedUnits,
);

const input = calculateBuildingMaintenance(
  building.maintenanceCost.bone ?? 0,
  assignedUnits,
);
```

### Debug in Console (Development Only)
```javascript
// Access via window.necroDebug in dev mode
const { buildings, units } = useGameStore.getState();

necroDebug.allBuildings(buildings, units);
necroDebug.resourceFlow(buildings, units);
```

## ⚙️ Tuning Parameters

- `BUILDING_INPUT_SCALING_FACTOR = 0.5` di [`lib/game/constants.ts`](../lib/game/constants.ts)
- `GAME_CONFIG.MAX_UNITS_PER_BUILDING = 5` di [`lib/game/constants.ts`](../lib/game/constants.ts)

## 📚 Related Files

- [`lib/game/simulation.ts`](../lib/game/simulation.ts) — Pure tick & batch offline simulation
- [`lib/game/actions.ts`](../lib/game/actions.ts) — Atomic domain actions & assignment rules
- [`lib/game/calculations.ts`](../lib/game/calculations.ts) — Pure rate & scaling helpers
- [`lib/game/constants.ts`](../lib/game/constants.ts) — Game configuration & metadata
- [`stores/useGameStore.ts`](../stores/useGameStore.ts) — Persisted Zustand game store (v2)
- [`components/ui/BuildingCard.tsx`](../components/ui/BuildingCard.tsx) — Building UI
- [`docs/UNIT_BUILDING_SYSTEM.md`](./UNIT_BUILDING_SYSTEM.md) — Full documentation
