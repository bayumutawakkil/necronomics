/**
 * Centralized game constants, balance numbers, and UI metadata.
 * All numeric balance values must remain unchanged unless explicitly approved.
 */

import type { BuildingType, GamePhase, Resources, ResourceType, UnitType } from '@/types/game';

export const GAME_CONFIG = {
  TICK_INTERVAL: 1000,
  AUTO_SAVE_INTERVAL: 60,
  OFFLINE_PROGRESS_CAP: 28800,
  NOTIFICATION_TIMEOUT: 5000,
  UNLOCK_ZOMBIE: 50,
  UNLOCK_GHOST: 5,
  UNLOCK_VAMPIRE: 10,
  MAX_UNITS_PER_BUILDING: 5,
  MAX_BUILDING_LEVEL: 10,
  BUILDING_UPGRADE_COST_POWER: 1.5,
} as const;

export const UNIT_COST_SCALING = 1.1;
export const BUILDING_INPUT_SCALING_FACTOR = 0.5;
export const BUILDING_UPGRADE_EFFICIENCY_BASE = 1.2;
export const NATURAL_CORPSE_SPAWN_CHANCE = 0.01;

export const HARVEST_YIELD: Partial<Resources> = {
  corpse: 1,
};

export const BUTCHER_RECIPE = {
  input: { corpse: 5 } as Partial<Resources>,
  output: { bone: 8, flesh: 4 } as Partial<Resources>,
  corpsesProcessed: 5,
} as const;

export const UNIT_DEATH_SALVAGE: Partial<Resources> = {
  bone: 2,
  flesh: 3,
};

export const PHASE_THRESHOLDS = {
  mid: 100,
  late: 1000,
  endgame: 10000,
} as const;

export interface UnitStatConfig {
  efficiency: number;
  decayRate: number;
  /** @reserved Placeholder for future insanity mechanic. */
  insanityRisk: number;
  maintenanceCost: Partial<Resources>;
  baseCost: Partial<Resources>;
}

export const UNIT_STATS: Record<UnitType, UnitStatConfig> = {
  skeleton: {
    efficiency: 0.8,
    decayRate: 0.02,
    insanityRisk: 0.1,
    maintenanceCost: { bone: 0.08 },
    baseCost: { corpse: 1, bone: 5 },
  },
  zombie: {
    efficiency: 0.6,
    decayRate: 0.05,
    insanityRisk: 0.15,
    maintenanceCost: { bone: 0.08 },
    baseCost: { corpse: 2, bone: 3, flesh: 5 },
  },
  ghoul: {
    efficiency: 0.7,
    decayRate: 0.03,
    insanityRisk: 0.2,
    maintenanceCost: { bone: 0.1 },
    baseCost: { corpse: 3, bone: 8, flesh: 10 },
  },
  ghost: {
    efficiency: 0.9,
    decayRate: 0.01,
    insanityRisk: 0.05,
    maintenanceCost: { bone: 0.12 },
    baseCost: { soul_residue: 10, bone: 5 },
  },
  vampire: {
    efficiency: 1.0,
    decayRate: 0.0,
    insanityRisk: 0.25,
    maintenanceCost: { bone: 0.15 },
    baseCost: { ritual_energy: 20, soul_residue: 5, bone: 10 },
  },
};

export const UNIT_CORPSES_PROCESSED_ON_RAISE: Record<UnitType, number> = {
  skeleton: 1,
  zombie: 2,
  ghoul: 3,
  ghost: 0,
  vampire: 0,
};

export interface BuildingStatConfig {
  cost: number;
  productionRate: Partial<Resources>;
  maintenanceCost: Partial<Resources>;
  preferredUnit: UnitType;
  unitBonusDesc: string;
}

