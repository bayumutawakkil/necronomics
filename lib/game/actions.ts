/**
 * Pure domain actions, entity factories, and availability queries.
 * Designed to run inside Zustand Immer producers or standalone tests without React.
 */

import { v4 as uuidv4 } from 'uuid';
import {
  calculateBuildingEfficiency,
  calculateBuildingUpgradeCost,
  calculateGamePhase,
  calculateUnitCost,
  getMaxUnitsPerBuilding,
  getUnitEffectiveStats,
} from './calculations';
import {
  BUILDING_METADATA,
  BUILDING_STATS,
  BUTCHER_RECIPE,
  GAME_CONFIG,
  HARVEST_YIELD,
  RESOURCE_METADATA,
  UNIT_CORPSES_PROCESSED_ON_RAISE,
  UNIT_COST_SCALING,
  UNIT_METADATA,
  UNIT_STATS,
} from './constants';
import { RESEARCHES } from './researches';
import type {
  ActionResult,
  Building,
  BuildingType,
  GameState,
  Resources,
  ResourceType,
  Unit,
  UnitType,
} from '@/types/game';
import type { ResearchId, ResearchStatus } from '@/types/research';

export interface UnlockStatus {
  unlocked: boolean;
  current: number;
  target: number;
  unitLabel: 'corpses' | 'buildings';
  message: string;
}

export function createUnitEntity(
  type: UnitType,
  completedResearches: readonly string[] = [],
  now: number = Date.now(),
  id: string = uuidv4(),
): Unit {
  const stats = getUnitEffectiveStats(type, completedResearches);
  return {
    id,
    type,
    freshness: 100,
    efficiency: stats.efficiency,
    decayRate: stats.decayRate,
    insanityRisk: stats.insanityRisk,
    createdAt: now,
    maintenanceCost: { ...stats.maintenanceCost },
  };
}

export function createBuildingEntity(
  type: BuildingType,
  now: number = Date.now(),
  id: string = uuidv4(),
): Building {
  const bStats = BUILDING_STATS[type];
  return {
    id,
    type,
    level: 1,
    efficiency: 1.0,
    productionRate: { ...bStats.productionRate },
    maintenanceCost: { ...bStats.maintenanceCost },
    isActive: true,
    createdAt: now,
    assignedUnits: [],
  };
}

export function hasResources(
  resources: Resources,
  required: Partial<Resources>,
): boolean {
  return (Object.entries(required) as [ResourceType, number | undefined][]).every(
    ([type, amount]) => resources[type] >= (amount ?? 0),
  );
}

export function deductResourcesMut(
  resources: Resources,
  cost: Partial<Resources>,
): boolean {
  if (!hasResources(resources, cost)) return false;

  for (const [type, amount] of Object.entries(cost) as [ResourceType, number | undefined][]) {
    if (amount && amount > 0) {
      resources[type] -= amount;
    }
  }
  return true;
}

export function addResourcesMut(
  resources: Resources,
  gains: Partial<Resources>,
): void {
  for (const [type, amount] of Object.entries(gains) as [ResourceType, number | undefined][]) {
    if (amount) {
      resources[type] += amount;
    }
  }
}

export function getUnitUnlockStatus(
  type: UnitType,
  stats: GameState['stats'],
): UnlockStatus {
  switch (type) {
    case 'zombie': {
      const unlocked = stats.totalCorpsesProcessed >= GAME_CONFIG.UNLOCK_ZOMBIE;
      return {
        unlocked,
        current: stats.totalCorpsesProcessed,
        target: GAME_CONFIG.UNLOCK_ZOMBIE,
        unitLabel: 'corpses',
        message: `Unlock at ${GAME_CONFIG.UNLOCK_ZOMBIE} corpses (${stats.totalCorpsesProcessed}/${GAME_CONFIG.UNLOCK_ZOMBIE})`,
      };
    }
    case 'ghost': {
      const unlocked = stats.totalBuildingsBuilt >= GAME_CONFIG.UNLOCK_GHOST;
      return {
        unlocked,
        current: stats.totalBuildingsBuilt,
        target: GAME_CONFIG.UNLOCK_GHOST,
        unitLabel: 'buildings',
        message: `Unlock at ${GAME_CONFIG.UNLOCK_GHOST} buildings (${stats.totalBuildingsBuilt}/${GAME_CONFIG.UNLOCK_GHOST})`,
      };
    }
    case 'vampire': {
      const unlocked = stats.totalBuildingsBuilt >= GAME_CONFIG.UNLOCK_VAMPIRE;
      return {
        unlocked,
        current: stats.totalBuildingsBuilt,
        target: GAME_CONFIG.UNLOCK_VAMPIRE,
        unitLabel: 'buildings',
        message: `Unlock at ${GAME_CONFIG.UNLOCK_VAMPIRE} buildings (${stats.totalBuildingsBuilt}/${GAME_CONFIG.UNLOCK_VAMPIRE})`,
      };
    }
    case 'skeleton':
    case 'ghoul':
      return {
        unlocked: true,
        current: 0,
        target: 0,
        unitLabel: 'corpses',
        message: '',
      };
  }
}

