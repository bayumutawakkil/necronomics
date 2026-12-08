import { describe, expect, it } from 'vitest';
import {
  advanceResearchProgressMut,
  simulateOfflineTicks,
  simulateTick,
} from '@/lib/game/simulation';
import { createBuildingEntity, createUnitEntity } from '@/lib/game/actions';
import { createInitialGameState, createInitialResearchState } from '@/lib/game/migration';

describe('lib/game/simulation', () => {
  it('simulateTick is pure and does not mutate input state', () => {
    const initial = createInitialGameState(1000);
    initial.resources.bone = 20;
    const morgue = createBuildingEntity('morgue', 1000, 'm1');
    initial.buildings.push(morgue);

    const next = simulateTick(initial, [], { rng: () => 0.99, now: 2000 });

    expect(initial.tick).toBe(0);
    expect(initial.resources.bone).toBe(20);
    expect(next.tick).toBe(1);
    expect(next.stats.uptimeSeconds).toBe(1);
    expect(next.resources.bone).toBeCloseTo(21.3, 10);
  });

  it('advanceResearchProgressMut completes research at 100% and avoids duplicates', () => {
    const researchState = createInitialResearchState();
    researchState.currentResearch = {
      researchId: 'basic_necromancy', // duration: 30s
      startedAt: 0,
      progress: 0,
    };

    expect(advanceResearchProgressMut(researchState, 15)).toBeNull();
    expect(researchState.currentResearch?.progress).toBeCloseTo(50, 10);

    expect(advanceResearchProgressMut(researchState, 15)).toBe('basic_necromancy');
    expect(researchState.currentResearch).toBeNull();
    expect(researchState.completedResearches).toEqual(['basic_necromancy']);
  });

  it('simulateOfflineTicks advances research mid-offline without inflating uptimeSeconds', () => {
    const game = createInitialGameState(1000);
    game.resources.bone = 100;
    const morgue = createBuildingEntity('morgue', 1000, 'm1');
    const skel = createUnitEntity('skeleton', [], 1000, 's1');
    skel.assignedTo = 'm1';
    morgue.assignedUnits.push('s1');
    game.buildings.push(morgue);
    game.units.push(skel);
    game.unitCurrentCounts.skeleton = 1;
    game.unitCreatedCounts.skeleton = 1;

    const research = createInitialResearchState();
    // basic_necromancy takes 30s (+0.2 skeleton efficiency). Start at 20s remaining (10/30 complete).
    research.currentResearch = {
      researchId: 'basic_necromancy',
      startedAt: 1000,
      progress: (10 / 30) * 100,
    };

    const result = simulateOfflineTicks(game, research, 30, {
      rng: () => 0.99,
      now: 31_000,
    });

    expect(result.ticksSimulated).toBe(30);
    expect(result.completedResearchIds).toEqual(['basic_necromancy']);
    expect(result.researchState.completedResearches).toEqual(['basic_necromancy']);
    expect(result.researchState.currentResearch).toBeNull();
    expect(result.gameState.tick).toBe(30);
    // Offline ticks must NOT inflate online uptimeSeconds
    expect(result.gameState.stats.uptimeSeconds).toBe(0);
    expect(result.gameState.lastSaved).toBe(31_000);

    // First 20 ticks without basic_necromancy:
    //   morgue = 1.5*(1+0.8) - 0.2*(1+0.4) = 2.7 - 0.28 = 2.42; minus 0.08 skel upkeep = +2.34/tick
    // Last 10 ticks WITH basic_necromancy (skeleton eff 1.0):
    //   morgue = 1.5*(1+1.0) - 0.2*(1+0.5) = 3.0 - 0.30 = 2.70; minus 0.08 skel upkeep = +2.62/tick
    const expectedBone = 100 + 20 * 2.34 + 10 * 2.62;
    expect(result.gameState.resources.bone).toBeCloseTo(expectedBone, 8);
    expect(result.gameState.resourceRates.bone).toBeCloseTo(2.62, 8);
  });
});
