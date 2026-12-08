/**
 * Save state factories, schema validation, and v1 -> v2 persistence migrations.
 * Ensures backward compatibility with v1 localStorage and Supabase cloud saves.
 */

import { v4 as uuidv4 } from 'uuid';
import { calculateBuildingEfficiency, calculateGamePhase } from './calculations';
import { BUILDING_STATS, GAME_CONFIG, UNIT_STATS } from './constants';
import {
  BUILDING_TYPES,
  GAME_PHASES,
  RESOURCE_TYPES,
  UNIT_TYPES,
  type Building,
  type BuildingType,
  type GamePhase,
  type GameState,
  type ResourceRates,
  type Resources,
  type ResourceType,
  type Unit,
  type UnitType,
} from '@/types/game';
import { RESEARCH_IDS, type ResearchId, type ResearchState } from '@/types/research';

export const GAME_SAVE_VERSION = 2;
export const RESEARCH_SAVE_VERSION = 2;

const UNIT_TYPE_SET = new Set<string>(UNIT_TYPES);
const BUILDING_TYPE_SET = new Set<string>(BUILDING_TYPES);
const RESOURCE_TYPE_SET = new Set<string>(RESOURCE_TYPES);
const GAME_PHASE_SET = new Set<string>(GAME_PHASES);
const RESEARCH_ID_SET = new Set<string>(RESEARCH_IDS);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toFiniteNumber(value: unknown, fallback: number, min = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, value);
}

