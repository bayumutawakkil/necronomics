'use client';

import {
  BUILDING_BUILD_ORDER,
  BUILDING_METADATA,
  BUILDING_STATS,
  RESOURCE_METADATA,
  UNIT_METADATA,
} from '@/lib/game/constants';
import { BuildingIcon, ResourceIcon } from '@/components/ui/Icons';
import { InfoHint } from '@/components/ui/Tooltip';
import type { BuildingType, Resources, ResourceType } from '@/types/game';

interface FacilityBuildGridProps {
  resources: Resources;
  buildingCountsByType: Partial<Record<BuildingType, number>>;
  onBuildFacility: (type: BuildingType) => void;
}

export function FacilityBuildGrid({
  resources,
  buildingCountsByType,
  onBuildFacility,
}: FacilityBuildGridProps) {
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-[11px] font-bold text-slate-400 tracking-wider uppercase">
          Construct Facilities
        </h3>
        <InfoHint
          align="right"
          label="Facility production rules"
          content="Facilities produce every second when all input upkeep is available. Assign matching workers to boost output."
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {BUILDING_BUILD_ORDER.map((type) => {
          const stats = BUILDING_STATS[type];
          const meta = BUILDING_METADATA[type];
          const workerMeta = UNIT_METADATA[stats.preferredUnit];
          const cost = stats.cost;
          const affordable = resources.bone >= cost;
          const owned = buildingCountsByType[type] ?? 0;
          const missing = Math.max(0, Math.ceil(cost - resources.bone));

          const prodEntry = Object.entries(stats.productionRate).find(
            ([, amt]) => amt && amt > 0,
          ) as [ResourceType, number] | undefined;
          const maintEntry = Object.entries(stats.maintenanceCost).find(
            ([, amt]) => amt && amt > 0,
          ) as [ResourceType, number] | undefined;

          const prodDecimals = type === 'decay_pit' ? 2 : 1;
          const yieldLabel = prodEntry
            ? `+${prodEntry[1].toFixed(prodDecimals)} ${RESOURCE_METADATA[prodEntry[0]].shortLabel}/s`
            : '';
          const inputLabel = maintEntry
            ? `-${maintEntry[1].toFixed(1)} ${RESOURCE_METADATA[maintEntry[0]].shortLabel}/s`
            : '';

          return (
            <button
              key={type}
              type="button"
              onClick={() => onBuildFacility(type)}
              disabled={!affordable}
              aria-label={
                affordable
                  ? `Build ${meta.label} for ${cost} bone`
                  : `Build ${meta.label} disabled: need ${missing} more bone`
              }
              title={
                affordable ? `Build ${meta.label} for ${cost} bone` : `Need ${missing} more bone`
              }
              className={`p-3 rounded-xl border text-left transition-all duration-200 flex flex-col justify-between gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
                affordable
                  ? 'bg-[#100d1b]/95 border-slate-700/80 hover:border-emerald-400/50 hover:bg-[#151124] cursor-pointer active:scale-[0.98]'
                  : 'bg-[#0a0811]/85 border-slate-800/80 text-slate-300 cursor-not-allowed'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="shrink-0">
                    <BuildingIcon name={type} size={20} />
                  </span>
                  <span className="font-display font-bold tracking-wide uppercase text-bone text-[11px] truncate">
                    {meta.label}
                  </span>
                </div>
                {owned > 0 && (
                  <span className="text-[10px] font-mono tabular-nums px-1.5 py-0.2 rounded bg-slate-900 border border-slate-700 text-slate-300 shrink-0">
                    ×{owned}
                  </span>
                )}
              </div>

              <div className="text-[11px] font-mono tabular-nums space-y-0.5">
                <div className="text-emerald-400 font-semibold">{yieldLabel}</div>
                <div className="text-amber-300/90 text-[10px]">
                  Input: {inputLabel} · {workerMeta.pluralLabel}
                </div>
              </div>

              <div className="flex items-center justify-between pt-1.5 border-t border-slate-800/70">
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-mono tabular-nums font-bold ${
                    affordable
                      ? 'bg-emerald-950/45 border-emerald-500/35 text-emerald-300'
                      : 'bg-rose-950/45 border-rose-500/35 text-rose-300'
                  }`}
                >
                  <ResourceIcon name="bone" size={11} />
                  <span>{cost} bone</span>
                </span>
                {!affordable && (
                  <span className="text-[10px] font-mono tabular-nums text-rose-300">
                    Need +{missing}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
