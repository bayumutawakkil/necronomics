'use client';

import { useGameStore, selectGamePhase, selectStats } from '@/stores/useGameStore';
import { PHASE_METADATA } from '@/lib/game/constants';
import { Tooltip } from '@/components/ui/Tooltip';

export function PhaseBadge() {
  const gamePhase = useGameStore(selectGamePhase);
  const stats = useGameStore(selectStats);
  const phaseInfo = PHASE_METADATA[gamePhase];

  return (
    <Tooltip
      position="bottom"
      align="left"
      content={
        <div className="space-y-1">
          <div className="font-semibold text-bone">Progression Phase: {phaseInfo.label}</div>
          <p className="text-slate-300">
            Corpses processed:{' '}
            <span className="font-mono tabular-nums text-violet-300">
              {stats.totalCorpsesProcessed.toLocaleString()}
            </span>
            {phaseInfo.nextAt !== null
              ? ` / ${phaseInfo.nextAt.toLocaleString()} for next age`
              : ' (Max age reached)'}
          </p>
        </div>
      }
    >
      <span
        tabIndex={0}
        className={`px-2 py-0.5 rounded-full border text-[10px] font-mono tabular-nums font-semibold uppercase tracking-wider cursor-help focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${phaseInfo.badgeClass}`}
      >
        {phaseInfo.label}
      </span>
    </Tooltip>
  );
}
