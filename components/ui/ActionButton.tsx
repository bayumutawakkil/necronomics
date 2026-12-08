'use client';

import React from 'react';
import { Resources, ResourceType } from '@/types/game';
import { RESOURCE_METADATA } from '@/lib/game/constants';
import { formatMissingResources } from '@/lib/game/formatters';
import { LockIcon, ResourceIcon } from '@/components/ui/Icons';

interface ActionButtonProps {
  icon: React.ReactNode;
  label: string;
  subtitle?: string;
  countBadge?: string | number;
  disabled: boolean;
  onClick: () => void;
  cost?: string;
  costs?: Partial<Resources>;
  resources?: Resources;
  locked?: boolean;
  lockProgress?: { current: number; target: number; unit: string };
  effectText?: string;
  badgeText?: string;
  colorClass?: string;
  variant?: 'primary' | 'secondary' | 'danger' | 'success' | 'ritual';
}

export function ActionButton({
  icon,
  label,
  subtitle,
  countBadge,
  disabled,
  onClick,
  cost,
  costs,
  resources,
  locked = false,
  lockProgress,
  effectText,
  badgeText,
  colorClass,
  variant = 'primary',
}: ActionButtonProps) {
  const variantClass = {
    primary:
      'bg-[#110e1d]/90 hover:bg-[#181329] text-slate-100 border-violet-500/30 hover:border-violet-400/65 shadow-[0_6px_20px_-10px_rgba(147,83,255,0.28)]',
    secondary:
      'bg-[#100e18]/90 hover:bg-[#171423] text-slate-100 border-slate-700/70 hover:border-slate-500/80',
    danger:
      'bg-[#180d12]/90 hover:bg-[#23121a] text-slate-100 border-rose-500/35 hover:border-rose-400/65 shadow-[0_6px_20px_-10px_rgba(220,38,38,0.28)]',
    success:
      'bg-[#0c1614]/90 hover:bg-[#11201c] text-slate-100 border-emerald-500/30 hover:border-emerald-400/65 shadow-[0_6px_20px_-10px_rgba(34,197,94,0.22)]',
    ritual:
      'bg-[#120e1c]/90 hover:bg-[#1b142a] text-slate-100 border-purple-500/30 hover:border-purple-400/65 shadow-[0_6px_20px_-10px_rgba(168,85,247,0.24)]',
  }[variant];

  const costEntries = costs
    ? (Object.entries(costs).filter(([, amt]) => (amt ?? 0) > 0) as [ResourceType, number][])
    : [];

  const missingSummary =
    resources && costEntries.length > 0 && costs
      ? formatMissingResources(costs, resources)
      : [];

  const lockPercent = lockProgress
    ? Math.min(100, Math.round((lockProgress.current / Math.max(1, lockProgress.target)) * 100))
    : 0;

  const disabledReason = locked && lockProgress
    ? `Locked until ${lockProgress.target} ${lockProgress.unit} (${lockProgress.current}/${lockProgress.target})`
    : missingSummary.length > 0
      ? `Insufficient resources: need +${missingSummary.join(', ')}`
      : undefined;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={disabled && disabledReason ? `${label} — ${disabledReason}` : undefined}
      title={disabled ? disabledReason : undefined}
      className={`relative overflow-hidden group w-full px-3.5 py-3 rounded-xl border text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 flex flex-col gap-2 ${
        disabled
          ? 'bg-[#0b0912]/80 border-slate-800/80 text-slate-300 cursor-not-allowed'
          : `cursor-pointer active:scale-[0.985] ${variantClass}`
      } ${colorClass || ''}`}
    >
      {!disabled && (
        <div
          className="absolute inset-0 bg-gradient-to-r from-white/[0.03] via-white/[0.06] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none"
          aria-hidden="true"
        />
      )}

      <div className="relative z-10 flex items-start justify-between gap-2.5 w-full">
        <div className="flex items-start gap-2.5 min-w-0">
          <span
            className={`mt-0.5 shrink-0 transition-transform duration-200 ${
              disabled ? 'opacity-65' : 'group-hover:scale-110'
            }`}
          >
            {icon}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-display text-xs font-bold tracking-wider uppercase text-bone">
                {label}
              </span>
              {countBadge !== undefined && (
                <span className="text-[10px] font-mono tabular-nums font-bold px-1.5 py-0.2 rounded bg-slate-900/90 border border-slate-700/80 text-violet-300">
                  {countBadge}
                </span>
              )}
            </div>
            {subtitle && (
              <p className="text-[11px] text-slate-400 leading-snug mt-0.5">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="shrink-0 flex flex-col items-end gap-1">
          {badgeText && (
            <span className="text-[10px] font-mono tabular-nums font-bold px-2 py-0.5 rounded-md bg-emerald-950/60 border border-emerald-500/35 text-emerald-300 uppercase">
              {badgeText}
            </span>
          )}
          {cost && costEntries.length === 0 && (
            <span className="text-[11px] font-mono tabular-nums bg-slate-900/90 border border-slate-700/80 px-2 py-0.5 rounded-md text-slate-200">
              {cost}
            </span>
          )}
        </div>
      </div>

      {locked && lockProgress && (
        <div className="relative z-10 flex flex-col gap-1 rounded-lg bg-amber-950/30 border border-amber-500/30 px-2.5 py-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-amber-200">
            <span className="flex items-center gap-1 font-semibold">
              <LockIcon size={12} className="text-amber-400" />
              <span>
                Unlock at {lockProgress.target.toLocaleString()} {lockProgress.unit}
              </span>
            </span>
            <span className="font-bold">
              {Math.min(lockProgress.current, lockProgress.target).toLocaleString()}/
              {lockProgress.target.toLocaleString()}
            </span>
          </div>
          <div
            role="progressbar"
            aria-label={`Unlock progress for ${label}`}
            aria-valuenow={lockPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="w-full h-1 bg-slate-900 rounded-full overflow-hidden"
          >
            <div
              className="h-full bg-amber-400 rounded-full transition-all duration-300"
              style={{ width: `${lockPercent}%` }}
            />
          </div>
        </div>
      )}

      {!locked && (costEntries.length > 0 || effectText) && (
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-slate-800/70">
          <div className="flex flex-wrap items-center gap-1.5">
            {costEntries.map(([res, amt]) => {
              const affordable = resources ? resources[res] >= amt : true;
              return (
                <span
                  key={res}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-mono tabular-nums font-semibold ${
                    affordable
                      ? 'bg-emerald-950/40 border-emerald-500/35 text-emerald-300'
                      : 'bg-rose-950/45 border-rose-500/40 text-rose-300'
                  }`}
                >
                  <ResourceIcon name={res} size={12} />
                  <span>
                    {amt} {RESOURCE_METADATA[res].shortLabel}
                  </span>
                </span>
              );
            })}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {effectText && (
              <span className="text-[11px] font-mono tabular-nums text-slate-300">
                {effectText}
              </span>
            )}
            {missingSummary.length > 0 && (
              <span className="text-[10px] font-mono tabular-nums text-rose-300">
                Need +{missingSummary.join(', ')}
              </span>
            )}
          </div>
        </div>
      )}
    </button>
  );
}
