/**
 * Pure game calculation helpers.
 * All functions are side-effect free and deterministic (with injectable RNG/time).
 */

import {
  BUILDING_METADATA,
  BUILDING_STATS,
  BUILDING_INPUT_SCALING_FACTOR,
  BUILDING_UPGRADE_EFFICIENCY_BASE,
  GAME_CONFIG,
  NATURAL_CORPSE_SPAWN_CHANCE,
  PHASE_THRESHOLDS,
  UNIT_COST_SCALING,
  UNIT_METADATA,
  UNIT_STATS,
} from './constants';
import { RESEARCHES } from './researches';
import {
  BUILDING_TYPES,
  RESOURCE_TYPES,
  UNIT_TYPES,
  type Building,
  type BuildingType,
  type GamePhase,
  type ResourceRates,
  type Resources,
  type ResourceType,
  type Rng,
  type Unit,
  type UnitType,
} from '@/types/game';
import type { ResearchId } from '@/types/research';

export interface EffectiveUnitStats {
  efficiency: number;
  decayRate: number;
  insanityRisk: number;
  maintenanceCost: Partial<Resources>;
  baseCost: Partial<Resources>;
}

export interface EffectiveBuildingStats {
  cost: number;
  productionRate: Partial<Resources>;
  maintenanceCost: Partial<Resources>;
  preferredUnit: UnitType;
  unitBonusDesc: string;
  maxUnits: number;
}

export function getMaxUnitsPerBuilding(completedResearches: readonly string[] = []): number {
  return (
    GAME_CONFIG.MAX_UNITS_PER_BUILDING +
    completedResearches.reduce((total, researchId) => {
      const research = RESEARCHES[researchId as ResearchId];
      return total + (research?.effects.maxUnitsIncrease ?? 0);
    }, 0)
  );
}

export function getUnitEffectiveStats(
  unitType: UnitType,
  completedResearches: readonly string[] = [],
): EffectiveUnitStats {
  const stats = UNIT_STATS[unitType];
  const maintenanceCost: Partial<Resources> = { ...stats.maintenanceCost };
  const baseCost: Partial<Resources> = { ...stats.baseCost };
  let efficiency = stats.efficiency;
  let decayRate = stats.decayRate;

  for (const researchId of completedResearches) {
    const effects = RESEARCHES[researchId as ResearchId]?.effects;
    if (!effects) continue;

    const efficiencyBonus = effects.unitEfficiencyBonus?.[unitType];
    if (efficiencyBonus) {
      efficiency += efficiencyBonus;
    }

    const decayReduction = effects.decayRateReduction?.[unitType];
    if (decayReduction) {
      decayRate *= 1 - decayReduction;
    }

    const costReduction = effects.unitCostReduction?.[unitType];
    if (costReduction) {
      for (const [resource, cost] of Object.entries(baseCost) as [ResourceType, number | undefined][]) {
        if (cost) {
          baseCost[resource] = cost * (1 - costReduction);
        }
      }
    }
  }

  return {
    efficiency,
    decayRate,
    insanityRisk: stats.insanityRisk,
    maintenanceCost,
    baseCost,
  };
}

export function getBuildingEffectiveStats(
  buildingType: BuildingType,
  completedResearches: readonly string[] = [],
): EffectiveBuildingStats {
  const stats = BUILDING_STATS[buildingType];
  const productionRate: Partial<Resources> = { ...stats.productionRate };
  const maintenanceCost: Partial<Resources> = { ...stats.maintenanceCost };

  for (const researchId of completedResearches) {
    const effects = RESEARCHES[researchId as ResearchId]?.effects;
    if (!effects) continue;

    const productionMultiplier = effects.buildingProductionMultiplier?.[buildingType];
    if (productionMultiplier) {
      for (const [resource, rate] of Object.entries(productionRate) as [ResourceType, number | undefined][]) {
        if (rate) {
          productionRate[resource] = rate * productionMultiplier;
        }
      }
    }

    if (effects.maintenanceReduction) {
      for (const [resource, cost] of Object.entries(maintenanceCost) as [ResourceType, number | undefined][]) {
        if (cost) {
          maintenanceCost[resource] = cost * (1 - effects.maintenanceReduction);
        }
      }
    }
  }

  return {
    cost: stats.cost,
    productionRate,
    maintenanceCost,
    preferredUnit: stats.preferredUnit,
    unitBonusDesc: stats.unitBonusDesc,
    maxUnits: getMaxUnitsPerBuilding(completedResearches),
  };
}

/**
 * Index units by ID for O(1) lookups during rate calculations and simulation ticks.
 */
export function indexUnitsById(units: readonly Unit[]): Map<string, Unit> {
  const map = new Map<string, Unit>();
  for (const unit of units) {
    map.set(unit.id, unit);
  }
  return map;
}

