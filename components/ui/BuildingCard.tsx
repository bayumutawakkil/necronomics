'use client';

import { Building, Resources } from '@/types/game';
import { GAME_CONFIG } from '@/lib/game/constants';
import { RESEARCHES } from '@/lib/game/researches';
import {
  calculateBuildingEfficiency,
  calculateBuildingUpgradeCost,
  calculateMaintenanceMultiplier,
  getBuildingEffectiveStats,
  getMaxUnitsPerBuilding,
  getUnitEffectiveStats,
} from '@/lib/game/calculations';
import { BuildingIcon, ResourceIcon, UnitIcon } from '@/components/ui/Icons';
import { InfoHint } from '@/components/ui/Tooltip';

interface BuildingCardProps {
  building: Building;
  assignedCount?: number;
  count?: number;
  idlePreferredCount?: number;
  onAssign?: (buildingType: string) => void;
  onUnassign?: (buildingType: string) => void;
  onUpgrade?: (buildingId: string) => void;
  completedResearches?: string[];
  resources?: Resources;
}

const BUILDING_META: Record<string, { name: string; color: string }> = {
  morgue: { name: 'Morgue', color: 'text-amber-100' },
  bone_mill: { name: 'Bone Mill', color: 'text-orange-300' },
  necro_factory: { name: 'Necro Factory', color: 'text-violet-300' },
  ritual_chamber: { name: 'Ritual Chamber', color: 'text-rose-400' },
  decay_pit: { name: 'Decay Pit', color: 'text-emerald-400' },
  graveyard: { name: 'Graveyard', color: 'text-yellow-200' },
};

