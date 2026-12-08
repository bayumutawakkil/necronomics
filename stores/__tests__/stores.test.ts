import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGameStore } from '@/stores/useGameStore';
import { useResearchStore } from '@/stores/useResearchStore';
import { useUIStore } from '@/stores/useUIStore';
import { GAME_CONFIG } from '@/lib/game/constants';

describe('Zustand Stores Integration (Phase 2)', () => {
  beforeEach(() => {
    useGameStore.getState().resetGame();
    useUIStore.getState().clearNotifications();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('removeResource is atomic and leaves resources untouched when insufficient', () => {
    const store = useGameStore.getState();
    expect(store.removeResource('corpse', 4)).toBe(true);
    expect(useGameStore.getState().resources.corpse).toBe(6);

    expect(useGameStore.getState().removeResource('corpse', 10)).toBe(false);
    expect(useGameStore.getState().resources.corpse).toBe(6);
  });

  it('executes harvest, butcher, raiseUnit, buildFacility, upgradeBuilding, and worker assignment atomically', () => {
    const store = useGameStore.getState();
    expect(store.harvestCorpse().success).toBe(true);
    expect(useGameStore.getState().resources.corpse).toBe(11);

    expect(store.butcherCorpse().success).toBe(true);
    expect(useGameStore.getState().resources.corpse).toBe(6);
    expect(useGameStore.getState().resources.bone).toBe(8);
    expect(useGameStore.getState().resources.flesh).toBe(4);

    // Add extra bone to test facility build, upgrade, and worker assignment
    useGameStore.getState().addResource('bone', 200);
    const buildRes = useGameStore.getState().buildFacility('morgue');
    expect(buildRes.success).toBe(true);
    if (!buildRes.success || !buildRes.data) throw new Error('Expected building');

    const upgradeRes = useGameStore.getState().upgradeBuilding(buildRes.data.id);
    expect(upgradeRes.success).toBe(true);
    expect(useGameStore.getState().buildings[0].level).toBe(2);

    const raiseRes = useGameStore.getState().raiseUnit('skeleton');
    expect(raiseRes.success).toBe(true);

    // Target exact level group (2) works; targeting level 1 fails
    expect(useGameStore.getState().assignPreferredWorker('morgue', 1).success).toBe(false);
    expect(useGameStore.getState().assignPreferredWorker('morgue', 2).success).toBe(true);
    expect(useGameStore.getState().buildings[0].assignedUnits).toHaveLength(1);

    expect(useGameStore.getState().unassignWorkerFromBuildingType('morgue', 2).success).toBe(true);
    expect(useGameStore.getState().buildings[0].assignedUnits).toHaveLength(0);
  });

  it('startResearchWithCost validates availability and affordability before deducting resources', () => {
    useGameStore.getState().addResource('bone', 100);

    // Locked prerequisite -> does not spend bone
    const lockedRes = useResearchStore.getState().startResearchWithCost('advanced_reanimation');
    expect(lockedRes.success).toBe(false);
    if (!lockedRes.success) expect(lockedRes.reason).toBe('locked');
    expect(useGameStore.getState().resources.bone).toBe(100);

    // Available & affordable -> deducts 50 bone and starts research
    const startRes = useResearchStore.getState().startResearchWithCost('basic_necromancy');
    expect(startRes.success).toBe(true);
    expect(useGameStore.getState().resources.bone).toBe(50);
    expect(useResearchStore.getState().currentResearch?.researchId).toBe('basic_necromancy');

    // Lab busy -> does not deduct bone
    const busyRes = useResearchStore.getState().startResearchWithCost('efficient_harvesting');
    expect(busyRes.success).toBe(false);
    if (!busyRes.success) expect(busyRes.reason).toBe('lab_busy');
    expect(useGameStore.getState().resources.bone).toBe(50);

    // Cancel and try too-expensive research -> does not deduct bone
    useResearchStore.getState().cancelResearch();
    const poorRes = useResearchStore.getState().startResearchWithCost('efficient_harvesting');
    expect(poorRes.success).toBe(false);
    if (!poorRes.success) expect(poorRes.reason).toBe('insufficient_resources');
    expect(useGameStore.getState().resources.bone).toBe(50);
  });

  it('resetGame synchronizes both game and research stores', () => {
    useGameStore.getState().addResource('bone', 200);
    useResearchStore.getState().startResearchWithCost('basic_necromancy');
    useResearchStore.getState().completeResearch('basic_necromancy');

    useGameStore.getState().resetGame();

    expect(useGameStore.getState().resources.bone).toBe(0);
    expect(useResearchStore.getState().completedResearches).toEqual([]);
    expect(useResearchStore.getState().currentResearch).toBeNull();
  });

  it('applyOfflineProgress updates both stores in a single batch without inflating uptime', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    useGameStore.getState().addResource('bone', 200);
    useGameStore.getState().buildFacility('morgue');
    useResearchStore.getState().startResearchWithCost('basic_necromancy'); // 30s, cost 50 bone

    useGameStore.setState((s) => {
      s.lastSaved = 1000;
    });

    const result = useGameStore.getState().applyOfflineProgress(31_000);
    expect(result).not.toBeNull();
    expect(result?.ticksSimulated).toBe(30);
    expect(result?.completedResearchIds).toEqual(['basic_necromancy']);
    expect(useResearchStore.getState().completedResearches).toEqual(['basic_necromancy']);
    expect(useResearchStore.getState().currentResearch).toBeNull();
    expect(useGameStore.getState().tick).toBe(30);
    expect(useGameStore.getState().stats.uptimeSeconds).toBe(0);
  });

  it('getSaveData returns pure serializable data and loadGame migrates v1 saves', () => {
    const data = useGameStore.getState().getSaveData();
    expect(typeof (data as unknown as Record<string, unknown>).processTick).toBe('undefined');

    useGameStore.getState().loadGame({
      colony_name: 'Restored Crypt',
      resources: { corpse: 77 },
      stats: { total_corpses_processed: 150 },
    });

    const loaded = useGameStore.getState();
    expect(loaded.colonyName).toBe('Restored Crypt');
    expect(loaded.resources.corpse).toBe(77);
    expect(loaded.gamePhase).toBe('mid');
  });

  it('useUIStore caps notifications at 5 and auto-dismisses outside Immer', () => {
    vi.useFakeTimers();
    const ui = useUIStore.getState();

    for (let i = 1; i <= 7; i++) {
      ui.addNotification(`Message ${i}`, 'info');
    }

    const active = useUIStore.getState().notifications;
    expect(active).toHaveLength(5);
    expect(active.map((n) => n.message)).toEqual([
      'Message 3',
      'Message 4',
      'Message 5',
      'Message 6',
      'Message 7',
    ]);

    vi.advanceTimersByTime(GAME_CONFIG.NOTIFICATION_TIMEOUT);
    expect(useUIStore.getState().notifications).toEqual([]);
  });
});
