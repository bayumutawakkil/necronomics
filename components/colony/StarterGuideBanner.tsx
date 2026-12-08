'use client';

import { CorpseIcon } from '@/components/ui/Icons';

export function StarterGuideBanner() {
  return (
    <div className="mb-5 rounded-xl border border-violet-500/30 bg-violet-950/20 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
      <div className="flex items-center gap-2.5">
        <CorpseIcon size={18} className="text-violet-300 shrink-0" />
        <p className="text-slate-200">
          <span className="font-display font-bold text-bone uppercase tracking-wider mr-1.5">
            Colony Quickstart:
          </span>
          1. Butcher <span className="font-mono text-amber-200">5 corpses</span> for bones &amp;
          flesh → 2. Build a{' '}
          <span className="text-yellow-200 font-semibold">Graveyard</span> or{' '}
          <span className="text-amber-200 font-semibold">Morgue</span> → 3. Raise &amp; assign{' '}
          <span className="text-violet-200 font-semibold">Skeletons</span>.
        </p>
      </div>
    </div>
  );
}
