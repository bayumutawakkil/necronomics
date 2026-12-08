'use client';

import React from 'react';
import { RESOURCE_METADATA } from '@/lib/game/constants';
import type { Resources, ResourceType } from '@/types/game';
import { ArrowDownIcon, ArrowUpIcon, ResourceIcon } from '@/components/ui/Icons';
import { InfoHint } from '@/components/ui/Tooltip';

interface ResourceRatesPanelProps {
  rates: Partial<Resources>;
  resources?: Resources;
}

export const ResourceRatesPanel = React.memo(function ResourceRatesPanel({
  rates,
  resources,
}: ResourceRatesPanelProps) {
  const sortedRates = (Object.entries(rates) as [ResourceType, number | undefined][])
    .filter((entry): entry is [ResourceType, number] => entry[1] !== undefined && entry[1] !== 0)
    .sort(([, a], [, b]) => Math.abs(b) - Math.abs(a));

  if (sortedRates.length === 0) {
    return (
      <div className="p-3.5 bg-[#090710]/85 border border-slate-800/80 rounded-xl">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[11px] uppercase font-display font-bold text-slate-300 tracking-wider">
            Net Resource Flow
          </span>
          <InfoHint
            align="right"
            label="Net resource flow explanation"
            content="Shows theoretical net production minus facility inputs and undead upkeep per second. Build facilities to start passive flows."
          />
        </div>
        <p className="text-xs text-slate-400 italic">
          No passive production or upkeep active yet.
        </p>
      </div>
    );
  }

  return (
    <div className="p-3.5 bg-[#090710]/85 border border-slate-800/80 rounded-xl">
      <div className="flex items-center justify-between mb-2.5">
        <span className="text-[11px] uppercase font-display font-bold text-slate-300 tracking-wider">
          Net Resource Flow
        </span>
        <InfoHint
          align="right"
          label="Net resource flow explanation"
          content="Theoretical net change per second across all active facilities and unit upkeep. Negative rates drain stockpiles toward zero."
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {sortedRates.map(([resource, rate]) => {
          const isIncome = rate > 0;
          const displayRate = Math.abs(rate).toFixed(2);
          const currentAmount = resources?.[resource];
          const isDepletingSoon =
            !isIncome &&
            currentAmount !== undefined &&
            currentAmount > 0 &&
            currentAmount / Math.abs(rate) < 60;

          return (
            <div
              key={resource}
              className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border transition-colors ${
                isIncome
                  ? 'bg-emerald-950/20 border-emerald-500/25'
                  : isDepletingSoon
                    ? 'bg-rose-950/35 border-rose-500/40'
                    : 'bg-slate-900/60 border-slate-800/80'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <ResourceIcon name={resource} size={15} className="shrink-0" />
                <span className="text-xs font-medium text-slate-200 truncate">
                  {RESOURCE_METADATA[resource].label}
                </span>
              </div>

              <span
                className={`inline-flex items-center gap-1 text-xs font-mono tabular-nums font-bold shrink-0 ${
                  isIncome ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {isIncome ? <ArrowUpIcon size={12} /> : <ArrowDownIcon size={12} />}
                <span>
                  {isIncome ? '+' : '-'}
                  {displayRate}/s
                </span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
});
