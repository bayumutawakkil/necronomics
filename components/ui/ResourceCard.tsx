'use client';

import React from 'react';
import { ResourceIcon } from '@/components/ui/Icons';
import { Tooltip } from '@/components/ui/Tooltip';
import { RESOURCE_METADATA } from '@/lib/game/constants';
import { formatCompactNumber } from '@/lib/game/formatters';
import { Resources } from '@/types/game';

interface ResourceCardProps {
  resource: keyof Resources;
  amount: number;
  rate: number;
  max?: number;
  compact?: boolean;
  isDanger?: boolean;
}

export const ResourceCard = React.memo(function ResourceCard({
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
  const meta = RESOURCE_METADATA[resource];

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
          <div className="font-semibold text-bone">{meta.label}</div>
          <p className="text-slate-300">{meta.description}</p>
          <p className="text-[10px] text-slate-400 border-t border-slate-700/60 pt-1">
            Stockpile:{' '}
            <span className="font-mono tabular-nums text-slate-200">
              {Math.floor(amount).toLocaleString()}
            </span>{' '}
            · Unlimited stockpile (visual gauge tracks {formatCompactNumber(max)} milestone).
          </p>
        </div>
      }
    >
      <div
        tabIndex={0}
        aria-label={`${meta.label}: ${Math.floor(amount).toLocaleString()}, ${rateText}`}
        className={`w-full flex flex-col ${
          compact ? 'gap-1.5 px-2.5 py-2' : 'gap-2 px-3 py-2.5'
        } rounded-xl bg-[#0d0b14]/90 border transition-all duration-300 shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 cursor-help ${
          isDanger
            ? 'border-rose-500/80 ring-2 ring-rose-500/40 animate-pulse'
            : isNegative
              ? 'border-rose-500/35 hover:border-rose-400/60'
              : `${meta.theme.accent} hover:border-violet-400/45`
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="shrink-0 filter drop-shadow-[0_0_6px_rgba(255,255,255,0.12)]">
              <ResourceIcon name={resource} size={compact ? 16 : 18} />
            </span>
            <div className="flex flex-col min-w-0">
              <span className="text-[10px] font-bold text-slate-300 uppercase tracking-wider font-display truncate">
                {meta.label}
              </span>
              <div className="flex items-center gap-1.5">
                <span
                  className={`text-[11px] font-mono tabular-nums font-semibold tracking-tight ${
                    isPositive
                      ? 'text-emerald-400'
                      : isNegative
                        ? 'text-rose-400'
                        : 'text-slate-400'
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
            {meta.dormant && (
              <span className="text-[9px] text-slate-400 font-mono uppercase mt-0.5">
                Reserved
              </span>
            )}
          </div>
        </div>

        <div
          role="progressbar"
          aria-label={`${meta.label} milestone gauge`}
          aria-valuenow={Math.round(percentage)}
          aria-valuemin={0}
          aria-valuemax={100}
          className="w-full h-1.5 bg-slate-900/90 rounded-full overflow-hidden border border-slate-800/80"
        >
          <div
            className={`h-full bg-gradient-to-r ${meta.theme.bar} rounded-full transition-all duration-500 ease-out shadow-[0_0_8px] ${meta.theme.glow}`}
            style={{ width: `${percentage}%` }}
          />
        </div>
      </div>
    </Tooltip>
  );
});