export const BUILDING_STATS: Record<BuildingType, BuildingStatConfig> = {
  morgue: {
    cost: 30,
    productionRate: { bone: 1.5 },
    maintenanceCost: { bone: 0.2 },
    preferredUnit: 'skeleton',
    unitBonusDesc: 'Each skeleton boosts bone output',
  },
  bone_mill: {
    cost: 50,
    productionRate: { flesh: 2.0 },
    maintenanceCost: { bone: 2.0 },
    preferredUnit: 'zombie',
    unitBonusDesc: 'Each zombie boosts flesh output',
  },
  necro_factory: {
    cost: 100,
    productionRate: { soul_residue: 0.2 },
    maintenanceCost: { bone: 0.3 },
    preferredUnit: 'ghost',
    unitBonusDesc: 'Each ghost boosts soul residue output',
  },
  ritual_chamber: {
    cost: 150,
    productionRate: { ritual_energy: 0.1 },
    maintenanceCost: { bone: 0.5 },
    preferredUnit: 'vampire',
    unitBonusDesc: 'Each vampire boosts ritual energy output',
  },
  decay_pit: {
    cost: 200,
    productionRate: { biomatter_fuel: 0.15 },
    maintenanceCost: { bone: 0.6 },
    preferredUnit: 'ghoul',
    unitBonusDesc: 'Each ghoul boosts biomatter output',
  },
  graveyard: {
    cost: 20,
    productionRate: { corpse: 1.0 },
    maintenanceCost: { bone: 0.1 },
    preferredUnit: 'skeleton',
    unitBonusDesc: 'Each skeleton boosts corpse output',
  },
};

export const CORE_RESOURCES: readonly ResourceType[] = [
  'corpse',
  'bone',
  'flesh',
  'soul_residue',
];

/** @reserved Resources modeled in state without active facility producers in this build. */
export const DORMANT_RESOURCES: readonly ResourceType[] = [
  'necrotic_cement',
  'magic_battery',
];

export interface ResourceMetadata {
  label: string;
  shortLabel: string;
  description: string;
  dormant?: boolean;
  theme: {
    bar: string;
    glow: string;
    accent: string;
  };
}

export const RESOURCE_METADATA: Record<ResourceType, ResourceMetadata> = {
  corpse: {
    label: 'Corpses',
    shortLabel: 'corpse',
    description: 'Raw harvest material. Butcher into Bones & Flesh or raise early undead.',
    theme: {
      bar: 'from-zinc-500 to-slate-300',
      glow: 'shadow-zinc-400/20',
      accent: 'border-zinc-500/25',
    },
  },
  bone: {
    label: 'Bones',
    shortLabel: 'bone',
    description: 'Primary building material, unit upkeep, and research currency.',
    theme: {
      bar: 'from-amber-200 to-yellow-100',
      glow: 'shadow-amber-200/25',
      accent: 'border-amber-300/25',
    },
  },
  flesh: {
    label: 'Flesh',
    shortLabel: 'flesh',
    description: 'Processed organic matter used for Zombies, Ghouls, and mid-tier research.',
    theme: {
      bar: 'from-rose-700 to-red-500',
      glow: 'shadow-red-500/25',
      accent: 'border-rose-500/25',
    },
  },
  soul_residue: {
    label: 'Soul Residue',
    shortLabel: 'soul',
    description: 'Refined by Necro Factories. Powers Ghosts, Vampires, and late research.',
    theme: {
      bar: 'from-violet-600 to-fuchsia-400',
      glow: 'shadow-violet-500/30',
      accent: 'border-violet-500/30',
    },
  },
  necrotic_cement: {
    label: 'Necro Cement',
    shortLabel: 'cement',
    description: 'Reserved stockpile type (no active facility producer in current build).',
    dormant: true,
    theme: {
      bar: 'from-cyan-700 to-teal-400',
      glow: 'shadow-teal-500/25',
      accent: 'border-cyan-500/25',
    },
  },
  biomatter_fuel: {
    label: 'Biomatter Fuel',
    shortLabel: 'fuel',
    description: 'Produced by Decay Pits using Ghouls.',
    theme: {
      bar: 'from-emerald-600 to-green-400',
      glow: 'shadow-emerald-500/25',
      accent: 'border-emerald-500/25',
    },
  },
  magic_battery: {
    label: 'Magic Battery',
    shortLabel: 'battery',
    description: 'Reserved stockpile type (no active facility producer in current build).',
    dormant: true,
    theme: {
      bar: 'from-blue-600 to-sky-400',
      glow: 'shadow-sky-500/25',
      accent: 'border-blue-500/25',
    },
  },
  ritual_energy: {
    label: 'Ritual Energy',
    shortLabel: 'ritual',
    description: 'Channeled in Ritual Chambers by Vampires.',
    theme: {
      bar: 'from-purple-600 to-indigo-400',
      glow: 'shadow-indigo-500/25',
      accent: 'border-indigo-500/25',
    },
  },
};

