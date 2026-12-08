import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGameStore } from '@/stores/useGameStore';
import { useResearchStore } from '@/stores/useResearchStore';
import { BUILDING_STATS, UNIT_STATS } from '@/lib/game/constants';
import type { Building, Unit, UnitType } from '@/types/game';

function createUnit(id: string, type: UnitType, overrides: Partial<Unit> = {}): Unit {
  const stats = UNIT_STATS[type];
  return {
    id,
    type,
    freshness: 100,
    efficiency: stats.efficiency,
    decay_rate: stats.decay_rate,
    insanity_risk: stats.insanity_risk,
    created_at: 1000,
    maintenance_cost: { ...stats.maintenance_cost },
    ...overrides,
  };
}

function createBuilding(
  id: string,
  type: keyof typeof BUILDING_STATS,
  overrides: Partial<Building> = {},
): Building {
  const stats = BUILDING_STATS[type];
  return {
    id,
    type,
    level: 1,
    efficiency: 1.0,
    production_rate: { ...stats.production_rate },
    maintenance_cost: { ...stats.maintenance_cost },
    is_active: true,
    created_at: 1000,
    assigned_units: [],
    ...overrides,
  };
}

describe('useGameStore.processTick (Baseline Golden Tests)', () => {
  beforeEach(() => {
    useGameStore.getState().resetGame();
    useResearchStore.setState({
      completedResearches: [],
      currentResearch: null,
      availableResearches: [],
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('produces and consumes transactionally for active buildings', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99); // No natural corpse spawn
    const store = useGameStore.getState();
    store.addResource('bone', 10);
    store.addBuilding(createBuilding('bm-1', 'bone_mill'));
    store.addUnit(createUnit('z-1', 'zombie'));
    store.assignUnitToBuilding('z-1', 'bm-1');

    useGameStore.getState().processTick();
    const after = useGameStore.getState();

    // Bone Mill with 1 zombie (eff 0.6):
    // output = 2.0 * (1.0 + 0.6) = 3.2 flesh
    // input  = 2.0 * (1 + 0.6 * 0.5) = 2.6 bone
    // unit upkeep = 0.08 bone
    // total bone = 10 - 2.6 - 0.08 = 7.32
    expect(after.resources.flesh).toBeCloseTo(3.2, 10);
    expect(after.resources.bone).toBeCloseTo(7.32, 10);
    expect(after.tick).toBe(1);
    expect(after.stats.uptime_seconds).toBe(1);
    expect(after.units[0].freshness).toBeCloseTo(99.95, 10);
  });

  it('halts building production without consuming partial inputs when starved', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const store = useGameStore.getState();
    store.addResource('bone', 1.0); // Bone Mill requires 2.0 bone
    store.addBuilding(createBuilding('bm-1', 'bone_mill'));

    useGameStore.getState().processTick();
    const after = useGameStore.getState();

    expect(after.resources.flesh).toBe(0);
    expect(after.resources.bone).toBeCloseTo(1.0, 10);
  });

  it('skips inactive buildings completely', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const store = useGameStore.getState();
    store.addResource('bone', 10);
    store.addBuilding(createBuilding('bm-1', 'bone_mill', { is_active: false }));

    useGameStore.getState().processTick();
    const after = useGameStore.getState();

    expect(after.resources.flesh).toBe(0);
    expect(after.resources.bone).toBe(10);
  });

  it('clamps unit maintenance at 0 and handles unit death salvage + assignment cleanup', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const store = useGameStore.getState();
    store.addBuilding(createBuilding('bm-1', 'bone_mill'));
    store.addUnit(createUnit('z-dying', 'zombie', { freshness: 0.04 }));
    store.addUnit(createUnit('v-immortal', 'vampire', { freshness: 100 }));
    store.assignUnitToBuilding('z-dying', 'bm-1');

    useGameStore.getState().processTick();
    const after = useGameStore.getState();

    // z-dying hits 0 freshness and dies -> +2 bone, +3 flesh; then v-immortal deducts 0.15 bone upkeep
    expect(after.resources.bone).toBeCloseTo(1.85, 10);
    expect(after.resources.flesh).toBe(3);
    expect(after.units.map((u) => u.id)).toEqual(['v-immortal']);
    expect(after.unitCurrentCounts.zombie).toBe(0);
    expect(after.unitCurrentCounts.vampire).toBe(1);
    expect(after.buildings[0].assigned_units).toEqual([]);
  });

  it('spawns 1 natural corpse when Math.random() < 0.01', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.005);
    const initialCorpses = useGameStore.getState().resources.corpse;

    useGameStore.getState().processTick();
    expect(useGameStore.getState().resources.corpse).toBe(initialCorpses + 1);
  });

  it('updates gamePhase and lastSaved on tick 60', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    vi.spyOn(Date, 'now').mockReturnValue(123_456_789);
    useGameStore.setState((s) => ({
      ...s,
      tick: 59,
      stats: { ...s.stats, total_corpses_processed: 1000 },
    }));

    useGameStore.getState().processTick();
    const after = useGameStore.getState();
    expect(after.tick).toBe(60);
    expect(after.gamePhase).toBe('late');
    expect(after.lastSaved).toBe(123_456_789);
  });

  it('matches golden 10-tick multi-building + research snapshot', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    useResearchStore.setState({
      completedResearches: ['basic_necromancy', 'efficient_harvesting'],
      currentResearch: null,
      availableResearches: [],
    });

    const store = useGameStore.getState();
    store.addResource('bone', 20);
    store.addBuilding(createBuilding('morgue-1', 'morgue'));
    store.addBuilding(createBuilding('mill-1', 'bone_mill'));
    store.addUnit(createUnit('skel-1', 'skeleton'));
    store.addUnit(createUnit('zomb-1', 'zombie'));
    store.assignUnitToBuilding('skel-1', 'morgue-1');
    store.assignUnitToBuilding('zomb-1', 'mill-1');

    for (let i = 0; i < 10; i++) {
      useGameStore.getState().processTick();
    }

    const final = useGameStore.getState();
    expect(final.tick).toBe(10);
    // Per tick:
    // Morgue (with basic_necromancy -> skeleton eff 1.0, efficient_harvesting -> 1.5*1.5 = 2.25):
    //   output = 2.25 * (1.0 + 1.0) = +4.5 bone
    //   input  = 0.2 * (1 + 1.0 * 0.5) = -0.3 bone
    // Bone Mill (1 zombie eff 0.6):
    //   output = 2.0 * (1.0 + 0.6) = +3.2 flesh
    //   input  = 2.0 * (1 + 0.6 * 0.5) = -2.6 bone
    // Unit upkeep: -0.08 - 0.08 = -0.16 bone
    // Net per tick: +1.44 bone, +3.2 flesh
    expect(final.resources.bone).toBeCloseTo(20 + 1.44 * 10, 8);
    expect(final.resources.flesh).toBeCloseTo(3.2 * 10, 8);
    expect(final.units.find((u) => u.id === 'skel-1')?.freshness).toBeCloseTo(100 - 0.02 * 10, 8);
    expect(final.units.find((u) => u.id === 'zomb-1')?.freshness).toBeCloseTo(100 - 0.05 * 10, 8);
    expect(final.resourceRates.bone).toBeCloseTo(1.44, 8);
    expect(final.resourceRates.flesh).toBeCloseTo(3.2, 8);
  });
});
