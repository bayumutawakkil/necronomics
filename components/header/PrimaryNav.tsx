'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useGameStore, selectResources, selectStats } from '@/stores/useGameStore';
import {
  useResearchStore,
  selectCompletedResearches,
  selectCurrentResearch,
} from '@/stores/useResearchStore';
import { countAffordableResearches } from '@/lib/game/actions';
import { LabIcon, StructuresIcon } from '@/components/ui/Icons';

export function PrimaryNav() {
  const pathname = usePathname();
  const resources = useGameStore(selectResources);
  const stats = useGameStore(selectStats);
  const completedResearches = useResearchStore(selectCompletedResearches);
  const currentResearch = useResearchStore(selectCurrentResearch);

  const affordableResearchCount = useMemo(
    () =>
      countAffordableResearches(
        resources,
        completedResearches,
        stats.totalCorpsesProcessed,
        stats.totalBuildingsBuilt,
      ),
    [resources, completedResearches, stats.totalCorpsesProcessed, stats.totalBuildingsBuilt],
  );

  const isColonyRoute = pathname === '/';
  const isResearchRoute = pathname?.startsWith('/research') ?? false;

  return (
    <nav
      aria-label="Primary"
      className="flex items-center gap-1 bg-[#0d0b14] p-1 border border-slate-800/80 rounded-xl"
    >
      <Link
        href="/"
        aria-current={isColonyRoute ? 'page' : undefined}
        className={`min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all duration-200 flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
          isColonyRoute
            ? 'bg-violet-600/20 border border-violet-400/45 text-bone shadow-[0_0_16px_rgba(147,83,255,0.2)]'
            : 'border border-transparent text-slate-400 hover:text-slate-100 hover:bg-slate-800/40'
        }`}
      >
        <StructuresIcon
          size={13}
          className={isColonyRoute ? 'text-violet-300' : 'text-slate-400'}
        />
        <span>Colony</span>
      </Link>

      <Link
        href="/research"
        aria-current={isResearchRoute ? 'page' : undefined}
        className={`min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all duration-200 flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
          isResearchRoute
            ? 'bg-violet-600/20 border border-violet-400/45 text-bone shadow-[0_0_16px_rgba(147,83,255,0.2)]'
            : 'border border-transparent text-slate-400 hover:text-slate-100 hover:bg-slate-800/40'
        }`}
      >
        <LabIcon
          size={13}
          className={isResearchRoute ? 'text-violet-300' : 'text-slate-400'}
        />
        <span>Research</span>
        {currentResearch ? (
          <span
            className="ml-0.5 px-1.5 py-0.5 rounded-full bg-violet-500/25 border border-violet-400/40 text-violet-200 text-[10px] font-mono tabular-nums font-bold animate-pulse"
            title="Experiment in progress"
          >
            {Math.floor(currentResearch.progress)}%
          </span>
        ) : affordableResearchCount > 0 ? (
          <span
            className="ml-0.5 px-1.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/45 text-emerald-300 text-[10px] font-mono tabular-nums font-bold"
            title={`${affordableResearchCount} research upgrade(s) ready to start`}
          >
            {affordableResearchCount}
          </span>
        ) : null}
      </Link>
    </nav>
  );
}
