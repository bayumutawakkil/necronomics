'use client';

import { ReactNode, useState } from 'react';
import { ArrowDownIcon } from '@/components/ui/Icons';

interface GamePanelProps {
  title: string;
  icon?: ReactNode;
  badge?: ReactNode;
  subtitle?: string;
  defaultOpen?: boolean;
  children: ReactNode;
}

export function GamePanel({
  title,
  icon,
  badge,
  subtitle,
  defaultOpen = true,
  children,
}: GamePanelProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <section className="crypt-panel rounded-2xl overflow-hidden transition-colors duration-300">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-4 py-3 flex items-center justify-between gap-3 bg-[#120f1e]/80 hover:bg-[#181428]/90 transition-colors border-b border-slate-800/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-400/70 cursor-pointer text-left"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {icon && <span className="shrink-0">{icon}</span>}
          <div className="min-w-0">
            <h2 className="font-display text-xs font-bold tracking-[0.14em] text-bone uppercase truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-[11px] text-slate-400 truncate mt-0.5">{subtitle}</p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          {badge}
          <span
            className={`text-slate-400 transition-transform duration-300 ${
              isOpen ? 'rotate-180' : 'rotate-0'
            }`}
          >
            <ArrowDownIcon size={14} />
          </span>
        </div>
      </button>

      <div
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
          isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
        }`}
      >
        <div className="overflow-hidden">
          <div className="p-4 space-y-3">{children}</div>
        </div>
      </div>
    </section>
  );
}
