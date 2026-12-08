import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGameStore } from '@/stores/useGameStore';
import { useResearchStore } from '@/stores/useResearchStore';
import { BUILDING_STATS, UNIT_STATS } from '@/lib/game/constants';
import type { Building, BuildingType, Unit, UnitType } from '@/types/game';

function createUnit(id: string, type: UnitType, overrides: Partial<Unit> = {}): Unit {
  const stats = UNIT_STATS[type];
  return {
    id,
    type,
    freshness: 100,
    efficiency: stats.efficiency,
    decayRate: stats.decayRate,
    insanityRisk: stats.insanityRisk,
    createdAt: 1000,
    maintenanceCost: { ...stats.maintenanceCost },
    ...overrides,
  };
}

function createBuilding(
  id: string,
  type: BuildingType,
  overrides: Partial<Building> = {},
): Building {
  const stats = BUILDING_STATS[type];
  return {
    id,
    type,
    level: 1,
    efficiency: 1.0,
    productionRate: { ...stats.productionRate },
    maintenanceCost: { ...stats.maintenanceCost },
    isActive: true,
    createdAt: 1000,
    assignedUnits: [],
    ...overrides,
  };
}

describe('useGameStore.processTick (Golden Parity)', () => {
  beforeEach(() => {
    useGameStore.getState().resetGame();
    useResearchStore.setState({
      completedResearches: [],
      currentResearch: null,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('produces and consumes transactionally for active buildings', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const store = useGameStore.getState();
    store.addResource('bone', 10);
    store.addBuilding(createBuilding('bm-1', 'bone_mill'));
    store.addUnit(createUnit('z-1', 'zombie'));
    store.assignUnitToBuilding('z-1', 'bm-1');

    useGameStore.getState().processTick();
    const after = useGameStore.getState();

    expect(after.resources.flesh).toBeCloseTo(3.2, 10);
    expect(after.resources.bone).toBeCloseTo(7.32, 10);
    expect(after.tick).toBe(1);
    expect(after.stats.uptimeSeconds).toBe(1);
    expect(after.units[0].freshness).toBeCloseTo(99.95, 10);
  });

  it('halts building production without consuming partial inputs when starved', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const store = useGameStore.getState();
    store.addResource('bone', 1.0);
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
    store.addBuilding(createBuilding('bm-1', 'bone_mill', { isActive: false }));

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

    expect(after.resources.bone).toBeCloseTo(1.85, 10);
    expect(after.resources.flesh).toBe(3);
    expect(after.units.map((u) => u.id)).toEqual(['v-immortal']);
    expect(after.unitCurrentCounts.zombie).toBe(0);
    expect(after.unitCurrentCounts.vampire).toBe(1);
    expect(after.buildings[0].assignedUnits).toEqual([]);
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
      stats: { ...s.stats, totalCorpsesProcessed: 1000 },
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
    expect(final.resources.bone).toBeCloseTo(20 + 1.44 * 10, 8);
    expect(final.resources.flesh).toBeCloseTo(3.2 * 10, 8);
    expect(final.units.find((u) => u.id === 'skel-1')?.freshness).toBeCloseTo(100 - 0.02 * 10, 8);
    expect(final.units.find((u) => u.id === 'zomb-1')?.freshness).toBeCloseTo(100 - 0.05 * 10, 8);
    expect(final.resourceRates.bone).toBeCloseTo(1.44, 8);
    expect(final.resourceRates.flesh).toBeCloseTo(3.2, 8);
  });
});
