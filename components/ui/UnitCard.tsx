'use client';

import { Unit } from '@/types/game';
import { getUnitEffectiveStats } from '@/lib/game/calculations';
import { UnitIcon } from '@/components/ui/Icons';
import { InfoHint } from '@/components/ui/Tooltip';

interface UnitCardProps {
  unit: Unit;
  count?: number;
  groupUnits?: Unit[];
  completedResearches?: string[];
}

const UNIT_META: Record<
  string,
  {
    label: string;
    role: string;
    color: string;
  }
> = {
  skeleton: { label: 'Skeleton', role: 'Morgue / Graveyard', color: 'text-amber-100' },
  zombie: { label: 'Zombie', role: 'Bone Mill', color: 'text-emerald-400' },
  ghoul: { label: 'Ghoul', role: 'Decay Pit', color: 'text-orange-400' },
  ghost: { label: 'Ghost', role: 'Necro Factory', color: 'text-violet-300' },
  vampire: { label: 'Vampire', role: 'Ritual Chamber', color: 'text-rose-400' },
};

export function UnitCard({
  unit,
  count,
  groupUnits,
  completedResearches = [],
}: UnitCardProps) {
  const cohort = groupUnits && groupUnits.length > 0 ? groupUnits : [unit];
  const cohortCount = count ?? cohort.length;
  const meta = UNIT_META[unit.type] ?? {
    label: unit.type,
    role: 'Unassigned',
    color: 'text-slate-200',
  };
  const effectiveStats = getUnitEffectiveStats(unit.type, completedResearches);

  const avgFreshness =
    cohort.reduce((sum, u) => sum + (u.freshness ?? 100), 0) / cohort.length;
  const minFreshness = Math.min(...cohort.map((u) => u.freshness ?? 100));
  const assignedCount = cohort.filter((u) => Boolean(u.assigned_to)).length;
  const idleCount = cohort.length - assignedCount;

  const isDecaying = effectiveStats.decay_rate > 0;
  const estSecondsToNextDeath = isDecaying
    ? Math.ceil(minFreshness / effectiveStats.decay_rate)
    : null;

  let healthColor = 'bg-emerald-500';
  if (minFreshness < 30) healthColor = 'bg-rose-500 animate-pulse';
  else if (avgFreshness < 60) healthColor = 'bg-amber-400';

  const maintenancePerSec = (effectiveStats.maintenance_cost?.bone ?? 0) * cohortCount;
  const decayReducedPct =
    unit.decay_rate > 0 && effectiveStats.decay_rate < unit.decay_rate
      ? Math.round((1 - effectiveStats.decay_rate / unit.decay_rate) * 100)
      : 0;

  return (
    <article className="flex flex-col gap-2.5 p-3.5 rounded-xl bg-[#0e0b18]/90 border border-slate-800/80 hover:border-violet-500/25 transition-all duration-200 shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-9 w-9 rounded-lg bg-slate-900/90 border border-slate-800 flex items-center justify-center shrink-0">
            <UnitIcon name={unit.type} size={20} />
          </div>
          <div className="flex flex-col min-w-0">
            <span className={`text-sm font-bold uppercase tracking-wider font-display truncate ${meta.color}`}>
              {meta.label}
            </span>
            <span className="text-[11px] text-slate-400 font-medium truncate">
              Best at: {meta.role}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-end shrink-0">
          <span className="text-lg font-bold text-bone font-mono tabular-nums leading-none">
            ×{cohortCount}
          </span>
          <div className="flex items-center gap-1.5 text-[10px] font-mono tabular-nums mt-1">
            <span className="text-emerald-400 font-semibold">{assignedCount} work</span>
            <span className="text-slate-600">·</span>
            <span className={idleCount > 0 ? 'text-amber-300 font-semibold' : 'text-slate-500'}>
              {idleCount} idle
            </span>
          </div>
        </div>
      </div>

      {/* Freshness / Rot Bar */}
      {isDecaying ? (
        <div className="flex flex-col gap-1">
          <div className="flex justify-between items-center text-[11px] font-mono tabular-nums">
            <span className="text-slate-400 flex items-center gap-1 font-medium">
              <span>Rot State (Avg / Min)</span>
              <InfoHint
                label="Decay and salvage info"
                content="Units lose freshness every second. When a unit hits 0%, it collapses and salvages +2 Bone and +3 Flesh, also lowering the next unit cost."
              />
            </span>
            <span className={`font-bold ${minFreshness < 30 ? 'text-rose-400' : 'text-slate-200'}`}>
              {Math.ceil(avgFreshness)}%
              {cohort.length > 1 && (
                <span className="text-slate-400 font-normal"> (min {Math.ceil(minFreshness)}%)</span>
              )}
            </span>
          </div>

          <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden border border-slate-800/80">
            <div
              className={`h-full ${healthColor} rounded-full transition-all duration-500`}
              style={{ width: `${Math.min(100, Math.max(0, avgFreshness))}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-slate-400">
            <span>Decay: -{effectiveStats.decay_rate.toFixed(2)}%/s</span>
            {estSecondsToNextDeath !== null && (
              <span className={estSecondsToNextDeath < 60 ? 'text-rose-300 font-semibold' : ''}>
                Next collapse ~{estSecondsToNextDeath.toLocaleString()}s
              </span>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          <div className="flex justify-between items-center text-[11px] font-mono">
            <span className="text-slate-400 font-medium">Rot State</span>
            <span className="text-emerald-300 font-bold uppercase tracking-wider text-[10px]">
              Immortal
            </span>
          </div>
          <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden border border-slate-800/80">
            <div className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full w-full shadow-[0_0_8px_rgba(16,185,129,0.3)]" />
          </div>
        </div>
      )}

      {/* Core Stats */}
      <div className="grid grid-cols-2 gap-2 text-[11px] bg-[#090710]/90 px-2.5 py-2 rounded-lg border border-slate-800/80 font-mono tabular-nums">
        <div className="flex flex-col">
          <span className="text-[10px] text-slate-400 uppercase tracking-wider">Efficiency</span>
          <span className="text-emerald-400 font-bold text-xs">
            +{(effectiveStats.efficiency * 100).toFixed(0)}% / unit
          </span>
        </div>
        <div className="flex flex-col items-end">
          <span className="text-[10px] text-slate-400 uppercase tracking-wider">Upkeep</span>
          <span className="text-amber-300 font-bold text-xs">
            -{maintenancePerSec.toFixed(2)} bone/s
          </span>
        </div>
      </div>

      {decayReducedPct > 0 && (
        <div className="text-[10px] text-violet-300 font-mono text-center bg-violet-950/35 border border-violet-500/25 rounded-md py-1">
          Research active: -{decayReducedPct}% decay rate
        </div>
      )}
    </article>
  );
}
