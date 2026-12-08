import { describe, expect, it } from 'vitest';
import {
  assignPreferredWorkerMut,
  assignUnitToBuildingMut,
  buildFacilityMut,
  butcherCorpseMut,
  countAffordableResearches,
  getResearchStatus,
  harvestCorpseMut,
  raiseUnitMut,
  unassignWorkerFromBuildingTypeMut,
  upgradeBuildingMut,
} from '@/lib/game/actions';
import { GAME_CONFIG } from '@/lib/game/constants';
import { createInitialGameState } from '@/lib/game/migration';

describe('lib/game/actions', () => {
  it('harvestCorpseMut adds 1 corpse', () => {
    const state = createInitialGameState(1000);
    const res = harvestCorpseMut(state);
    expect(res.success).toBe(true);
    expect(state.resources.corpse).toBe(11);
  });

  it('butcherCorpseMut exchanges 5 corpses for 8 bone + 4 flesh and tracks stats', () => {
    const state = createInitialGameState(1000);
    const ok = butcherCorpseMut(state);
    expect(ok.success).toBe(true);
    expect(state.resources.corpse).toBe(5);
    expect(state.resources.bone).toBe(8);
    expect(state.resources.flesh).toBe(4);
    expect(state.stats.totalCorpsesProcessed).toBe(5);

    const ok2 = butcherCorpseMut(state);
    expect(ok2.success).toBe(true);
    const fail = butcherCorpseMut(state);
    expect(fail.success).toBe(false);
    if (!fail.success) {
      expect(fail.reason).toBe('insufficient_resources');
    }
  });

  it('raiseUnitMut enforces unlocks, scaling cost, and corpse processing counts', () => {
    const state = createInitialGameState(1000);
    state.resources.corpse = 50;
    state.resources.bone = 50;
    state.resources.flesh = 50;

    // Zombie locked before 50 corpses processed
    const locked = raiseUnitMut(state, 'zombie', []);
    expect(locked.success).toBe(false);
    if (!locked.success) {
      expect(locked.reason).toBe('locked');
    }

    // Skeleton unlocked from start: cost 1 corpse + 5 bone, +1 corpse processed
    const raised1 = raiseUnitMut(state, 'skeleton', [], 2000);
    expect(raised1.success).toBe(true);
    expect(state.unitCurrentCounts.skeleton).toBe(1);
    expect(state.unitCreatedCounts.skeleton).toBe(1);
    expect(state.stats.totalCorpsesProcessed).toBe(1);
    expect(state.resources.corpse).toBe(49);
    expect(state.resources.bone).toBe(45);

    // Second skeleton scales by 1.1^1: ceil(1.1)=2 corpse, ceil(5.5)=6 bone
    const raised2 = raiseUnitMut(state, 'skeleton', [], 2000);
    expect(raised2.success).toBe(true);
    expect(state.resources.corpse).toBe(47);
    expect(state.resources.bone).toBe(39);

    // Ghoul is unlocked and adds 3 corpses processed
    const ghoul = raiseUnitMut(state, 'ghoul', [], 2000);
    expect(ghoul.success).toBe(true);
    expect(state.stats.totalCorpsesProcessed).toBe(5);
  });

  it('buildFacilityMut and upgradeBuildingMut enforce bone cost and max level', () => {
    const state = createInitialGameState(1000);
    state.resources.bone = 200;

    const built = buildFacilityMut(state, 'graveyard', 2000);
    expect(built.success).toBe(true);
    expect(state.resources.bone).toBe(180);
    expect(state.stats.totalBuildingsBuilt).toBe(1);
    expect(state.buildings).toHaveLength(1);

    const bId = state.buildings[0].id;
    const upgraded = upgradeBuildingMut(state, bId);
    expect(upgraded.success).toBe(true);
    expect(state.buildings[0].level).toBe(2);
    expect(state.buildings[0].efficiency).toBeCloseTo(1.2, 10);
    expect(state.resources.bone).toBe(180 - 57);

    state.buildings[0].level = GAME_CONFIG.MAX_BUILDING_LEVEL;
    const atMax = upgradeBuildingMut(state, bId);
    expect(atMax.success).toBe(false);
    if (!atMax.success) {
      expect(atMax.reason).toBe('max_level');
    }
  });

  it('assignUnitToBuildingMut strictly enforces max worker slots per building', () => {
    const state = createInitialGameState(1000);
    state.resources.corpse = 500;
    state.resources.bone = 500;
    buildFacilityMut(state, 'morgue', 1000);
    const morgueId = state.buildings[0].id;

    for (let i = 0; i < 6; i++) {
      raiseUnitMut(state, 'skeleton', [], 1000);
    }

    for (let i = 0; i < 5; i++) {
      expect(assignPreferredWorkerMut(state, 'morgue', []).success).toBe(true);
    }

    // 6th assignment fails due to base cap = 5
    const full = assignPreferredWorkerMut(state, 'morgue', []);
    expect(full.success).toBe(false);
    if (!full.success) {
      expect(full.reason).toBe('slots_full');
    }

    // Direct assignUnitToBuildingMut also respects max cap, and allows 6th with expanded_facilities
    expect(assignUnitToBuildingMut(state, state.units[5].id, morgueId, []).success).toBe(false);
    expect(
      assignUnitToBuildingMut(state, state.units[5].id, morgueId, ['expanded_facilities']).success,
    ).toBe(true);

    expect(unassignWorkerFromBuildingTypeMut(state, 'morgue').success).toBe(true);
    expect(state.buildings[0].assignedUnits).toHaveLength(5);
  });

  it('computes research status and affordable count accurately', () => {
    const state = createInitialGameState(1000);
    state.resources.bone = 100;

    expect(getResearchStatus('basic_necromancy', [], null, 0, 0)).toBe('available');
    expect(getResearchStatus('advanced_reanimation', [], null, 0, 0)).toBe('locked');
    expect(getResearchStatus('basic_necromancy', [], 'basic_necromancy', 0, 0)).toBe(
      'researching',
    );
    expect(getResearchStatus('basic_necromancy', ['basic_necromancy'], null, 0, 0)).toBe(
      'completed',
    );

    // With 100 bone: basic_necromancy (50), efficient_harvesting (80), efficient_necromancy (70)
    expect(countAffordableResearches(state.resources, [], 0, 0)).toBe(3);
  });
});
