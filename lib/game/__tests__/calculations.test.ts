import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  calculateBuildingEfficiency,
  calculateBuildingMaintenance,
  calculateBuildingProduction,
  calculateBuildingUpgradeCost,
  calculateGamePhase,
  calculateMaintenanceMultiplier,
  calculateOfflineProgress,
  calculateTotalResourceRates,
  calculateUnitCost,
  calculateUnitDecay,
  calculateUnitEfficiencyBonus,
  getBuildingEffectiveStats,
  getMaxUnitsPerBuilding,
  getUnitEffectiveStats,
  shouldUnitGoInsane,
} from '@/lib/game/calculations';
import { BUILDING_STATS, UNIT_COST_SCALING, UNIT_STATS } from '@/lib/game/constants';
import type { Building, Unit, UnitType } from '@/types/game';

function makeUnit(type: UnitType, overrides: Partial<Unit> = {}): Unit {
  const stats = UNIT_STATS[type];
  return {
    id: `${type}-1`,
    type,
    freshness: 100,
    efficiency: stats.efficiency,
    decay_rate: stats.decay_rate,
    insanity_risk: stats.insanity_risk,
    created_at: 0,
    maintenance_cost: { ...stats.maintenance_cost },
    ...overrides,
  };
}

function makeBuilding(
  type: keyof typeof BUILDING_STATS,
  overrides: Partial<Building> = {},
): Building {
  const stats = BUILDING_STATS[type];
  return {
    id: `${type}-1`,
    type,
    level: 1,
    efficiency: 1.0,
    production_rate: { ...stats.production_rate },
    maintenance_cost: { ...stats.maintenance_cost },
    is_active: true,
    created_at: 0,
    assigned_units: [],
    ...overrides,
  };
}

describe('lib/game/calculations (Baseline)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('calculateUnitCost (1.1^n scaling)', () => {
    it('scales skeleton costs across 0, 1, 2, 3, 5 living units', () => {
      const base = UNIT_STATS.skeleton.base_cost;
      expect(calculateUnitCost(base, 0, UNIT_COST_SCALING)).toEqual({ corpse: 1, bone: 5 });
      expect(calculateUnitCost(base, 1, UNIT_COST_SCALING)).toEqual({ corpse: 2, bone: 6 });
      expect(calculateUnitCost(base, 2, UNIT_COST_SCALING)).toEqual({ corpse: 2, bone: 7 });
      expect(calculateUnitCost(base, 3, UNIT_COST_SCALING)).toEqual({ corpse: 2, bone: 7 });
      expect(calculateUnitCost(base, 5, UNIT_COST_SCALING)).toEqual({ corpse: 2, bone: 9 });
    });

    it('drops back down when living count decreases after a unit dies', () => {
      const costAt3 = calculateUnitCost(UNIT_STATS.zombie.base_cost, 3, UNIT_COST_SCALING);
      const costAt2 = calculateUnitCost(UNIT_STATS.zombie.base_cost, 2, UNIT_COST_SCALING);
      expect(costAt3).toEqual({ corpse: 3, bone: 4, flesh: 7 });
      expect(costAt2).toEqual({ corpse: 3, bone: 4, flesh: 7 });
      const costAt5 = calculateUnitCost(UNIT_STATS.zombie.base_cost, 5, UNIT_COST_SCALING);
      const costAt4 = calculateUnitCost(UNIT_STATS.zombie.base_cost, 4, UNIT_COST_SCALING);
      expect(costAt5).toEqual({ corpse: 4, bone: 5, flesh: 9 });
      expect(costAt4).toEqual({ corpse: 3, bone: 5, flesh: 8 });
    });

    it('applies research unitCostReduction when unitType is supplied', () => {
      const cost = calculateUnitCost(
        UNIT_STATS.skeleton.base_cost,
        0,
        UNIT_COST_SCALING,
        ['efficient_necromancy'],
        'skeleton',
      );
      // 1 * 0.8 = 0.8 -> ceil = 1; 5 * 0.8 = 4 -> ceil = 4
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

      // Bone Mill base: 2.0 flesh/s output, 2.0 bone/s input
      expect(calculateBuildingProduction(2.0, 1.0, zombies)).toBeCloseTo(4.4, 10);
      expect(calculateBuildingMaintenance(2.0, zombies)).toBeCloseTo(3.2, 10);
    });

    it('computes Morgue with 3 skeletons accurately', () => {
      const skeletons = [
        makeUnit('skeleton', { id: 's1' }),
        makeUnit('skeleton', { id: 's2' }),
        makeUnit('skeleton', { id: 's3' }),
      ];
      // 1.5 * (1.0 + 2.4) = 5.1; 0.2 * (1 + 2.4 * 0.5) = 0.44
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
      expect(skel.decay_rate).toBeCloseTo(0.02 * 0.5 * 0.7, 10);
    });

    it('stacks building production multipliers and maintenance reduction', () => {
      const morgue = getBuildingEffectiveStats('morgue', [
        'efficient_harvesting',
        'mass_production',
        'optimized_workflow',
      ]);
      expect(morgue.production_rate.bone).toBeCloseTo(1.5 * 1.5 * 1.25, 10);
      expect(morgue.maintenance_cost.bone).toBeCloseTo(0.2 * 0.75, 10);
      expect(morgue.maxUnits).toBe(5);
    });
  });

  describe('calculateTotalResourceRates', () => {
    it('aggregates active buildings, assigned units, and unit upkeep', () => {
      const s1 = makeUnit('skeleton', { id: 's1', assigned_to: 'm1' });
      const morgue = makeBuilding('morgue', { id: 'm1', assigned_units: ['s1'] });
      const haltedGraveyard = makeBuilding('graveyard', { id: 'g1', is_active: false });

      const rates = calculateTotalResourceRates([morgue, haltedGraveyard], [s1], []);
      // Morgue: +1.5*(1+0.8)=+2.7 bone, -0.2*(1+0.4)=-0.28 bone
      // Skeleton upkeep: -0.08 bone
      // Net bone: 2.7 - 0.28 - 0.08 = 2.34
      expect(rates.bone).toBeCloseTo(2.34, 10);
      expect(rates.corpse).toBeUndefined();
    });
  });

  describe('decay, offline progress, game phase, insanity RNG', () => {
    it('calculates unit decay per tick', () => {
      const zombie = makeUnit('zombie');
      expect(calculateUnitDecay(zombie, 1000)).toBeCloseTo(0.05, 10);
      expect(calculateUnitDecay(zombie, 500)).toBeCloseTo(0.025, 10);
    });

    it('calculates offline progress and caps at 28,800 ticks', () => {
      vi.spyOn(Date, 'now').mockReturnValue(1_000_000);
      expect(calculateOfflineProgress(990_000)).toBe(10);
      expect(calculateOfflineProgress(0, 28800)).toBe(1000);

      vi.spyOn(Date, 'now').mockReturnValue(100_000_000);
      expect(calculateOfflineProgress(0, 28800)).toBe(28800);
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

    it('evaluates shouldUnitGoInsane threshold based on freshness', () => {
      const freshSkeleton = makeUnit('skeleton', { freshness: 100 }); // risk = 0.1 / 1000 = 0.0001
      vi.spyOn(Math, 'random').mockReturnValue(0.00005);
      expect(shouldUnitGoInsane(freshSkeleton)).toBe(true);

      vi.spyOn(Math, 'random').mockReturnValue(0.0002);
      expect(shouldUnitGoInsane(freshSkeleton)).toBe(false);
    });
  });
});
