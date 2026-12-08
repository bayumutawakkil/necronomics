'use client';

import { useState } from 'react';
import {
  useGameStore,
  selectBuildings,
  selectStats,
  selectTick,
  selectUnits,
} from '@/stores/useGameStore';
import { useResearchStore, selectCompletedResearches } from '@/stores/useResearchStore';
import { StatsPanel } from '@/components/ui/StatsPanel';
import { ArrowDownIcon, ArrowUpIcon, InfoIcon } from '@/components/ui/Icons';

export function MetricsDrawer() {
  const [statsOpen, setStatsOpen] = useState(false);
  const tick = useGameStore(selectTick);
  const stats = useGameStore(selectStats);
  const units = useGameStore(selectUnits);
  const buildings = useGameStore(selectBuildings);
  const completedResearches = useResearchStore(selectCompletedResearches);

  return (
    <footer className="z-30 sticky bottom-0 bg-[#07060c]/95 border-t border-slate-800/80 backdrop-blur-xl">
      <button
        type="button"
        aria-expanded={statsOpen}
        aria-controls="colony-metrics-drawer"
        onClick={() => setStatsOpen((prev) => !prev)}
        className="w-full max-w-[1440px] mx-auto px-4 py-2.5 text-[11px] uppercase font-mono tabular-nums tracking-wider text-slate-300 hover:text-bone transition-colors flex items-center justify-between gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
      >
        <span className="flex items-center gap-2">
          <InfoIcon size={14} className="text-violet-400" />
          <span className="font-display font-bold">Colony System Metrics</span>
        </span>
        <span className="flex items-center gap-3 text-slate-400">
          <span className="hidden sm:inline">
            Tick #{tick.toLocaleString()} · Pop {units.length} · Facilities {buildings.length}
          </span>
          {statsOpen ? (
            <ArrowDownIcon size={13} className="text-slate-300" />
          ) : (
            <ArrowUpIcon size={13} className="text-slate-300" />
          )}
        </span>
      </button>

      {statsOpen && (
        <div
          id="colony-metrics-drawer"
          className="max-w-[1440px] mx-auto px-3 sm:px-5 pb-4 animate-fade-in-up"
        >
          <StatsPanel
            stats={stats}
            tick={tick}
            buildings={buildings}
            units={units}
            completedResearches={completedResearches}
          />
        </div>
      )}
    </footer>
  );
}