export function harvestCorpseMut(state: GameState): ActionResult {
  addResourcesMut(state.resources, HARVEST_YIELD);
  return {
    success: true,
    message: 'Harvested 1 corpse!',
  };
}

export function butcherCorpseMut(state: GameState): ActionResult {
  if (!deductResourcesMut(state.resources, BUTCHER_RECIPE.input)) {
    return {
      success: false,
      reason: 'insufficient_resources',
      message: 'Need 5 corpses!',
    };
  }

  addResourcesMut(state.resources, BUTCHER_RECIPE.output);
  state.stats.totalCorpsesProcessed += BUTCHER_RECIPE.corpsesProcessed;
  state.gamePhase = calculateGamePhase(state.stats.totalCorpsesProcessed);

  return {
    success: true,
    message: 'Butchered: 5 corpses -> 8 bone + 4 flesh',
  };
}

export function raiseUnitMut(
  state: GameState,
  type: UnitType,
  completedResearches: readonly string[] = [],
  now: number = Date.now(),
): ActionResult<Unit> {
  const unlock = getUnitUnlockStatus(type, state.stats);
  if (!unlock.unlocked) {
    return {
      success: false,
      reason: 'locked',
      message: unlock.message,
    };
  }

  const cost = calculateUnitCost(
    UNIT_STATS[type].baseCost,
    state.unitCurrentCounts[type],
    UNIT_COST_SCALING,
    completedResearches,
    type,
  );

  if (!deductResourcesMut(state.resources, cost)) {
    const costStr = (Object.entries(cost) as [ResourceType, number | undefined][])
      .filter(([, amt]) => (amt ?? 0) > 0)
      .map(([res, amt]) => `${amt} ${RESOURCE_METADATA[res].shortLabel}`)
      .join(' + ');
    return {
      success: false,
      reason: 'insufficient_resources',
      message: `Need: ${costStr}`,
    };
  }

  const corpsesProcessedDelta = UNIT_CORPSES_PROCESSED_ON_RAISE[type];
  if (corpsesProcessedDelta > 0) {
    state.stats.totalCorpsesProcessed += corpsesProcessedDelta;
    state.gamePhase = calculateGamePhase(state.stats.totalCorpsesProcessed);
  }

  const unit = createUnitEntity(type, completedResearches, now);
  state.units.push(unit);
  state.stats.totalUndeadCreated += 1;
  state.unitCurrentCounts[type] += 1;
  state.unitCreatedCounts[type] += 1;

  const meta = UNIT_METADATA[type];
  return {
    success: true,
    message: `${meta.label} ${meta.raiseVerb}! Assign to ${meta.role}.`,
    data: unit,
  };
}

export function buildFacilityMut(
  state: GameState,
  type: BuildingType,
  now: number = Date.now(),
): ActionResult<Building> {
  const cost = BUILDING_STATS[type].cost;
  if (state.resources.bone < cost) {
    return {
      success: false,
      reason: 'insufficient_resources',
      message: `Need: ${cost} bone`,
    };
  }

  state.resources.bone -= cost;
  const building = createBuildingEntity(type, now);
  state.buildings.push(building);
  state.stats.totalBuildingsBuilt += 1;

  const meta = BUILDING_METADATA[type];
  const workerMeta = UNIT_METADATA[BUILDING_STATS[type].preferredUnit];
  return {
    success: true,
    message: `${meta.label} built! Assign ${workerMeta.pluralLabel.toLowerCase()}.`,
    data: building,
  };
}

export function upgradeBuildingMut(
  state: GameState,
  buildingId: string,
): ActionResult<Building> {
  const building = state.buildings.find((item) => item.id === buildingId);
  if (!building) {
    return {
      success: false,
      reason: 'not_found',
      message: 'Building not found.',
    };
  }

  if (building.level >= GAME_CONFIG.MAX_BUILDING_LEVEL) {
    return {
      success: false,
      reason: 'max_level',
      message: 'Building is already at maximum level.',
    };
  }

  const newLevel = building.level + 1;
  const cost = calculateBuildingUpgradeCost(building.type, newLevel);
  if (state.resources.bone < cost) {
    return {
      success: false,
      reason: 'insufficient_resources',
      message: `Need ${cost} bone to upgrade to level ${newLevel}.`,
    };
  }

  state.resources.bone -= cost;
  building.level = newLevel;
  building.efficiency = calculateBuildingEfficiency(newLevel);

  return {
    success: true,
    message: `${BUILDING_METADATA[building.type].label} upgraded to level ${newLevel}.`,
    data: building,
  };
}

