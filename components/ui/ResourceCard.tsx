'use client';

import React from 'react';
import { ResourceIcon } from '@/components/ui/Icons';
import { Tooltip } from '@/components/ui/Tooltip';
import { Resources } from '@/types/game';

interface ResourceCardProps {
  resource: keyof Resources;
  amount: number;
  rate: number;
  max?: number;
  compact?: boolean;
  isDanger?: boolean;
}

const RESOURCE_LABELS: Record<keyof Resources, string> = {
  corpse: 'Corpses',
  bone: 'Bones',
  flesh: 'Flesh',
  soul_residue: 'Soul Residue',
  necrotic_cement: 'Necro Cement',
  biomatter_fuel: 'Biomatter Fuel',
  magic_battery: 'Magic Battery',
  ritual_energy: 'Ritual Energy',
};

const RESOURCE_DESCRIPTIONS: Record<keyof Resources, string> = {
  corpse: 'Raw harvest material. Butcher into Bones & Flesh or raise early undead.',
  bone: 'Primary building material, unit upkeep, and research currency.',
  flesh: 'Processed organic matter used for Zombies, Ghouls, and mid-tier research.',
  soul_residue: 'Refined by Necro Factories. Powers Ghosts, Vampires, and late research.',
  necrotic_cement: 'Stockpile reserve type (no active facility producer in current build).',
  biomatter_fuel: 'Produced by Decay Pits using Ghouls.',
  magic_battery: 'Stockpile reserve type (no active facility producer in current build).',
  ritual_energy: 'Channeled in Ritual Chambers by Vampires.',
};

const RESOURCE_THEMES: Record<keyof Resources, { bar: string; glow: string; accent: string }> = {
  corpse: {
    bar: 'from-zinc-500 to-slate-300',
    glow: 'shadow-zinc-400/20',
    accent: 'border-zinc-500/25',
  },
  bone: {
    bar: 'from-amber-200 to-yellow-100',
    glow: 'shadow-amber-200/25',
    accent: 'border-amber-300/25',
  },
  flesh: {
    bar: 'from-rose-700 to-red-500',
    glow: 'shadow-red-500/25',
    accent: 'border-rose-500/25',
  },
  soul_residue: {
    bar: 'from-violet-600 to-fuchsia-400',
    glow: 'shadow-violet-500/30',
    accent: 'border-violet-500/30',
  },
  necrotic_cement: {
    bar: 'from-cyan-700 to-teal-400',
    glow: 'shadow-teal-500/25',
    accent: 'border-cyan-500/25',
  },
  biomatter_fuel: {
    bar: 'from-emerald-600 to-green-400',
    glow: 'shadow-emerald-500/25',
    accent: 'border-emerald-500/25',
  },
  magic_battery: {
    bar: 'from-blue-600 to-sky-400',
    glow: 'shadow-sky-500/25',
    accent: 'border-blue-500/25',
  },
  ritual_energy: {
    bar: 'from-purple-600 to-indigo-400',
    glow: 'shadow-indigo-500/25',
    accent: 'border-indigo-500/25',
  },
};

function formatCompactNumber(num: number): string {
  if (num >= 1e9) return `${(num / 1e9).toFixed(1)}B`;
  if (num >= 1e6) return `${(num / 1e6).toFixed(1)}M`;
  if (num >= 1e3) return `${(num / 1e3).toFixed(1)}K`;
  return Math.floor(num).toString();
}

export function ResourceCard({
  resource,
  amount,
  rate,
  max = 2000,
  compact = false,
  isDanger = false,
}: ResourceCardProps) {
  const isPositive = rate > 0.0001;
  const isNegative = rate < -0.0001;
  const percentage = Math.min((amount / max) * 100, 100);
  const theme = RESOURCE_THEMES[resource] ?? {
    bar: 'from-violet-600 to-indigo-500',
    glow: 'shadow-indigo-500/20',
    accent: 'border-slate-700/50',
  };

  const secondsUntilEmpty =
    isNegative && amount > 0 ? Math.ceil(amount / Math.abs(rate)) : null;

  const rateText = isPositive
    ? `+${rate.toFixed(1)}/s`
    : isNegative
      ? `${rate.toFixed(1)}/s`
      : '0.0/s';

  return (
    <Tooltip
      position="bottom"
      className="w-full"
      content={
        <div className="space-y-1">
          <div className="font-semibold text-bone">{RESOURCE_LABELS[resource]}</div>
          <p className="text-slate-300">{RESOURCE_DESCRIPTIONS[resource]}</p>
          <p className="text-[10px] text-slate-400 border-t border-slate-700/60 pt-1">
            Stockpile: <span className="font-mono tabular-nums text-slate-200">{Math.floor(amount).toLocaleString()}</span> · Gauge tracks a visual {formatCompactNumber(max)} milestone (no hard cap).
          </p>
        </div>
      }
    >
      <div
        className={`w-full flex flex-col ${
          compact ? 'gap-1.5 px-2.5 py-2' : 'gap-2 px-3 py-2.5'
        } rounded-xl bg-[#0d0b14]/90 border transition-all duration-300 shadow-md ${
          isDanger
            ? 'border-rose-500/80 ring-2 ring-rose-500/40 animate-pulse'
            : isNegative
              ? 'border-rose-500/35 hover:border-rose-400/60'
              : `${theme.accent} hover:border-violet-400/45`
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="shrink-0 filter drop-shadow-[0_0_6px_rgba(255,255,255,0.12)]">
              <ResourceIcon name={resource} size={compact ? 16 : 18} />
            </span>
            <div className="flex flex-col min-w-0">
              <span className="text-[10px] font-bold text-slate-300 uppercase tracking-wider font-display truncate">
                {RESOURCE_LABELS[resource]}
              </span>
              <div className="flex items-center gap-1.5">
                <span
                  className={`text-[11px] font-mono tabular-nums font-semibold tracking-tight ${
                    isPositive
                      ? 'text-emerald-400'
                      : isNegative
                        ? 'text-rose-400'
                        : 'text-slate-500'
                  }`}
                >
                  {rateText}
                </span>
                {secondsUntilEmpty !== null && secondsUntilEmpty < 120 && (
                  <span className="text-[9px] font-mono tabular-nums font-semibold px-1 py-0.2 rounded bg-rose-950/70 border border-rose-500/30 text-rose-300">
                    ~{secondsUntilEmpty}s
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="text-right flex flex-col justify-center shrink-0">
            <span
              className={`font-mono tabular-nums font-bold leading-none ${
                compact ? 'text-sm' : 'text-base'
              } ${amount <= 0 ? 'text-slate-400' : 'text-bone'}`}
            >
              {formatCompactNumber(amount)}
            </span>
            <span className="text-[9px] text-slate-500 font-mono tabular-nums mt-0.5">
              /{formatCompactNumber(max)}
            </span>
          </div>
        </div>

        <div className="w-full h-1.5 bg-slate-900/90 rounded-full overflow-hidden border border-slate-800/80">
          <div
            className={`h-full bg-gradient-to-r ${theme.bar} rounded-full transition-all duration-500 ease-out shadow-[0_0_8px] ${theme.glow}`}
            style={{ width: `${percentage}%` }}
          />
        </div>
      </div>
    </Tooltip>
  );
}