/**
 * Calculate total net resource rates per second across all active buildings and units.
 */
export function calculateTotalResourceRates(
  buildings: readonly Building[],
  units: readonly Unit[],
  completedResearches: readonly string[] = [],
): ResourceRates {
  const rates: ResourceRates = {};
  const unitsById = indexUnitsById(units);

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

  for (const building of buildings) {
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

    for (const [resource, rate] of Object.entries(buildingStats.productionRate) as [
      ResourceType,
      number | undefined,
    ][]) {
      if (rate && rate > 0) {
        rates[resource] = (rates[resource] ?? 0) + rate * totalEfficiency;
      }
    }

    for (const [resource, cost] of Object.entries(buildingStats.maintenanceCost) as [
      ResourceType,
      number | undefined,
    ][]) {
      if (cost && cost > 0) {
        rates[resource] = (rates[resource] ?? 0) - cost * maintenanceMultiplier;
      }
    }
  }

  for (const unit of units) {
    const unitStats = getCachedUnitStats(unit.type);
    for (const [resource, cost] of Object.entries(unitStats.maintenanceCost) as [
      ResourceType,
      number | undefined,
    ][]) {
      if (cost && cost > 0) {
        rates[resource] = (rates[resource] ?? 0) - cost;
      }
    }
  }

  return rates;
}

/**
 * Calculate decay damage for a single unit over tickDuration ms.
 */
export function calculateUnitDecay(unit: Unit, tickDuration: number = GAME_CONFIG.TICK_INTERVAL): number {
  return (unit.decayRate * tickDuration) / 1000;
}

/**
 * Calculate total raw maintenance cost per tick for a list of units.
 */
export function calculateMaintenanceCost(units: readonly Unit[]): Partial<Resources> {
  const result: Partial<Resources> = {};
  for (const unit of units) {
    for (const [resource, cost] of Object.entries(unit.maintenanceCost) as [
      ResourceType,
      number | undefined,
    ][]) {
      if (cost) {
        result[resource] = (result[resource] ?? 0) + cost;
      }
    }
  }
  return result;
}

/**
 * Evaluate whether a unit goes insane on a tick using an injectable RNG.
 */
export function shouldUnitGoInsane(unit: Unit, rng: Rng = Math.random): boolean {
  const stats = UNIT_STATS[unit.type];
  const freshnessFactor = 1 - unit.freshness / 100;
  const actualRisk = stats.insanityRisk * (1 + freshnessFactor * 2);
  return rng() < actualRisk / 1000;
}

/**
 * Determine progression phase from total corpses processed.
 */
export function calculateGamePhase(totalCorpsesProcessed: number): GamePhase {
  if (totalCorpsesProcessed < PHASE_THRESHOLDS.mid) return 'early';
  if (totalCorpsesProcessed < PHASE_THRESHOLDS.late) return 'mid';
  if (totalCorpsesProcessed < PHASE_THRESHOLDS.endgame) return 'late';
  return 'endgame';
}

/**
 * Calculate capped offline ticks from lastSavedTime and current timestamp.
 */
export function calculateOfflineProgress(
  lastSavedTime: number,
  maxOfflineTicks: number = GAME_CONFIG.OFFLINE_PROGRESS_CAP,
  now: number = Date.now(),
): number {
  const deltaMs = now - lastSavedTime;
  const deltaTicks = Math.max(0, Math.floor(deltaMs / 1000));
  return Math.min(deltaTicks, maxOfflineTicks);
}

/**
 * Calculate building efficiency multiplier for a given level: 1.2^(level - 1).
 */
export function calculateBuildingEfficiency(level: number): number {
  return Math.pow(BUILDING_UPGRADE_EFFICIENCY_BASE, level - 1);
}

/**
 * Calculate bone cost to upgrade a building to newLevel: ceil(baseCost * newLevel^1.5).
 */
export function calculateBuildingUpgradeCost(buildingType: BuildingType, newLevel: number): number {
  return Math.ceil(
    BUILDING_STATS[buildingType].cost *
      Math.pow(newLevel, GAME_CONFIG.BUILDING_UPGRADE_COST_POWER),
  );
}

/**
 * Sum efficiency across a list of units.
 */
export function calculateUnitEfficiencyBonus(units: readonly Pick<Unit, 'efficiency'>[]): number {
  let sum = 0;
  for (const unit of units) {
    sum += unit.efficiency;
  }
  return sum;
}

/**
 * Calculate building input scaling multiplier: 1 + unitBonus * 0.5.
 */
export function calculateMaintenanceMultiplier(unitEfficiencyBonus: number): number {
  return 1 + unitEfficiencyBonus * BUILDING_INPUT_SCALING_FACTOR;
}

