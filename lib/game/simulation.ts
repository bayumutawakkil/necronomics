/**
 * Pure simulation tick and offline batch progression.
 * Contains no React or Zustand dependencies.
 */

import {
  calculateGamePhase,
  calculateMaintenanceMultiplier,
  calculateTotalResourceRates,
  getBuildingEffectiveStats,
  getUnitEffectiveStats,
  indexUnitsById,
  type EffectiveBuildingStats,
  type EffectiveUnitStats,
} from './calculations';
import {
  GAME_CONFIG,
  NATURAL_CORPSE_SPAWN_CHANCE,
  UNIT_DEATH_SALVAGE,
} from './constants';
import { RESEARCHES } from './researches';
import type {
  BuildingType,
  GameState,
  ResourceType,
  Rng,
  UnitType,
} from '@/types/game';
import type { ResearchId, ResearchState } from '@/types/research';

export interface TickOptions {
  rng?: Rng;
  now?: number;
  countUptime?: boolean;
  recalculateRates?: boolean;
}

export interface OfflineSimulationResult {
  gameState: GameState;
  researchState: ResearchState;
  ticksSimulated: number;
  completedResearchIds: ResearchId[];
}

/**
 * Mutate a draft GameState in-place for a single 1-second simulation tick.
 * Designed for use inside Immer producers and batch offline loops.
 */
export function applySingleTickMut(
  state: GameState,
  completedResearches: readonly string[],
  options: TickOptions = {},
): void {
  const rng = options.rng ?? Math.random;
  const now = options.now ?? Date.now();
  const countUptime = options.countUptime ?? true;
  const recalculateRates = options.recalculateRates ?? true;

  state.tick += 1;

  if (countUptime) {
    state.stats.uptimeSeconds += 1;
  }

  const unitsById = indexUnitsById(state.units);

  const unitStatsCache = new Map<UnitType, EffectiveUnitStats>();
  const getCachedUnitStats = (type: UnitType): EffectiveUnitStats => {
    let cached = unitStatsCache.get(type);
    if (!cached) {
      cached = getUnitEffectiveStats(type, completedResearches);
      unitStatsCache.set(type, cached);
    }
    return cached;
  };

  const buildingStatsCache = new Map<BuildingType, EffectiveBuildingStats>();
  const getCachedBuildingStats = (type: BuildingType): EffectiveBuildingStats => {
    let cached = buildingStatsCache.get(type);
    if (!cached) {
      cached = getBuildingEffectiveStats(type, completedResearches);
      buildingStatsCache.set(type, cached);
    }
    return cached;
  };

  // Process active building production transactionally per building.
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

    let canProduce = true;
    for (const [resource, cost] of Object.entries(buildingStats.maintenanceCost) as [
      ResourceType,
      number | undefined,
    ][]) {
      if (cost && cost > 0) {
        const scaledCost = cost * maintenanceMultiplier;
        if (state.resources[resource] < scaledCost) {
          canProduce = false;
          break;
        }
      }
    }

    if (canProduce) {
      for (const [resource, cost] of Object.entries(buildingStats.maintenanceCost) as [
        ResourceType,
        number | undefined,
      ][]) {
        if (cost && cost > 0) {
          state.resources[resource] -= cost * maintenanceMultiplier;
        }
      }

      for (const [resource, rate] of Object.entries(buildingStats.productionRate) as [
        ResourceType,
        number | undefined,
      ][]) {
        if (rate && rate > 0) {
          state.resources[resource] += rate * totalEfficiency;
        }
      }
    }
  }

  // Process unit decay, upkeep, and death salvage.
  let deadUnitIds: Set<string> | null = null;
  for (const unit of state.units) {
    const unitStats = getCachedUnitStats(unit.type);

    unit.freshness = Math.max(0, unit.freshness - unitStats.decayRate);

    for (const [resource, cost] of Object.entries(unitStats.maintenanceCost) as [
      ResourceType,
      number | undefined,
    ][]) {
      if (cost && cost > 0) {
        state.resources[resource] = Math.max(0, state.resources[resource] - cost);
      }
    }

    if (unit.freshness <= 0) {
      for (const [resource, salvage] of Object.entries(UNIT_DEATH_SALVAGE) as [
        ResourceType,
        number | undefined,
      ][]) {
        if (salvage) {
          state.resources[resource] += salvage;
        }
      }
      state.unitCurrentCounts[unit.type] = Math.max(0, state.unitCurrentCounts[unit.type] - 1);

      if (!deadUnitIds) {
        deadUnitIds = new Set();
      }
      deadUnitIds.add(unit.id);
    }
  }

  if (deadUnitIds) {
    for (const building of state.buildings) {
      if (building.assignedUnits.some((id) => deadUnitIds.has(id))) {
        building.assignedUnits = building.assignedUnits.filter((id) => !deadUnitIds.has(id));
      }
    }
    state.units = state.units.filter((u) => !deadUnitIds.has(u.id));
  }

  // Natural corpse spawning (1% chance per tick).
  if (rng() < NATURAL_CORPSE_SPAWN_CHANCE) {
    state.resources.corpse += 1;
  }

  // Update progression phase.
  state.gamePhase = calculateGamePhase(state.stats.totalCorpsesProcessed);

  // Recalculate resource rates for UI display.
  if (recalculateRates) {
    state.resourceRates = calculateTotalResourceRates(
      state.buildings,
      state.units,
      completedResearches,
    );
  }

  // Update auto-save marker every AUTO_SAVE_INTERVAL ticks.
  if (state.tick % GAME_CONFIG.AUTO_SAVE_INTERVAL === 0) {
    state.lastSaved = now;
  }
}

