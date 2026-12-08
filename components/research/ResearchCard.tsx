'use client';

import React from 'react';
import { RESOURCE_METADATA } from '@/lib/game/constants';
import { RESEARCHES, RESEARCH_CATEGORIES } from '@/lib/game/researches';
import { formatMissingResources, formatResearchEffects } from '@/lib/game/formatters';
import {
  CheckIcon,
  ClockIcon,
  CorpseIcon,
  LockIcon,
  ResearchIcon,
  ResourceIcon,
  StructuresIcon,
} from '@/components/ui/Icons';
import type { Resources, ResourceType } from '@/types/game';
import type { Research, ResearchId } from '@/types/research';

interface ResearchCardProps {
  research: Research;
  status: 'available' | 'locked' | 'completed';
  resources: Resources;
  onStart?: (id: ResearchId) => void;
  canAfford?: boolean;
  isResearching?: boolean;
  completedResearches?: readonly ResearchId[];
  corpsesProcessed?: number;
  buildingsBuilt?: number;
}

export const ResearchCard = React.memo(function ResearchCard({
  research,
  status,
  resources,
  onStart,
  canAfford = false,
  isResearching = false,
  completedResearches = [],
  corpsesProcessed = 0,
  buildingsBuilt = 0,
}: ResearchCardProps) {
  const effectBadges = formatResearchEffects(research);
  const costEntries = Object.entries(research.cost).filter(
    ([, amt]) => amt !== undefined && amt > 0,
  ) as [ResourceType, number][];

  const missingLabels = formatMissingResources(research.cost, resources);
  const startDisabled = !canAfford || isResearching;

  const disabledReason = isResearching
    ? 'Lab is currently busy with another experiment'
    : !canAfford && missingLabels.length > 0
      ? `Insufficient resources: need +${missingLabels.join(', ')}`
      : undefined;

  return (
    <article
      className={`p-4 rounded-xl border flex flex-col justify-between min-h-[235px] transition-all duration-200 ${
        status === 'completed'
          ? 'bg-[#0b1312]/80 border-emerald-500/30 shadow-md'
          : status === 'locked'
            ? 'bg-[#0b0913]/85 border-slate-800/80 shadow-sm'
            : 'bg-[#100d1b]/95 border-violet-500/30 hover:border-violet-400/60 shadow-lg'
      }`}
    >
      <div>
        <div className="flex items-start gap-3 mb-3 border-b border-slate-800/80 pb-2.5">
          <div className="h-9 w-9 rounded-lg bg-slate-900/90 border border-slate-800 flex items-center justify-center shrink-0">
            <ResearchIcon name={research.icon} size={22} />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-bone truncate">
              {research.name}
            </h3>
            <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold block mt-0.5">
              {RESEARCH_CATEGORIES[research.category].name}
            </span>
          </div>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed mb-2.5">{research.description}</p>
        {effectBadges.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-3">
            {effectBadges.map((badge) => (
              <span
                key={badge}
                className="text-[10px] font-mono px-2 py-0.5 rounded bg-violet-950/50 border border-violet-500/30 text-violet-200 font-semibold"
              >
                {badge}
              </span>
            ))}
          </div>
        )}
      </div>

      <div>
        {status !== 'completed' && (
          <div className="flex flex-col gap-2 mb-3.5">
            <div className="flex flex-wrap gap-1.5 items-center">
              <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                Cost:
              </span>
              {costEntries.map(([res, amt]) => {
                const affordable = resources[res] >= amt;
                const short = RESOURCE_METADATA[res].shortLabel;
                return (
                  <span
                    key={res}
                    className={`inline-flex items-center gap-1 text-[11px] font-mono tabular-nums font-bold px-2 py-0.5 rounded-md border ${
                      affordable
                        ? 'bg-emerald-950/45 border-emerald-500/35 text-emerald-300'
                        : 'bg-rose-950/45 border-rose-500/35 text-rose-300'
                    }`}
                  >
                    <ResourceIcon name={res} size={11} />
                    <span>
                      {affordable ? `${amt} ${short}` : `${Math.floor(resources[res])}/${amt} ${short}`}
                    </span>
                  </span>
                );
              })}
            </div>

            {status === 'locked' && (
              <div className="bg-[#08060e] border border-slate-800/80 p-2.5 rounded-lg flex flex-col gap-1.5 text-[11px] font-mono tabular-nums">
                {research.prerequisites.map((prereqId) => {
                  const met = completedResearches.includes(prereqId);
                  return (
                    <div
                      key={prereqId}
                      className={`flex items-center gap-1.5 ${
                        met ? 'text-emerald-300' : 'text-slate-300'
                      }`}
                    >
                      <span>{met ? '✓' : '○'}</span>
                      <span>Requires: {RESEARCHES[prereqId]?.name ?? prereqId}</span>
                    </div>
                  );
                })}

                {research.requiredCorpsesProcessed !== undefined && (
                  <div className="space-y-1">
                    <div
                      className={`flex items-center justify-between ${
                        corpsesProcessed >= research.requiredCorpsesProcessed
                          ? 'text-emerald-300'
                          : 'text-amber-200'
                      }`}
                    >
                      <span className="flex items-center gap-1">
                        <CorpseIcon size={12} />
                        <span>Corpses Processed</span>
                      </span>
                      <span>
                        {Math.min(corpsesProcessed, research.requiredCorpsesProcessed)}/
                        {research.requiredCorpsesProcessed}
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label="Corpses processed prerequisite"
                      aria-valuenow={Math.min(
                        100,
                        Math.round((corpsesProcessed / research.requiredCorpsesProcessed) * 100),
                      )}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      className="w-full h-1 bg-slate-900 rounded-full overflow-hidden"
                    >
                      <div
                        className="h-full bg-amber-400 rounded-full"
                        style={{
                          width: `${Math.min(
                            100,
                            (corpsesProcessed / research.requiredCorpsesProcessed) * 100,
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                )}

                {research.requiredBuildingsBuilt !== undefined && (
                  <div className="space-y-1">
                    <div
                      className={`flex items-center justify-between ${
                        buildingsBuilt >= research.requiredBuildingsBuilt
                          ? 'text-emerald-300'
                          : 'text-amber-200'
                      }`}
                    >
                      <span className="flex items-center gap-1">
                        <StructuresIcon size={12} />
                        <span>Buildings Built</span>
                      </span>
                      <span>
                        {Math.min(buildingsBuilt, research.requiredBuildingsBuilt)}/
                        {research.requiredBuildingsBuilt}
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label="Buildings built prerequisite"
                      aria-valuenow={Math.min(
                        100,
                        Math.round((buildingsBuilt / research.requiredBuildingsBuilt) * 100),
                      )}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      className="w-full h-1 bg-slate-900 rounded-full overflow-hidden"
                    >
                      <div
                        className="h-full bg-amber-400 rounded-full"
                        style={{
                          width: `${Math.min(
                            100,
                            (buildingsBuilt / research.requiredBuildingsBuilt) * 100,
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/70">
          <span className="text-[11px] font-mono tabular-nums text-slate-400 flex items-center gap-1.5">
            <ClockIcon size={13} className="text-slate-400" />
            <span>{research.duration}s</span>
          </span>

          {status === 'available' && (
            <button
              type="button"
              onClick={() => onStart?.(research.id)}
              disabled={startDisabled}
              aria-label={
                startDisabled && disabledReason
                  ? `Start ${research.name} disabled: ${disabledReason}`
                  : `Start ${research.name}`
              }
              title={startDisabled ? disabledReason : `Start ${research.name}`}
              className={`min-h-[34px] px-3.5 py-2 rounded-lg font-display text-[10px] font-bold uppercase tracking-wider transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
                !startDisabled
                  ? 'bg-violet-600/25 hover:bg-violet-600/40 border border-violet-400/45 hover:border-violet-300 text-bone cursor-pointer active:scale-95'
                  : 'bg-slate-900 border border-slate-800 text-slate-400 cursor-not-allowed'
              }`}
            >
              {isResearching
                ? 'Lab Busy'
                : canAfford
                  ? 'Start Research'
                  : `Need +${missingLabels.join(', ')}`}
            </button>
          )}

          {status === 'completed' && (
            <div className="px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-display text-[10px] font-bold uppercase tracking-wider flex items-center gap-1">
              <CheckIcon size={12} className="text-emerald-400" />
              <span>Perfected</span>
            </div>
          )}

          {status === 'locked' && (
            <div className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 font-display text-[10px] font-bold uppercase tracking-wider flex items-center gap-1">
              <LockIcon size={12} className="text-amber-400" />
              <span>Locked</span>
            </div>
          )}
        </div>
      </div>
    </article>
  );
});
