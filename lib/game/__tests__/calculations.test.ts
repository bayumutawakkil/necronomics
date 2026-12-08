import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  calculateBuildingEfficiency,
  calculateBuildingMaintenance,
  calculateBuildingProduction,
  calculateBuildingUpgradeCost,
  calculateGamePhase,
  calculateGroupedBuildingRates,
  calculateMaintenanceMultiplier,
  calculateOfflineProgress,
  calculateResourceFlowBreakdown,
  calculateTotalResourceRates,
  calculateUnitCost,
  calculateUnitDecay,
  calculateUnitEfficiencyBonus,
  getBuildingEffectiveStats,
  getMaxUnitsPerBuilding,
  getUnitEffectiveStats,
  indexUnitsById,
  shouldUnitGoInsane,
} from '@/lib/game/calculations';
import { BUILDING_STATS, UNIT_COST_SCALING, UNIT_STATS } from '@/lib/game/constants';
import { createInitialResources } from '@/lib/game/migration';
import type { Building, BuildingType, Unit, UnitType } from '@/types/game';

function makeUnit(type: UnitType, overrides: Partial<Unit> = {}): Unit {
  const stats = UNIT_STATS[type];
  return {
    id: `${type}-1`,
    type,
    freshness: 100,
    efficiency: stats.efficiency,
    decayRate: stats.decayRate,
    insanityRisk: stats.insanityRisk,
    createdAt: 0,
    maintenanceCost: { ...stats.maintenanceCost },
    ...overrides,
  };
}

function makeBuilding(type: BuildingType, overrides: Partial<Building> = {}): Building {
  const stats = BUILDING_STATS[type];
  return {
    id: `${type}-1`,
    type,
    level: 1,
    efficiency: 1.0,
    productionRate: { ...stats.productionRate },
    maintenanceCost: { ...stats.maintenanceCost },
    isActive: true,
    createdAt: 0,
    assignedUnits: [],
    ...overrides,
  };
}

