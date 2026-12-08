'use client';

import type { ReactNode } from 'react';
import { CorpseIcon } from '@/components/ui/Icons';
import { PhaseBadge } from './PhaseBadge';
import { PrimaryNav } from './PrimaryNav';
import { CloudSaveMenu } from './CloudSaveMenu';
import { ResourceStrip } from './ResourceStrip';

interface GameHeaderProps {
  subtitle?: string;
  bottomSlot?: ReactNode;
}

export function GameHeader({ subtitle = 'The Dead Economy', bottomSlot }: GameHeaderProps) {
  return (
    <div className="sticky top-0 z-40 bg-[#07060c]/92 border-b border-slate-800/80 backdrop-blur-xl shadow-[0_8px_30px_rgba(0,0,0,0.45)]">
      {/* Top Bar */}
      <header className="border-b border-slate-900/80">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-violet-950/60 border border-violet-500/30 flex items-center justify-center shrink-0">
              <CorpseIcon size={22} className="text-violet-400 animate-skull-pulse" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-display text-base sm:text-lg font-bold tracking-[0.18em] text-bone leading-none">
                  NECROCONOMICS
                </h1>
                <PhaseBadge />
              </div>
              <p className="font-lore italic text-xs tracking-wide text-slate-400 mt-0.5 truncate">
                {subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 ml-auto">
            <PrimaryNav />
            <CloudSaveMenu />
          </div>
        </div>
      </header>

      <ResourceStrip />
      {bottomSlot}
    </div>
  );
}
