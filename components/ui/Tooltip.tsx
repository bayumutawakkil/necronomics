'use client';

import React, { useId, useState } from 'react';
import { InfoIcon } from '@/components/ui/Icons';

interface TooltipProps {
  content: React.ReactNode;
  children: React.ReactNode;
  position?: 'top' | 'bottom';
  align?: 'center' | 'left' | 'right';
  className?: string;
}

/**
 * Lightweight CSS-driven tooltip supporting hover, keyboard focus, and Escape dismissal.
 */
export function Tooltip({
  content,
  children,
  position = 'top',
  align = 'center',
  className = '',
}: TooltipProps) {
  const tooltipId = useId();
  const [dismissed, setDismissed] = useState(false);

  const positionClass = position === 'top' ? 'bottom-full mb-2' : 'top-full mt-2';

  const alignClass =
    align === 'left'
      ? 'left-0'
      : align === 'right'
        ? 'right-0'
        : 'left-1/2 -translate-x-1/2';

  const handleKeyDown = (event: React.KeyboardEvent<HTMLSpanElement>) => {
    if (event.key === 'Escape') {
      setDismissed(true);
    }
  };

  return (
    <span
      className={`relative inline-flex items-center group/tooltip ${className}`}
      aria-describedby={tooltipId}
      onKeyDown={handleKeyDown}
      onMouseLeave={() => setDismissed(false)}
      onBlur={() => setDismissed(false)}
    >
      {children}
      <span
        id={tooltipId}
        role="tooltip"
        aria-hidden={dismissed}
        className={`pointer-events-none absolute ${positionClass} ${alignClass} z-50 w-max max-w-[min(240px,calc(100vw-2rem))] rounded-lg border border-violet-400/30 bg-[#120f1d]/95 px-2.5 py-2 text-[11px] font-sans font-normal normal-case tracking-normal leading-snug text-slate-200 shadow-2xl backdrop-blur-md transition-all duration-150 ${
          dismissed
            ? 'opacity-0 translate-y-1'
            : 'opacity-0 translate-y-1 group-hover/tooltip:opacity-100 group-hover/tooltip:translate-y-0 group-focus-within/tooltip:opacity-100 group-focus-within/tooltip:translate-y-0'
        }`}
      >
        {content}
      </span>
    </span>
  );
}

interface InfoHintProps {
  content: React.ReactNode;
  label?: string;
  position?: 'top' | 'bottom';
  align?: 'center' | 'left' | 'right';
}

/**
 * Compact keyboard-accessible info trigger with an attached tooltip.
 */
export function InfoHint({
  content,
  label = 'More details',
  position = 'top',
  align = 'center',
}: InfoHintProps) {
  return (
    <Tooltip content={content} position={position} align={align}>
      <button
        type="button"
        aria-label={label}
        className="inline-flex items-center justify-center rounded-full p-0.5 text-slate-400 hover:text-violet-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/70 transition-colors cursor-help"
      >
        <InfoIcon size={13} className="text-current" />
      </button>
    </Tooltip>
  );
}
