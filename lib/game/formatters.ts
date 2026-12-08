/**
 * Pure presentation formatters for numbers, durations, costs, and research effects.
 */

import { BUILDING_METADATA, RESOURCE_METADATA } from './constants';
import type { BuildingType, Resources, ResourceType } from '@/types/game';
import type { Research } from '@/types/research';

export function formatCompactNumber(num: number): string {
  if (num >= 1e9) return `${(num / 1e9).toFixed(1)}B`;
  if (num >= 1e6) return `${(num / 1e6).toFixed(1)}M`;
  if (num >= 1e3) return `${(num / 1e3).toFixed(1)}K`;
  return Math.floor(num).toString();
}

export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const sec = Math.floor(seconds % 60);
  if (h > 0) {
    return `${h}h ${String(m).padStart(2, '0')}m ${String(sec).padStart(2, '0')}s`;
  }
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function formatMissingResources(
  cost: Partial<Resources>,
  resources: Resources,
): string[] {
  return (Object.entries(cost) as [ResourceType, number | undefined][])
    .filter(([res, amt]) => amt !== undefined && amt > 0 && resources[res] < amt)
    .map(([res, amt]) => `${Math.ceil((amt ?? 0) - resources[res])} ${RESOURCE_METADATA[res].shortLabel}`);
}

export function formatResearchEffects(research: Research): string[] {
  const badges: string[] = [];
  const { effects } = research;

  if (effects.unitEfficiencyBonus) {
    for (const [unit, bonus] of Object.entries(effects.unitEfficiencyBonus)) {
      if (bonus) badges.push(`+${Math.round(bonus * 100)}% ${unit} efficiency`);
    }
  }

  if (effects.buildingProductionMultiplier) {
    const entries = Object.entries(effects.buildingProductionMultiplier) as [
      BuildingType,
      number | undefined,
    ][];
    if (entries.length >= 6) {
      const mult = entries[0]?.[1];
      if (mult) badges.push(`+${Math.round((mult - 1) * 100)}% all facility output`);
    } else {
      for (const [bld, mult] of entries) {
        if (mult) {
          badges.push(
            `+${Math.round((mult - 1) * 100)}% ${BUILDING_METADATA[bld].label.toLowerCase()} output`,
          );
        }
      }
    }
  }

  if (effects.decayRateReduction) {
    const entries = Object.entries(effects.decayRateReduction);
    if (entries.length >= 5) {
      const red = entries[0]?.[1];
      if (red) badges.push(`-${Math.round(red * 100)}% all unit decay`);
    } else {
      for (const [unit, red] of entries) {
        if (red) badges.push(`-${Math.round(red * 100)}% ${unit} decay`);
      }
    }
  }

  if (effects.unitCostReduction) {
    for (const [unit, red] of Object.entries(effects.unitCostReduction)) {
      if (red) badges.push(`-${Math.round(red * 100)}% ${unit} cost`);
    }
  }

  if (effects.maxUnitsIncrease) {
    badges.push(`+${effects.maxUnitsIncrease} worker slots / building`);
  }

  if (effects.maintenanceReduction) {
    badges.push(`-${Math.round(effects.maintenanceReduction * 100)}% building upkeep`);
  }

  return badges;
}