export function calculateBuildingProduction(
  baseRate: number,
  buildingEfficiency: number,
  assignedUnits: readonly Pick<Unit, 'efficiency'>[],
): number {
  const unitBonus = calculateUnitEfficiencyBonus(assignedUnits);
  return baseRate * (buildingEfficiency + unitBonus);
}

export function calculateBuildingMaintenance(
  baseCost: number,
  assignedUnits: readonly Pick<Unit, 'efficiency'>[],
): number {
  const unitBonus = calculateUnitEfficiencyBonus(assignedUnits);
  return baseCost * calculateMaintenanceMultiplier(unitBonus);
}

/**
 * Calculate scaled unit creation cost: ceil(effectiveBaseCost * costScaling^currentCount).
 */
export function calculateUnitCost(
  baseCost: Partial<Resources>,
  currentCount: number,
  costScaling: number = UNIT_COST_SCALING,
  completedResearches: readonly string[] = [],
  unitType?: UnitType,
): Partial<Resources> {
  const multiplier = Math.pow(costScaling, currentCount);
  const sourceCost = unitType
    ? getUnitEffectiveStats(unitType, completedResearches).baseCost
    : baseCost;
  const scaledCost: Partial<Resources> = {};

  for (const [resource, amount] of Object.entries(sourceCost) as [
    ResourceType,
    number | undefined,
  ][]) {
    if (amount) {
      scaledCost[resource] = Math.ceil(amount * multiplier);
    }
  }

  return scaledCost;
}

export interface GroupedBuildingRates {
  output: Partial<Resources>;
  input: Partial<Resources>;
  nextLevelOutput: Partial<Resources>;
  unitEfficiencyBonus: number;
  baseBuildingEfficiencySum: number;
  isInputStarved: (resources: Resources) => boolean;
}

/**
 * Compute exact aggregate production, upkeep, and starvation state for a group of buildings
 * (typically same type and level) using their real assigned units.
 */
export function calculateGroupedBuildingRates(
  groupBuildings: readonly Building[],
  unitsById: ReadonlyMap<string, Unit>,
  completedResearches: readonly string[] = [],
): GroupedBuildingRates {
  const output: Partial<Resources> = {};
  const input: Partial<Resources> = {};
  const nextLevelOutput: Partial<Resources> = {};

  if (groupBuildings.length === 0) {
    return {
      output,
      input,
      nextLevelOutput,
      unitEfficiencyBonus: 0,
      baseBuildingEfficiencySum: 0,
      isInputStarved: () => false,
    };
  }

  const buildingType = groupBuildings[0].type;
  const buildingStats = getBuildingEffectiveStats(buildingType, completedResearches);
  const unitEffCache = new Map<UnitType, number>();
  const getUnitEff = (type: UnitType): number => {
    let cached = unitEffCache.get(type);
    if (cached === undefined) {
      cached = getUnitEffectiveStats(type, completedResearches).efficiency;
      unitEffCache.set(type, cached);
    }
    return cached;
  };

  let unitEfficiencyBonus = 0;
  let baseBuildingEfficiencySum = 0;
  const perActiveBuildingCosts: Partial<Resources>[] = [];

  for (const building of groupBuildings) {
    let buildingUnitBonus = 0;
    for (const unitId of building.assignedUnits) {
      const unit = unitsById.get(unitId);
      if (unit) {
        buildingUnitBonus += getUnitEff(unit.type);
      }
    }

    unitEfficiencyBonus += buildingUnitBonus;
    baseBuildingEfficiencySum += building.efficiency;

    const totalEfficiency = building.efficiency + buildingUnitBonus;
    const maintenanceMultiplier = calculateMaintenanceMultiplier(buildingUnitBonus);
    const nextEff =
      building.level < GAME_CONFIG.MAX_BUILDING_LEVEL
        ? calculateBuildingEfficiency(building.level + 1)
        : building.efficiency;
    const nextTotalEfficiency = nextEff + buildingUnitBonus;

    for (const [res, rate] of Object.entries(buildingStats.productionRate) as [
      ResourceType,
      number | undefined,
    ][]) {
      if (rate && rate > 0) {
        output[res] = (output[res] ?? 0) + rate * totalEfficiency;
        nextLevelOutput[res] = (nextLevelOutput[res] ?? 0) + rate * nextTotalEfficiency;
      }
    }

    const singleBuildingCost: Partial<Resources> = {};
    for (const [res, cost] of Object.entries(buildingStats.maintenanceCost) as [
      ResourceType,
      number | undefined,
    ][]) {
      if (cost && cost > 0) {
        const scaledCost = cost * maintenanceMultiplier;
        input[res] = (input[res] ?? 0) + scaledCost;
        singleBuildingCost[res] = scaledCost;
      }
    }

    if (building.isActive) {
      perActiveBuildingCosts.push(singleBuildingCost);
    }
  }

  return {
    output,
    input,
    nextLevelOutput,
    unitEfficiencyBonus,
    baseBuildingEfficiencySum,
    isInputStarved: (resources: Resources) =>
      perActiveBuildingCosts.some((costMap) =>
        (Object.entries(costMap) as [ResourceType, number | undefined][]).some(
          ([res, amt]) => amt !== undefined && resources[res] < amt,
        ),
      ),
  };
}