export function BuildingCard({
  building,
  assignedCount = 0,
  count = 1,
  idlePreferredCount,
  onAssign,
  onUnassign,
  onUpgrade,
  completedResearches = [],
  resources,
}: BuildingCardProps) {
  const meta = BUILDING_META[building.type] ?? { name: building.type, color: 'text-slate-200' };
  const effectiveBuildingStats = getBuildingEffectiveStats(building.type, completedResearches);
  const prodEntries = Object.entries(effectiveBuildingStats.productionRate).filter(
    ([, v]) => v && v > 0,
  ) as [keyof Resources, number][];
  const maintEntries = Object.entries(effectiveBuildingStats.maintenanceCost).filter(
    ([, v]) => v && v > 0,
  ) as [keyof Resources, number][];

  const preferredUnit = effectiveBuildingStats.preferredUnit;
  const maxUnits = count * getMaxUnitsPerBuilding(completedResearches);

  // Efficiency and production multiplier math
  const avgUnitEfficiency = preferredUnit
    ? getUnitEffectiveStats(preferredUnit, completedResearches).efficiency
    : 0.8;
  const unitEfficiencyBonus = assignedCount * avgUnitEfficiency;
  const totalEfficiency = building.efficiency + unitEfficiencyBonus;
  const nextLevel = building.level + 1;
  const isMaxLevel = building.level >= GAME_CONFIG.MAX_BUILDING_LEVEL;
  const upgradeCost = isMaxLevel ? 0 : calculateBuildingUpgradeCost(building.type, nextLevel);
  const nextEfficiency = isMaxLevel
    ? building.efficiency
    : calculateBuildingEfficiency(nextLevel);
  const nextTotalEfficiency = nextEfficiency + unitEfficiencyBonus;
  const maintenanceMultiplier = calculateMaintenanceMultiplier(unitEfficiencyBonus);

  const canAffordUpgrade = resources ? resources.bone >= upgradeCost : false;
  const boneShortfall = resources ? Math.max(0, Math.ceil(upgradeCost - resources.bone)) : 0;

  // Detect transactional input starvation on single-tick requirement
  const isInputStarved =
    building.isActive &&
    resources !== undefined &&
    maintEntries.some(([res, cost]) => resources[res] < cost * maintenanceMultiplier);

  const slotsFull = assignedCount >= maxUnits;
  const noIdleWorkers = idlePreferredCount !== undefined && idlePreferredCount <= 0;
  const assignDisabled = slotsFull || noIdleWorkers;

  const productionResearches = completedResearches
    .map((id) => RESEARCHES[id as keyof typeof RESEARCHES])
    .filter((research) => research?.effects.buildingProductionMultiplier?.[building.type]);
  const productionMultiplier = productionResearches.reduce(
    (multiplier, research) =>
      multiplier * (research.effects.buildingProductionMultiplier?.[building.type] ?? 1),
    1,
  );

  const decayResearches = preferredUnit
    ? completedResearches
        .map((id) => RESEARCHES[id as keyof typeof RESEARCHES])
        .filter((research) => research?.effects.decayRateReduction?.[preferredUnit])
    : [];
  const decayReduction = preferredUnit
    ? decayResearches.reduce(
        (reduction, research) =>
          1 - (1 - reduction) * (1 - (research.effects.decayRateReduction?.[preferredUnit] ?? 0)),
        0,
      )
    : 0;

  const pipCount = Math.min(maxUnits, 15);
  const filledPips = Math.round((assignedCount / Math.max(1, maxUnits)) * pipCount);

  return (
    <article className="flex flex-col gap-3 p-4 rounded-xl bg-[#0e0b18]/90 border border-slate-800/80 hover:border-violet-500/30 transition-all duration-200 shadow-md">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-9 w-9 rounded-lg bg-slate-900/90 border border-slate-800 flex items-center justify-center shrink-0">
            <BuildingIcon name={building.type} size={20} />
          </div>
          <div className="flex flex-col min-w-0">
            <span className={`text-sm font-bold uppercase tracking-wider font-display truncate ${meta.color}`}>
              {meta.name}
            </span>
            <span className="text-[11px] text-slate-400 font-mono tabular-nums">
              Owned <span className="text-bone font-semibold">×{count}</span>
              <span className="mx-1.5 text-slate-600">·</span>
              Lvl <span className="text-bone font-semibold">{building.level}/{GAME_CONFIG.MAX_BUILDING_LEVEL}</span>
            </span>
          </div>
        </div>

        {/* Status Pill */}
        {!building.isActive ? (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-950/50 border border-rose-500/35 shrink-0">
            <span className="h-2 w-2 rounded-full bg-rose-500" />
            <span className="text-[10px] font-mono font-bold text-rose-300 uppercase tracking-wider">
              Halted
            </span>
          </div>
        ) : isInputStarved ? (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-950/60 border border-amber-500/40 shrink-0">
            <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
            <span className="text-[10px] font-mono font-bold text-amber-200 uppercase tracking-wider">
              Input Starved
            </span>
            <InfoHint
              align="right"
              label="Why is this facility input starved?"
              content="Production is transactional: if input resources are below the tick cost, this facility pauses without consuming partial inputs."
            />
          </div>
        ) : (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-950/45 border border-emerald-500/30 shrink-0">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
            </span>
            <span className="text-[10px] font-mono font-bold text-emerald-300 uppercase tracking-wider">
              Active
            </span>
          </div>
        )}
      </div>

      {/* Production & Upgrade Stats */}
      {(prodEntries.length > 0 || maintEntries.length > 0) && (
        <div className="flex flex-col gap-2 bg-[#090710]/90 p-3 rounded-lg border border-slate-800/80">
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold block mb-1">
                Output
              </span>
              <div className="flex flex-col gap-1">
                {prodEntries.map(([res, rate]) => (
                  <div key={res} className="flex items-center gap-1.5 text-emerald-400 font-mono tabular-nums font-semibold">
                    <ResourceIcon name={res} size={14} />
                    <span>+{(rate * totalEfficiency * count).toFixed(2)}/s</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold block mb-1">
                Input Upkeep
              </span>
              <div className="flex flex-col gap-1">
                {maintEntries.map(([res, cost]) => (
                  <div key={res} className="flex items-center gap-1.5 text-amber-300 font-mono tabular-nums font-semibold">
                    <ResourceIcon name={res} size={14} />
                    <span>-{(cost * maintenanceMultiplier * count).toFixed(2)}/s</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Efficiency & Upgrade Bar */}
          <div className="pt-2 border-t border-slate-800/80 flex flex-col gap-1.5 text-[11px] font-mono tabular-nums">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400 flex items-center gap-1">
                <span>Facility Efficiency</span>
                <InfoHint
                  label="Efficiency formula"
                  content="Building efficiency scales at 1.2^(Level - 1). Assigned workers add their efficiency to output and +0.5× to input upkeep."
                />
              </span>
              <span className="text-violet-300 font-bold">
                {(building.efficiency * 100).toFixed(0)}%
                {unitEfficiencyBonus > 0 && (
                  <span className="text-sky-300"> + {(unitEfficiencyBonus * 100).toFixed(0)}% labor</span>
                )}
              </span>
            </div>

            {!isMaxLevel && prodEntries.length > 0 && (
              <div className="flex items-center justify-between text-slate-400">
                <span>Lvl {nextLevel} yield:</span>
                <span className="text-emerald-300 font-semibold">
                  +{(prodEntries[0][1] * nextTotalEfficiency * count).toFixed(2)}/s
                </span>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-0.5">
              {isMaxLevel ? (
                <span className="text-amber-300 font-semibold uppercase tracking-wider text-[10px]">
                  Maximum Level Reached
                </span>
              ) : (
                <span
                  className={`font-semibold ${
                    canAffordUpgrade ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  Upgrade: {upgradeCost.toLocaleString()} bone
                  {!canAffordUpgrade && boneShortfall > 0 && (
                    <span className="text-rose-400/90 text-[10px]"> (-{boneShortfall})</span>
                  )}
                </span>
              )}

              {!isMaxLevel && (
                <button
                  type="button"
                  onClick={() => onUpgrade?.(building.id)}
                  disabled={!canAffordUpgrade}
                  title={
                    canAffordUpgrade
                      ? `Upgrade to level ${nextLevel} (${upgradeCost} bone)`
                      : `Need ${boneShortfall} more bone`
                  }
                  className={`rounded-lg border px-2.5 py-1 text-[10px] font-display font-bold uppercase tracking-wider transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
                    canAffordUpgrade
                      ? 'border-violet-400/45 bg-violet-500/20 text-violet-100 hover:bg-violet-500/35 cursor-pointer active:scale-95'
                      : 'border-slate-800 bg-slate-900/80 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  Upgrade Lvl {nextLevel}
                </button>
              )}
            </div>
          </div>

          {(productionMultiplier > 1 || decayReduction > 0) && (
            <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-800/70 text-[10px] font-mono">
              {productionMultiplier > 1 && (
                <span className="px-2 py-0.5 rounded bg-emerald-950/50 border border-emerald-500/30 text-emerald-300">
                  Research: {productionMultiplier.toFixed(2)}× output
                </span>
              )}
              {decayReduction > 0 && preferredUnit && (
                <span className="px-2 py-0.5 rounded bg-violet-950/50 border border-violet-500/30 text-violet-300">
                  {preferredUnit}: -{(decayReduction * 100).toFixed(0)}% decay
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Worker Management */}
      {preferredUnit && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
            <div className="flex items-center gap-1.5 text-slate-200">
              <UnitIcon name={preferredUnit} size={15} />
              <span className="uppercase tracking-wider font-semibold text-xs">
                {preferredUnit}s
              </span>
              {idlePreferredCount !== undefined && (
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] border ${
                    idlePreferredCount > 0
                      ? 'bg-amber-950/50 border-amber-500/35 text-amber-300'
                      : 'bg-slate-900 border-slate-800 text-slate-400'
                  }`}
                >
                  {idlePreferredCount} idle
                </span>
              )}
            </div>
            <div className="font-bold bg-slate-900/90 px-2 py-0.5 rounded border border-slate-800">
              <span className={assignedCount >= maxUnits ? 'text-amber-300' : 'text-emerald-400'}>
                {assignedCount}
              </span>
              <span className="text-slate-500">/{maxUnits}</span>
            </div>
          </div>

          {/* Visual slot pips */}
          <div className="flex gap-1" aria-hidden="true">
            {Array.from({ length: pipCount }).map((_, idx) => (
              <span
                key={idx}
                className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${
                  idx < filledPips ? 'bg-emerald-400' : 'bg-slate-800'
                }`}
              />
            ))}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onUnassign?.(building.type)}
              disabled={assignedCount <= 0}
              className="flex-1 py-1.5 px-2 text-[10px] uppercase tracking-wider font-bold rounded-lg bg-rose-500/10 text-rose-300 border border-rose-500/25 hover:bg-rose-500/20 hover:border-rose-400/50 disabled:opacity-35 disabled:cursor-not-allowed transition-all duration-200 active:scale-[0.98] cursor-pointer font-display focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
            >
              − Remove
            </button>
            <button
              type="button"
              onClick={() => onAssign?.(building.type)}
              disabled={assignDisabled}
              title={
                slotsFull
                  ? 'All worker slots are full'
                  : noIdleWorkers
                    ? `Raise more ${preferredUnit}s first`
                    : `Assign 1 idle ${preferredUnit}`
              }
              className="flex-1 py-1.5 px-2 text-[10px] uppercase tracking-wider font-bold rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25 hover:border-emerald-400/60 disabled:opacity-45 disabled:bg-slate-900 disabled:text-slate-400 disabled:border-slate-800 disabled:cursor-not-allowed transition-all duration-200 active:scale-[0.98] cursor-pointer font-display focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              {slotsFull ? 'Slots Full' : noIdleWorkers ? `No Idle ${preferredUnit}` : '+ Assign'}
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
