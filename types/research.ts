/**
 * Research system types.
 */

import type { BuildingType, Resources, UnitType } from './game';

export const RESEARCH_CATEGORY_LIST = ['efficiency', 'production', 'units', 'buildings'] as const;
export type ResearchCategory = (typeof RESEARCH_CATEGORY_LIST)[number];

export const RESEARCH_IDS = [
  'basic_necromancy',
  'advanced_reanimation',
  'spectral_mastery',
  'efficient_harvesting',
  'industrial_processing',
  'mass_production',
  'preservation_techniques',
  'reinforced_bodies',
  'eternal_binding',
  'expanded_facilities',
  'optimized_workflow',
  'mega_structures',
  'efficient_necromancy',
  'bulk_reanimation',
] as const;
export type ResearchId = (typeof RESEARCH_IDS)[number];

export type ResearchStatus = 'locked' | 'available' | 'researching' | 'completed';

export interface ResearchEffects {
  unitEfficiencyBonus?: Partial<Record<UnitType, number>>;
  buildingProductionMultiplier?: Partial<Record<BuildingType, number>>;
  unitCostReduction?: Partial<Record<UnitType, number>>;
  buildingCostReduction?: Partial<Record<BuildingType, number>>;
  maintenanceReduction?: number;
  decayRateReduction?: Partial<Record<UnitType, number>>;
  maxUnitsIncrease?: number;
  unlocks?: string[];
}

export interface Research {
  id: ResearchId;
  name: string;
  description: string;
  category: ResearchCategory;
  icon: string;
  cost: Partial<Resources>;
  prerequisites: ResearchId[];
  requiredCorpsesProcessed?: number;
  requiredBuildingsBuilt?: number;
  duration: number;
  effects: ResearchEffects;
}

export interface ResearchProgress {
  researchId: ResearchId;
  startedAt: number;
  progress: number;
}

export interface ResearchState {
  completedResearches: ResearchId[];
  currentResearch: ResearchProgress | null;
}