export interface UnitMetadata {
  label: string;
  pluralLabel: string;
  role: string;
  raiseActionLabel: string;
  raiseVerb: string;
  subtitle: string;
  color: string;
  actionVariant: 'primary' | 'secondary' | 'danger' | 'success' | 'ritual';
}

export const UNIT_METADATA: Record<UnitType, UnitMetadata> = {
  skeleton: {
    label: 'Skeleton',
    pluralLabel: 'Skeletons',
    role: 'Morgue or Graveyard',
    raiseActionLabel: 'Raise Skeleton',
    raiseVerb: 'raised',
    subtitle: 'Morgue / Graveyard · Slow decay (0.02/s)',
    color: 'text-amber-100',
    actionVariant: 'primary',
  },
  zombie: {
    label: 'Zombie',
    pluralLabel: 'Zombies',
    role: 'Bone Mill',
    raiseActionLabel: 'Raise Zombie',
    raiseVerb: 'raised',
    subtitle: 'Bone Mill · Fast decay (0.05/s)',
    color: 'text-emerald-400',
    actionVariant: 'success',
  },
  ghoul: {
    label: 'Ghoul',
    pluralLabel: 'Ghouls',
    role: 'Decay Pit',
    raiseActionLabel: 'Raise Ghoul',
    raiseVerb: 'raised',
    subtitle: 'Decay Pit · Medium decay (0.03/s)',
    color: 'text-orange-400',
    actionVariant: 'secondary',
  },
  ghost: {
    label: 'Ghost',
    pluralLabel: 'Ghosts',
    role: 'Necro Factory',
    raiseActionLabel: 'Summon Ghost',
    raiseVerb: 'summoned',
    subtitle: 'Necro Factory · Very low decay (0.01/s)',
    color: 'text-violet-300',
    actionVariant: 'ritual',
  },
  vampire: {
    label: 'Vampire',
    pluralLabel: 'Vampires',
    role: 'Ritual Chamber',
    raiseActionLabel: 'Turn Vampire',
    raiseVerb: 'turned',
    subtitle: 'Ritual Chamber · Immortal (0 decay)',
    color: 'text-rose-400',
    actionVariant: 'danger',
  },
};

export interface BuildingMetadata {
  label: string;
  shortLabel: string;
  color: string;
}

export const BUILDING_METADATA: Record<BuildingType, BuildingMetadata> = {
  graveyard: {
    label: 'Graveyard',
    shortLabel: 'Graveyard',
    color: 'text-yellow-200',
  },
  morgue: {
    label: 'Morgue',
    shortLabel: 'Morgue',
    color: 'text-amber-200',
  },
  bone_mill: {
    label: 'Bone Mill',
    shortLabel: 'Bone Mill',
    color: 'text-orange-300',
  },
  necro_factory: {
    label: 'Necro Factory',
    shortLabel: 'Factory',
    color: 'text-violet-300',
  },
  ritual_chamber: {
    label: 'Ritual Chamber',
    shortLabel: 'Ritual',
    color: 'text-rose-400',
  },
  decay_pit: {
    label: 'Decay Pit',
    shortLabel: 'Decay Pit',
    color: 'text-emerald-400',
  },
};

export const BUILDING_BUILD_ORDER: readonly BuildingType[] = [
  'graveyard',
  'morgue',
  'bone_mill',
  'necro_factory',
  'ritual_chamber',
  'decay_pit',
];

export const PHASE_METADATA: Record<
  GamePhase,
  { label: string; nextAt: number | null; badgeClass: string }
> = {
  early: {
    label: 'Early Age',
    nextAt: PHASE_THRESHOLDS.mid,
    badgeClass: 'bg-slate-800/80 border-slate-700 text-slate-200',
  },
  mid: {
    label: 'Mid Age',
    nextAt: PHASE_THRESHOLDS.late,
    badgeClass: 'bg-violet-950/70 border-violet-500/40 text-violet-200',
  },
  late: {
    label: 'Late Age',
    nextAt: PHASE_THRESHOLDS.endgame,
    badgeClass: 'bg-amber-950/70 border-amber-500/40 text-amber-200',
  },
  endgame: {
    label: 'Endgame',
    nextAt: null,
    badgeClass: 'bg-rose-950/70 border-rose-500/40 text-rose-200',
  },
};
