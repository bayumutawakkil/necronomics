/**
 * Core game entity types for Necroconomics.
 * Single source of truth for all game data structures (v2 camelCase schema).
 */

export const GAME_PHASES = ['early', 'mid', 'late', 'endgame'] as const;
export type GamePhase = (typeof GAME_PHASES)[number];

export const UNIT_TYPES = ['skeleton', 'zombie', 'ghoul', 'ghost', 'vampire'] as const;
export type UnitType = (typeof UNIT_TYPES)[number];

export const BUILDING_TYPES = [
  'morgue',
  'bone_mill',
  'necro_factory',
  'ritual_chamber',
  'decay_pit',
  'graveyard',
] as const;
export type BuildingType = (typeof BUILDING_TYPES)[number];

export const RESOURCE_TYPES = [
  'corpse',
  'bone',
  'flesh',
  'soul_residue',
  'necrotic_cement',
  'biomatter_fuel',
  'magic_battery',
  'ritual_energy',
] as const;
export type ResourceType = (typeof RESOURCE_TYPES)[number];

export type EventSeverity = 'info' | 'warning' | 'crisis';
export type EventType = 'crisis' | 'milestone' | 'flavor';

// ============ RESOURCES ============

export type Resources = Record<ResourceType, number>;
export type ResourceRates = Partial<Record<ResourceType, number>>;

// ============ UNITS ============

export interface Unit {
  id: string;
  type: UnitType;
  /** 0-100; units with decayRate > 0 collapse when freshness reaches 0. */
  freshness: number;
  efficiency: number;
  decayRate: number;
  /** @reserved Reserved for future insanity mechanic (not active in current simulation). */
  insanityRisk: number;
  createdAt: number;
  maintenanceCost: Partial<Resources>;
  assignedTo?: string;
}

// ============ BUILDINGS ============

export interface Building {
  id: string;
  type: BuildingType;
  level: number;
  efficiency: number;
  productionRate: Partial<Resources>;
  maintenanceCost: Partial<Resources>;
  isActive: boolean;
  createdAt: number;
  assignedUnits: string[];
}

// ============ GAME STATE ============

export interface GameStats {
  totalCorpsesProcessed: number;
  totalUndeadCreated: number;
  totalBuildingsBuilt: number;
  uptimeSeconds: number;
}

export interface GameState {
  colonyName: string;
  saveId: string;
  userId: string;

  resources: Resources;
  resourceRates: ResourceRates;

  units: Unit[];
  buildings: Building[];

  unitCreatedCounts: Record<UnitType, number>;
  unitCurrentCounts: Record<UnitType, number>;

  tick: number;
  lastSaved: number;
  gamePhase: GamePhase;

  stats: GameStats;
}

// ============ DOMAIN HELPERS ============

export type Rng = () => number;

export type ActionResult<T = void> =
  | { success: true; message: string; data?: T }
  | { success: false; reason: string; message: string };

// ============ UI STATE ============

export interface NotificationItem {
  id: string;
  message: string;
  severity: EventSeverity;
  timestamp: number;
}

export interface UIState {
  panelVisibility: {
    resources: boolean;
    units: boolean;
    buildings: boolean;
    events: boolean;
  };
  notifications: NotificationItem[];
  activeModal: string | null;
  modalData: Record<string, unknown>;
  selectedUnitId: string | null;
  selectedBuildingId: string | null;
}

// ============ DISPLAY NAMES ============

export const RESOURCE_NAMES: Record<ResourceType, string> = {
  corpse: 'Corpses',
  bone: 'Bone',
  flesh: 'Flesh',
  soul_residue: 'Soul Residue',
  necrotic_cement: 'Necrotic Cement',
  biomatter_fuel: 'Biomatter Fuel',
  magic_battery: 'Magic Battery',
  ritual_energy: 'Ritual Energy',
};

export const UNIT_NAMES: Record<UnitType, string> = {
  skeleton: 'Skeleton',
  zombie: 'Zombie',
  ghoul: 'Ghoul',
  ghost: 'Ghost',
  vampire: 'Vampire',
};

export const BUILDING_NAMES: Record<BuildingType, string> = {
  morgue: 'Morgue',
  bone_mill: 'Bone Mill',
  necro_factory: 'Necromantic Factory',
  ritual_chamber: 'Ritual Chamber',
  decay_pit: 'Decay Pit',
  graveyard: 'Graveyard',
};