function toNonEmptyString(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

function sanitizePartialResources(raw: unknown): Partial<Resources> {
  const result: Partial<Resources> = {};
  if (!isRecord(raw)) return result;

  for (const [key, val] of Object.entries(raw)) {
    if (RESOURCE_TYPE_SET.has(key) && typeof val === 'number' && Number.isFinite(val)) {
      result[key as ResourceType] = Math.max(0, val);
    }
  }
  return result;
}

function sanitizeUnit(raw: unknown, now: number): Unit | null {
  if (!isRecord(raw)) return null;
  const rawType = raw.type;
  if (typeof rawType !== 'string' || !UNIT_TYPE_SET.has(rawType)) return null;

  const type = rawType as UnitType;
  const defaults = UNIT_STATS[type];
  const assignedRaw = raw.assignedTo ?? raw.assigned_to;

  return {
    id: typeof raw.id === 'string' && raw.id.length > 0 ? raw.id : uuidv4(),
    type,
    freshness: Math.min(100, toFiniteNumber(raw.freshness, 100, 0)),
    efficiency: toFiniteNumber(raw.efficiency, defaults.efficiency, 0),
    decayRate: toFiniteNumber(raw.decayRate ?? raw.decay_rate, defaults.decayRate, 0),
    insanityRisk: toFiniteNumber(raw.insanityRisk ?? raw.insanity_risk, defaults.insanityRisk, 0),
    createdAt: toFiniteNumber(raw.createdAt ?? raw.created_at, now, 0),
    maintenanceCost: {
      ...defaults.maintenanceCost,
      ...sanitizePartialResources(raw.maintenanceCost ?? raw.maintenance_cost),
    },
    assignedTo: typeof assignedRaw === 'string' && assignedRaw.length > 0 ? assignedRaw : undefined,
  };
}

function sanitizeBuilding(raw: unknown, now: number): Building | null {
  if (!isRecord(raw)) return null;
  const rawType = raw.type;
  if (typeof rawType !== 'string' || !BUILDING_TYPE_SET.has(rawType)) return null;

  const type = rawType as BuildingType;
  const defaults = BUILDING_STATS[type];
  const level = Math.min(
    GAME_CONFIG.MAX_BUILDING_LEVEL,
    Math.max(1, Math.floor(toFiniteNumber(raw.level, 1, 1))),
  );
  const rawAssigned = raw.assignedUnits ?? raw.assigned_units;
  const assignedUnits = Array.isArray(rawAssigned)
    ? Array.from(new Set(rawAssigned.filter((id): id is string => typeof id === 'string' && id.length > 0)))
    : [];

  return {
    id: typeof raw.id === 'string' && raw.id.length > 0 ? raw.id : uuidv4(),
    type,
    level,
    efficiency: toFiniteNumber(raw.efficiency, calculateBuildingEfficiency(level), 0),
    productionRate: {
      ...defaults.productionRate,
      ...sanitizePartialResources(raw.productionRate ?? raw.production_rate),
    },
    maintenanceCost: {
      ...defaults.maintenanceCost,
      ...sanitizePartialResources(raw.maintenanceCost ?? raw.maintenance_cost),
    },
    isActive: typeof (raw.isActive ?? raw.is_active) === 'boolean'
      ? Boolean(raw.isActive ?? raw.is_active)
      : true,
    createdAt: toFiniteNumber(raw.createdAt ?? raw.created_at, now, 0),
    assignedUnits,
  };
}

export function createInitialResources(): Resources {
  return {
    corpse: 10,
    bone: 0,
    flesh: 0,
    soul_residue: 0,
    necrotic_cement: 0,
    biomatter_fuel: 0,
    magic_battery: 0,
    ritual_energy: 0,
  };
}

export function createEmptyUnitCounts(): Record<UnitType, number> {
  return {
    skeleton: 0,
    zombie: 0,
    ghoul: 0,
    ghost: 0,
    vampire: 0,
  };
}

export function createInitialGameState(now: number = Date.now()): GameState {
  return {
    colonyName: 'New Colony',
    saveId: '',
    userId: '',
    resources: createInitialResources(),
    resourceRates: {},
    units: [],
    buildings: [],
    unitCreatedCounts: createEmptyUnitCounts(),
    unitCurrentCounts: createEmptyUnitCounts(),
    tick: 0,
    lastSaved: now,
    gamePhase: 'early',
    stats: {
      totalCorpsesProcessed: 0,
      totalUndeadCreated: 0,
      totalBuildingsBuilt: 0,
      uptimeSeconds: 0,
    },
  };
}

export function createInitialResearchState(): ResearchState {
  return {
    completedResearches: [],
    currentResearch: null,
  };
}

/**
 * Normalize and migrate any v1 (snake_case) or v2 (camelCase) GameState save object.
 * Reconciles unit/building assignment references and recalculates live unitCurrentCounts.
 */
export function migrateGameState(persisted: unknown, fromVersion: number = 1, now: number = Date.now()): GameState {
  void fromVersion;
  const initial = createInitialGameState(now);
  if (!isRecord(persisted)) return initial;

  const resources = createInitialResources();
  if (isRecord(persisted.resources)) {
    for (const res of RESOURCE_TYPES) {
      resources[res] = toFiniteNumber(persisted.resources[res], resources[res], 0);
    }
  }

  const resourceRates: ResourceRates = {};
  if (isRecord(persisted.resourceRates)) {
    for (const res of RESOURCE_TYPES) {
      const rate = persisted.resourceRates[res];
      if (typeof rate === 'number' && Number.isFinite(rate)) {
        resourceRates[res] = rate;
      }
    }
  }

  const units: Unit[] = Array.isArray(persisted.units)
    ? persisted.units.map((u) => sanitizeUnit(u, now)).filter((u): u is Unit => u !== null)
    : [];

  const buildings: Building[] = Array.isArray(persisted.buildings)
    ? persisted.buildings
        .map((b) => sanitizeBuilding(b, now))
        .filter((b): b is Building => b !== null)
    : [];

  // Reconcile bidirectional unit <-> building references.
  const unitIds = new Set(units.map((u) => u.id));
  const buildingIds = new Set(buildings.map((b) => b.id));
  for (const building of buildings) {
    building.assignedUnits = building.assignedUnits.filter((uid) => unitIds.has(uid));
  }
  for (const unit of units) {
    if (unit.assignedTo && !buildingIds.has(unit.assignedTo)) {
      unit.assignedTo = undefined;
    }
  }

  // Recompute unitCurrentCounts directly from live units to fix any historical drift.
  const unitCurrentCounts = createEmptyUnitCounts();
  for (const unit of units) {
    unitCurrentCounts[unit.type] += 1;
  }

  const unitCreatedCounts = createEmptyUnitCounts();
  if (isRecord(persisted.unitCreatedCounts)) {
    for (const type of UNIT_TYPES) {
      unitCreatedCounts[type] = Math.max(
        unitCurrentCounts[type],
        Math.floor(toFiniteNumber(persisted.unitCreatedCounts[type], unitCurrentCounts[type], 0)),
      );
    }
  } else {
    for (const type of UNIT_TYPES) {
      unitCreatedCounts[type] = unitCurrentCounts[type];
    }
  }

  const rawStats = isRecord(persisted.stats) ? persisted.stats : {};
  const statsCorpses = toFiniteNumber(
    rawStats.totalCorpsesProcessed ?? rawStats.total_corpses_processed,
    0,
    0,
  );
  const topLevelCorpses = toFiniteNumber(persisted.totalCorpsesProcessed, 0, 0);
  const totalCorpsesProcessed = Math.max(statsCorpses, topLevelCorpses);

  const rawPhase = persisted.gamePhase;
  const gamePhase: GamePhase =
    typeof rawPhase === 'string' && GAME_PHASE_SET.has(rawPhase)
      ? (rawPhase as GamePhase)
      : calculateGamePhase(totalCorpsesProcessed);

  return {
    colonyName: toNonEmptyString(persisted.colonyName ?? persisted.colony_name, initial.colonyName),
    saveId: toNonEmptyString(persisted.saveId ?? persisted.save_id, ''),
    userId: toNonEmptyString(persisted.userId ?? persisted.user_id, ''),
    resources,
    resourceRates,
    units,
    buildings,
    unitCreatedCounts,
    unitCurrentCounts,
    tick: Math.floor(toFiniteNumber(persisted.tick, 0, 0)),
    lastSaved: toFiniteNumber(persisted.lastSaved, now, 0),
    gamePhase,
    stats: {
      totalCorpsesProcessed,
      totalUndeadCreated: Math.max(
        units.length,
        Math.floor(
          toFiniteNumber(rawStats.totalUndeadCreated ?? rawStats.total_undead_created, units.length, 0),
        ),
      ),
      totalBuildingsBuilt: Math.max(
        buildings.length,
        Math.floor(
          toFiniteNumber(
            rawStats.totalBuildingsBuilt ?? rawStats.total_buildings_built,
            buildings.length,
            0,
          ),
        ),
      ),
      uptimeSeconds: Math.floor(
        toFiniteNumber(rawStats.uptimeSeconds ?? rawStats.uptime_seconds, 0, 0),
      ),
    },
  };
}

/**
 * Normalize and migrate any v1 or v2 ResearchState save object.
 */
export function migrateResearchState(persisted: unknown, fromVersion: number = 1): ResearchState {
  void fromVersion;
  const initial = createInitialResearchState();
  if (!isRecord(persisted)) return initial;

  const completedResearches = Array.isArray(persisted.completedResearches)
    ? Array.from(
        new Set(
          persisted.completedResearches.filter(
            (id): id is ResearchId => typeof id === 'string' && RESEARCH_ID_SET.has(id),
          ),
        ),
      )
    : [];

  let currentResearch: ResearchState['currentResearch'] = null;
  if (isRecord(persisted.currentResearch)) {
    const rawId = persisted.currentResearch.researchId;
    if (
      typeof rawId === 'string' &&
      RESEARCH_ID_SET.has(rawId) &&
      !completedResearches.includes(rawId as ResearchId)
    ) {
      currentResearch = {
        researchId: rawId as ResearchId,
        startedAt: toFiniteNumber(persisted.currentResearch.startedAt, Date.now(), 0),
        progress: Math.min(100, toFiniteNumber(persisted.currentResearch.progress, 0, 0)),
      };
    }
  }

  return {
    completedResearches,
    currentResearch,
  };
}

/**
 * Extract pure serializable GameState data (without store functions).
 */
export function serializeGameState(state: GameState): GameState {
  return {
    colonyName: state.colonyName,
    saveId: state.saveId,
    userId: state.userId,
    resources: { ...state.resources },
    resourceRates: { ...state.resourceRates },
    units: state.units.map((u) => ({
      ...u,
      maintenanceCost: { ...u.maintenanceCost },
    })),
    buildings: state.buildings.map((b) => ({
      ...b,
      productionRate: { ...b.productionRate },
      maintenanceCost: { ...b.maintenanceCost },
      assignedUnits: [...b.assignedUnits],
    })),
    unitCreatedCounts: { ...state.unitCreatedCounts },
    unitCurrentCounts: { ...state.unitCurrentCounts },
    tick: state.tick,
    lastSaved: state.lastSaved,
    gamePhase: state.gamePhase,
    stats: { ...state.stats },
  };
}

export interface CloudSaveEnvelopeV2 {
  version: 2;
  game: GameState;
  research: ResearchState;
}

export function createCloudSavePayload(
  gameState: GameState,
  researchState: ResearchState,
): CloudSaveEnvelopeV2 {
  return {
    version: 2,
    game: serializeGameState(gameState),
    research: {
      completedResearches: [...researchState.completedResearches],
      currentResearch: researchState.currentResearch
        ? { ...researchState.currentResearch }
        : null,
    },
  };
}

/**
 * Parse either a v2 cloud envelope { version: 2, game, research } or a legacy v1 raw GameState.
 */
export function parseCloudSavePayload(
  raw: unknown,
  now: number = Date.now(),
): { game: GameState; research?: ResearchState } {
  if (isRecord(raw) && raw.version === 2 && isRecord(raw.game)) {
    return {
      game: migrateGameState(raw.game, 2, now),
      research: raw.research !== undefined ? migrateResearchState(raw.research, 2) : undefined,
    };
  }

  return {
    game: migrateGameState(raw, 1, now),
  };
}