export interface ResourceFlowItem {
  resource: ResourceType;
  totalGained: number;
  totalSpent: number;
  gains: { source: string; rate: number }[];
  losses: { sink: string; rate: number }[];
}

/**
 * Calculate detailed inflow and outflow breakdown across all active buildings and units.
 * Matches runtime processTick calculations (including research modifiers and per-building efficiency).
 */
export function calculateResourceFlowBreakdown(
  buildings: readonly Building[],
  units: readonly Unit[],
  completedResearches: readonly string[] = [],
): Record<ResourceType, ResourceFlowItem> {
  const result = {} as Record<ResourceType, ResourceFlowItem>;
  for (const res of RESOURCE_TYPES) {
    result[res] = {
      resource: res,
      totalGained: 0,
      totalSpent: 0,
      gains: [],
      losses: [],
    };
  }

  const unitsById = indexUnitsById(units);
  const unitEffCache = new Map<UnitType, EffectiveUnitStats>();
  const getCachedUnitStats = (type: UnitType) => {
    let cached = unitEffCache.get(type);
    if (!cached) {
      cached = getUnitEffectiveStats(type, completedResearches);
      unitEffCache.set(type, cached);
    }
    return cached;
  };

  for (const bType of BUILDING_TYPES) {
    const activeOfType = buildings.filter((b) => b.isActive && b.type === bType);
    if (activeOfType.length === 0) continue;

    const buildingStats = getBuildingEffectiveStats(bType, completedResearches);
    const bName = BUILDING_METADATA[bType].shortLabel;
    const count = activeOfType.length;

    const typeGains: Partial<Resources> = {};
    const typeLosses: Partial<Resources> = {};

    for (const building of activeOfType) {
      let unitBonus = 0;
      for (const unitId of building.assignedUnits) {
        const unit = unitsById.get(unitId);
        if (unit) {
          unitBonus += getCachedUnitStats(unit.type).efficiency;
        }
      }

      const totalEfficiency = building.efficiency + unitBonus;
      const maintenanceMultiplier = calculateMaintenanceMultiplier(unitBonus);

      for (const [res, rate] of Object.entries(buildingStats.productionRate) as [
        ResourceType,
        number | undefined,
      ][]) {
        if (rate && rate > 0) {
          typeGains[res] = (typeGains[res] ?? 0) + rate * totalEfficiency;
        }
      }

      for (const [res, cost] of Object.entries(buildingStats.maintenanceCost) as [
        ResourceType,
        number | undefined,
      ][]) {
        if (cost && cost > 0) {
          typeLosses[res] = (typeLosses[res] ?? 0) + cost * maintenanceMultiplier;
        }
      }
    }

    for (const [res, amount] of Object.entries(typeGains) as [ResourceType, number | undefined][]) {
      if (amount && amount > 0) {
        result[res].totalGained += amount;
        result[res].gains.push({ source: `${bName} (${count}x)`, rate: amount });
      }
    }

    for (const [res, amount] of Object.entries(typeLosses) as [ResourceType, number | undefined][]) {
      if (amount && amount > 0) {
        result[res].totalSpent += amount;
        result[res].losses.push({ sink: `${bName} Input (${count}x)`, rate: amount });
      }
    }
  }

  for (const uType of UNIT_TYPES) {
    const count = units.reduce((acc, u) => (u.type === uType ? acc + 1 : acc), 0);
    if (count === 0) continue;

    const unitStats = getCachedUnitStats(uType);
    const label = UNIT_METADATA[uType].pluralLabel;

    for (const [res, cost] of Object.entries(unitStats.maintenanceCost) as [
      ResourceType,
      number | undefined,
    ][]) {
      if (cost && cost > 0) {
        const amount = cost * count;
        result[res].totalSpent += amount;
        result[res].losses.push({ sink: `${label} Maintenance (${count}x)`, rate: amount });
      }
    }
  }

  result.corpse.totalGained += NATURAL_CORPSE_SPAWN_CHANCE;
  result.corpse.gains.push({
    source: 'Natural Spawning',
    rate: NATURAL_CORPSE_SPAWN_CHANCE,
  });

  return result;
}