/**
 * Pure non-mutating wrapper around applySingleTickMut.
 */
export function simulateTick(
  state: GameState,
  completedResearches: readonly string[],
  options: TickOptions = {},
): GameState {
  const nextState = structuredClone(state);
  applySingleTickMut(nextState, completedResearches, options);
  return nextState;
}

/**
 * Advance ongoing research by deltaSeconds in-place.
 * Returns the ResearchId if it completed on this step, otherwise null.
 */
export function advanceResearchProgressMut(
  researchState: ResearchState,
  deltaSeconds: number,
): ResearchId | null {
  if (!researchState.currentResearch) return null;

  const research = RESEARCHES[researchState.currentResearch.researchId];
  if (!research) {
    researchState.currentResearch = null;
    return null;
  }

  researchState.currentResearch.progress += (deltaSeconds / research.duration) * 100;

  if (researchState.currentResearch.progress >= 100 - 1e-6) {
    const completedId = research.id;
    if (!researchState.completedResearches.includes(completedId)) {
      researchState.completedResearches.push(completedId);
    }
    researchState.currentResearch = null;
    return completedId;
  }

  return null;
}

/**
 * Simulate offlineTicks in a single batch without mutating inputs or triggering intermediate renders.
 * Advances both GameState and ResearchState together so mid-offline completions affect subsequent ticks.
 * Offline ticks do not increment online uptimeSeconds.
 */
export function simulateOfflineTicks(
  gameState: GameState,
  researchState: ResearchState,
  offlineTicks: number,
  options: Pick<TickOptions, 'rng' | 'now'> = {},
): OfflineSimulationResult {
  const ticks = Math.max(0, Math.floor(offlineTicks));
  const now = options.now ?? Date.now();
  const rng = options.rng ?? Math.random;

  const nextGame = structuredClone(gameState);
  const nextResearch = structuredClone(researchState);
  const completedResearchIds: ResearchId[] = [];

  for (let i = 0; i < ticks; i++) {
    applySingleTickMut(nextGame, nextResearch.completedResearches, {
      rng,
      now,
      countUptime: false,
      recalculateRates: false,
    });

    const completed = advanceResearchProgressMut(nextResearch, 1);
    if (completed) {
      completedResearchIds.push(completed);
    }
  }

  if (ticks > 0) {
    nextGame.resourceRates = calculateTotalResourceRates(
      nextGame.buildings,
      nextGame.units,
      nextResearch.completedResearches,
    );
    nextGame.lastSaved = now;
  }

  return {
    gameState: nextGame,
    researchState: nextResearch,
    ticksSimulated: ticks,
    completedResearchIds,
  };
}