describe('lib/game/calculations', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('calculateUnitCost (1.1^n scaling)', () => {
    it('scales skeleton costs across 0, 1, 2, 3, 5 living units', () => {
      const base = UNIT_STATS.skeleton.baseCost;
      expect(calculateUnitCost(base, 0, UNIT_COST_SCALING)).toEqual({ corpse: 1, bone: 5 });
      expect(calculateUnitCost(base, 1, UNIT_COST_SCALING)).toEqual({ corpse: 2, bone: 6 });
      expect(calculateUnitCost(base, 2, UNIT_COST_SCALING)).toEqual({ corpse: 2, bone: 7 });
      expect(calculateUnitCost(base, 3, UNIT_COST_SCALING)).toEqual({ corpse: 2, bone: 7 });
      expect(calculateUnitCost(base, 5, UNIT_COST_SCALING)).toEqual({ corpse: 2, bone: 9 });
    });

    it('drops back down when living count decreases after a unit dies', () => {
      const costAt5 = calculateUnitCost(UNIT_STATS.zombie.baseCost, 5, UNIT_COST_SCALING);
      const costAt4 = calculateUnitCost(UNIT_STATS.zombie.baseCost, 4, UNIT_COST_SCALING);
      expect(costAt5).toEqual({ corpse: 4, bone: 5, flesh: 9 });
      expect(costAt4).toEqual({ corpse: 3, bone: 5, flesh: 8 });
    });

    it('applies research unitCostReduction when unitType is supplied', () => {
      const cost = calculateUnitCost(
        UNIT_STATS.skeleton.baseCost,
        0,
        UNIT_COST_SCALING,
        ['efficient_necromancy'],
        'skeleton',
      );
      expect(cost).toEqual({ corpse: 1, bone: 4 });
    });
  });

  describe('building upgrade formulas', () => {
    it('calculates upgrade cost as ceil(baseCost * newLevel^1.5)', () => {
      expect(calculateBuildingUpgradeCost('bone_mill', 2)).toBe(142);
      expect(calculateBuildingUpgradeCost('bone_mill', 3)).toBe(260);
      expect(calculateBuildingUpgradeCost('graveyard', 2)).toBe(57);
      expect(calculateBuildingUpgradeCost('morgue', 2)).toBe(85);
    });

    it('calculates building efficiency as 1.2^(level - 1)', () => {
      expect(calculateBuildingEfficiency(1)).toBeCloseTo(1.0, 10);
      expect(calculateBuildingEfficiency(2)).toBeCloseTo(1.2, 10);
      expect(calculateBuildingEfficiency(3)).toBeCloseTo(1.44, 10);
      expect(calculateBuildingEfficiency(10)).toBeCloseTo(Math.pow(1.2, 9), 10);
    });
  });

  describe('building production & input formulas', () => {
    it('computes unit efficiency bonus and 0.5x maintenance multiplier', () => {
      const zombies = [makeUnit('zombie', { id: 'z1' }), makeUnit('zombie', { id: 'z2' })];
      const bonus = calculateUnitEfficiencyBonus(zombies);
      expect(bonus).toBeCloseTo(1.2, 10);
      expect(calculateMaintenanceMultiplier(bonus)).toBeCloseTo(1.6, 10);

      expect(calculateBuildingProduction(2.0, 1.0, zombies)).toBeCloseTo(4.4, 10);
      expect(calculateBuildingMaintenance(2.0, zombies)).toBeCloseTo(3.2, 10);
    });

    it('computes Morgue with 3 skeletons accurately', () => {
      const skeletons = [
        makeUnit('skeleton', { id: 's1' }),
        makeUnit('skeleton', { id: 's2' }),
        makeUnit('skeleton', { id: 's3' }),
      ];
      expect(calculateBuildingProduction(1.5, 1.0, skeletons)).toBeCloseTo(5.1, 10);
      expect(calculateBuildingMaintenance(0.2, skeletons)).toBeCloseTo(0.44, 10);
    });
  });

  describe('research effective stats', () => {
    it('stacks unit efficiency, decay reduction, and max units per building', () => {
      expect(getMaxUnitsPerBuilding([])).toBe(5);
      expect(getMaxUnitsPerBuilding(['expanded_facilities'])).toBe(7);
      expect(getMaxUnitsPerBuilding(['expanded_facilities', 'mega_structures'])).toBe(10);

      const skel = getUnitEffectiveStats('skeleton', [
        'basic_necromancy',
        'preservation_techniques',
        'eternal_binding',
      ]);
      expect(skel.efficiency).toBeCloseTo(1.0, 10);
      expect(skel.decayRate).toBeCloseTo(0.02 * 0.5 * 0.7, 10);
    });

    it('stacks building production multipliers and maintenance reduction', () => {
      const morgue = getBuildingEffectiveStats('morgue', [
        'efficient_harvesting',
        'mass_production',
        'optimized_workflow',
      ]);
      expect(morgue.productionRate.bone).toBeCloseTo(1.5 * 1.5 * 1.25, 10);
      expect(morgue.maintenanceCost.bone).toBeCloseTo(0.2 * 0.75, 10);
      expect(morgue.maxUnits).toBe(5);
    });
  });

  describe('calculateTotalResourceRates & calculateResourceFlowBreakdown parity', () => {
    it('matches total rates and flow breakdown across multi-level buildings and researches', () => {
      const s1 = makeUnit('skeleton', { id: 's1', assignedTo: 'm1' });
      const s2 = makeUnit('skeleton', { id: 's2', assignedTo: 'm2' });
      const m1 = makeBuilding('morgue', { id: 'm1', level: 1, efficiency: 1.0, assignedUnits: ['s1'] });
      const m2 = makeBuilding('morgue', {
        id: 'm2',
        level: 2,
        efficiency: calculateBuildingEfficiency(2),
        assignedUnits: ['s2'],
      });
      const haltedGraveyard = makeBuilding('graveyard', { id: 'g1', isActive: false });

      const researches = ['basic_necromancy', 'efficient_harvesting', 'optimized_workflow'];
      const buildings = [m1, m2, haltedGraveyard];
      const units = [s1, s2];

      const rates = calculateTotalResourceRates(buildings, units, researches);
      const ledger = calculateResourceFlowBreakdown(buildings, units, researches);

      const ledgerNetBone = ledger.bone.totalGained - ledger.bone.totalSpent;
      expect(ledgerNetBone).toBeCloseTo(rates.bone ?? 0, 10);
      expect(ledger.corpse.totalGained).toBeCloseTo(0.01, 10);
    });
  });

  describe('calculateGroupedBuildingRates', () => {
    it('sums per-building rates accurately without quadratic inflation when count > 1', () => {
      const s1 = makeUnit('skeleton', { id: 's1', assignedTo: 'm1' });
      const s2 = makeUnit('skeleton', { id: 's2', assignedTo: 'm2' });
      const m1 = makeBuilding('morgue', { id: 'm1', assignedUnits: ['s1'] });
      const m2 = makeBuilding('morgue', { id: 'm2', assignedUnits: ['s2'] });
      const grouped = calculateGroupedBuildingRates([m1, m2], indexUnitsById([s1, s2]), []);

      // Each morgue: 1.5 * (1 + 0.8) = 2.7 bone/s; 2 morgues = 5.4 bone/s
      // Each morgue upkeep: 0.2 * (1 + 0.4) = 0.28 bone/s; 2 morgues = 0.56 bone/s
      expect(grouped.output.bone).toBeCloseTo(5.4, 10);
      expect(grouped.input.bone).toBeCloseTo(0.56, 10);

      const res = createInitialResources();
      res.bone = 0.2;
      expect(grouped.isInputStarved(res)).toBe(true);
      res.bone = 0.3;
      expect(grouped.isInputStarved(res)).toBe(false);
    });
  });

  describe('decay, offline progress, game phase, injectable insanity RNG', () => {
    it('calculates unit decay per tick', () => {
      const zombie = makeUnit('zombie');
      expect(calculateUnitDecay(zombie, 1000)).toBeCloseTo(0.05, 10);
      expect(calculateUnitDecay(zombie, 500)).toBeCloseTo(0.025, 10);
    });

    it('calculates offline progress using injectable now and caps at 28,800 ticks', () => {
      expect(calculateOfflineProgress(990_000, 28800, 1_000_000)).toBe(10);
      expect(calculateOfflineProgress(0, 28800, 1_000_000)).toBe(1000);
      expect(calculateOfflineProgress(0, 28800, 100_000_000)).toBe(28800);
      expect(calculateOfflineProgress(2_000_000, 28800, 1_000_000)).toBe(0);
    });

    it('evaluates game phase boundaries accurately', () => {
      expect(calculateGamePhase(0)).toBe('early');
      expect(calculateGamePhase(99)).toBe('early');
      expect(calculateGamePhase(100)).toBe('mid');
      expect(calculateGamePhase(999)).toBe('mid');
      expect(calculateGamePhase(1000)).toBe('late');
      expect(calculateGamePhase(9999)).toBe('late');
      expect(calculateGamePhase(10000)).toBe('endgame');
    });

    it('evaluates shouldUnitGoInsane with injected RNG', () => {
      const freshSkeleton = makeUnit('skeleton', { freshness: 100 });
      expect(shouldUnitGoInsane(freshSkeleton, () => 0.00005)).toBe(true);
      expect(shouldUnitGoInsane(freshSkeleton, () => 0.0002)).toBe(false);
    });
  });
});