export function assignUnitToBuildingMut(
  state: GameState,
  unitId: string,
  buildingId: string,
  completedResearches: readonly string[] = [],
): ActionResult {
  const unit = state.units.find((u) => u.id === unitId);
  const building = state.buildings.find((b) => b.id === buildingId);

  if (!unit || !building) {
    return {
      success: false,
      reason: 'not_found',
      message: 'Unit or building not found.',
    };
  }

  if (unit.assignedTo === buildingId) {
    return {
      success: false,
      reason: 'already_assigned',
      message: 'Unit is already assigned to this building.',
    };
  }

  const maxSlots = getMaxUnitsPerBuilding(completedResearches);
  if (building.assignedUnits.length >= maxSlots) {
    return {
      success: false,
      reason: 'slots_full',
      message: `No available slots in ${BUILDING_METADATA[building.type].label}.`,
    };
  }

  if (unit.assignedTo) {
    const prevBuilding = state.buildings.find((b) => b.id === unit.assignedTo);
    if (prevBuilding) {
      prevBuilding.assignedUnits = prevBuilding.assignedUnits.filter((id) => id !== unitId);
    }
  }

  unit.assignedTo = buildingId;
  if (!building.assignedUnits.includes(unitId)) {
    building.assignedUnits.push(unitId);
  }

  return {
    success: true,
    message: `${UNIT_METADATA[unit.type].label} assigned to ${BUILDING_METADATA[building.type].label}`,
  };
}

export function assignPreferredWorkerMut(
  state: GameState,
  buildingType: BuildingType,
  completedResearches: readonly string[] = [],
  targetLevel?: number,
): ActionResult {
  const preferredUnitType = BUILDING_STATS[buildingType].preferredUnit;
  const idleUnit = state.units.find((u) => u.type === preferredUnitType && !u.assignedTo);
  if (!idleUnit) {
    return {
      success: false,
      reason: 'no_idle_workers',
      message: `No idle ${preferredUnitType}s available!`,
    };
  }

  const maxSlots = getMaxUnitsPerBuilding(completedResearches);
  const availableBuilding = state.buildings.find(
    (b) =>
      b.type === buildingType &&
      (targetLevel === undefined || b.level === targetLevel) &&
      b.assignedUnits.length < maxSlots,
  );

  if (!availableBuilding) {
    return {
      success: false,
      reason: 'slots_full',
      message: `No available slots in ${BUILDING_METADATA[buildingType].label}!`,
    };
  }

  return assignUnitToBuildingMut(state, idleUnit.id, availableBuilding.id, completedResearches);
}

export function unassignUnitMut(state: GameState, unitId: string): ActionResult {
  const unit = state.units.find((u) => u.id === unitId);
  if (!unit || !unit.assignedTo) {
    return {
      success: false,
      reason: 'not_assigned',
      message: 'Unit is not assigned.',
    };
  }

  const building = state.buildings.find((b) => b.id === unit.assignedTo);
  if (building) {
    building.assignedUnits = building.assignedUnits.filter((id) => id !== unitId);
  }
  unit.assignedTo = undefined;

  return {
    success: true,
    message: 'Unit unassigned.',
  };
}

export function unassignWorkerFromBuildingTypeMut(
  state: GameState,
  buildingType: BuildingType,
  targetLevel?: number,
): ActionResult {
  const matchingBuildingIds = new Set(
    state.buildings
      .filter((b) => b.type === buildingType && (targetLevel === undefined || b.level === targetLevel))
      .map((b) => b.id),
  );

  const assignedUnit = state.units.find(
    (u) => u.assignedTo !== undefined && matchingBuildingIds.has(u.assignedTo),
  );

  if (!assignedUnit) {
    return {
      success: false,
      reason: 'no_assigned_workers',
      message: 'No assigned workers to remove.',
    };
  }

  return unassignUnitMut(state, assignedUnit.id);
}

export function isResearchAvailable(
  researchId: ResearchId,
  completedResearches: readonly ResearchId[],
  corpsesProcessed: number,
  buildingsBuilt: number,
): boolean {
  const research = RESEARCHES[researchId];
  if (!research) return false;

  if (completedResearches.includes(researchId)) return false;

  const prereqsMet = research.prerequisites.every((prereqId) =>
    completedResearches.includes(prereqId),
  );
  if (!prereqsMet) return false;

  if (research.requiredCorpsesProcessed && corpsesProcessed < research.requiredCorpsesProcessed) {
    return false;
  }

  if (research.requiredBuildingsBuilt && buildingsBuilt < research.requiredBuildingsBuilt) {
    return false;
  }

  return true;
}

export function getResearchStatus(
  researchId: ResearchId,
  completedResearches: readonly ResearchId[],
  currentResearchId: ResearchId | null,
  corpsesProcessed: number,
  buildingsBuilt: number,
): ResearchStatus {
  if (completedResearches.includes(researchId)) {
    return 'completed';
  }
  if (currentResearchId === researchId) {
    return 'researching';
  }
  if (isResearchAvailable(researchId, completedResearches, corpsesProcessed, buildingsBuilt)) {
    return 'available';
  }
  return 'locked';
}

export function countAffordableResearches(
  resources: Resources,
  completedResearches: readonly ResearchId[],
  corpsesProcessed: number,
  buildingsBuilt: number,
): number {
  return (Object.values(RESEARCHES)).filter(
    (research) =>
      isResearchAvailable(research.id, completedResearches, corpsesProcessed, buildingsBuilt) &&
      hasResources(resources, research.cost),
  ).length;
}
