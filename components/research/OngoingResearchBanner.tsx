'use client';

import { useState } from 'react';
import { RESEARCHES } from '@/lib/game/researches';
import { formatResearchEffects } from '@/lib/game/formatters';
import { LabIcon, ResearchIcon } from '@/components/ui/Icons';
import type { ResearchProgress } from '@/types/research';

interface OngoingResearchBannerProps {
  currentResearch: ResearchProgress;
  onAbort: () => void;
}

export function OngoingResearchBanner({
  currentResearch,
  onAbort,
}: OngoingResearchBannerProps) {
  const [confirmAbort, setConfirmAbort] = useState(false);

  const research = RESEARCHES[currentResearch.researchId];
  if (!research) return null;

  const pct = Math.min(100, currentResearch.progress);
  const remainingSeconds = Math.max(0, Math.ceil(research.duration * (1 - pct / 100)));
  const effectBadges = formatResearchEffects(research);

  return (
    <section
      aria-label="Ongoing research experiment"
      className="crypt-panel border-violet-500/40 rounded-2xl p-5 flex flex-col gap-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-xs font-bold tracking-[0.14em] text-violet-300 uppercase flex items-center gap-2">
          <LabIcon size={16} className="text-violet-400 animate-pulse" />
          <span>Ongoing Lab Experiment</span>
        </h2>
        <span className="text-xs font-mono tabular-nums text-violet-200 font-bold">
          ~{remainingSeconds}s remaining
        </span>
      </div>

      <div className="flex flex-col md:flex-row md:items-center gap-4 p-4 bg-[#090710]/90 border border-slate-800/80 rounded-xl">
        <div className="h-12 w-12 rounded-xl bg-violet-950/60 border border-violet-500/35 flex items-center justify-center shrink-0">
          <ResearchIcon name={research.icon} size={28} />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <h3 className="font-display text-base font-bold text-bone uppercase tracking-wider">
              {research.name}
            </h3>
            {effectBadges.map((badge) => (
              <span
                key={badge}
                className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950/50 border border-emerald-500/30 text-emerald-300 font-semibold"
              >
                {badge}
              </span>
            ))}
          </div>
          <p className="text-xs text-slate-300 mb-3">{research.description}</p>

          <div
            role="progressbar"
            aria-label={`Progress for ${research.name}`}
            aria-valuenow={Math.floor(pct)}
            aria-valuemin={0}
            aria-valuemax={100}
            className="relative w-full h-2.5 bg-slate-900 rounded-full overflow-hidden border border-slate-800"
          >
            <div
              className="relative h-full bg-gradient-to-r from-violet-600 via-indigo-500 to-violet-400 transition-all duration-500 shadow-[0_0_12px_rgba(147,83,255,0.45)]"
              style={{ width: `${pct}%` }}
            >
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/25 to-transparent animate-progress-shimmer" />
            </div>
          </div>
          <div className="flex justify-between text-[11px] text-slate-400 font-mono tabular-nums mt-1.5">
            <span>{Math.floor(pct)}% Complete</span>
            <span>
              {Math.min(research.duration, research.duration - remainingSeconds)}s /{' '}
              {research.duration}s
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!confirmAbort ? (
            <button
              type="button"
              onClick={() => setConfirmAbort(true)}
              className="min-h-[36px] w-full md:w-auto px-4 py-2 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 hover:border-rose-400/55 text-rose-200 font-bold rounded-lg text-xs font-display uppercase tracking-wider cursor-pointer transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
            >
              Abort
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onAbort();
                  setConfirmAbort(false);
                }}
                className="min-h-[36px] px-3 py-2 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-lg text-[11px] font-display uppercase tracking-wider cursor-pointer transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
              >
                Confirm (No Refund)
              </button>
              <button
                type="button"
                onClick={() => setConfirmAbort(false)}
                className="min-h-[36px] px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold rounded-lg text-[11px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
              >
                Keep
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
