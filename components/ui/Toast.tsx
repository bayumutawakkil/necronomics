'use client';

import React from 'react';
import { useUIStore, selectNotifications } from '@/stores/useUIStore';
import { InfoIcon, WarningIcon, DangerIcon } from '@/components/ui/Icons';
import type { EventSeverity } from '@/types/game';

const SEVERITY_STYLES: Record<
  EventSeverity,
  {
    bg: string;
    border: string;
    accentBar: string;
    timerBar: string;
    icon: React.ReactNode;
    text: string;
    shadow: string;
  }
> = {
  info: {
    bg: 'bg-[#0e0c18]/95',
    border: 'border-violet-500/35',
    accentBar: 'bg-violet-500',
    timerBar: 'bg-violet-400/70',
    icon: <InfoIcon size={17} className="text-violet-300" />,
    text: 'text-slate-100',
    shadow: 'shadow-[0_10px_28px_-8px_rgba(147,83,255,0.3)]',
  },
  warning: {
    bg: 'bg-[#131018]/95',
    border: 'border-amber-500/45',
    accentBar: 'bg-amber-400',
    timerBar: 'bg-amber-400/75',
    icon: <WarningIcon size={17} className="text-amber-400" />,
    text: 'text-amber-100',
    shadow: 'shadow-[0_10px_28px_-8px_rgba(245,158,11,0.28)]',
  },
  crisis: {
    bg: 'bg-[#170c12]/95',
    border: 'border-rose-500/55',
    accentBar: 'bg-rose-500',
    timerBar: 'bg-rose-400/80',
    icon: <DangerIcon size={17} className="text-rose-400" />,
    text: 'text-rose-100',
    shadow: 'shadow-[0_10px_28px_-8px_rgba(244,63,94,0.32)]',
  },
};

export const Toast = React.memo(function Toast() {
  const notifications = useUIStore(selectNotifications);
  const removeNotification = useUIStore((s) => s.removeNotification);

  return (
    <div
      className="fixed bottom-12 sm:bottom-14 right-4 left-4 sm:left-auto z-50 flex flex-col gap-2.5 sm:w-[340px] pointer-events-none"
      aria-live="polite"
      aria-relevant="additions removals"
    >
      {notifications.map((notif) => {
        const style = SEVERITY_STYLES[notif.severity] ?? SEVERITY_STYLES.info;
        const role = notif.severity === 'info' ? 'status' : 'alert';

        return (
          <div
            key={notif.id}
            role={role}
            className={`relative overflow-hidden flex items-start gap-3 px-3.5 py-3 border rounded-xl backdrop-blur-xl pointer-events-auto animate-fade-in-up transition-all duration-200 ${style.bg} ${style.border} ${style.text} ${style.shadow}`}
          >
            <span
              className={`absolute left-0 top-0 bottom-0 w-1 ${style.accentBar}`}
              aria-hidden="true"
            />
            <span className="mt-0.5 ml-1 shrink-0">{style.icon}</span>
            <span className="flex-1 text-xs sm:text-sm leading-snug font-sans">
              {notif.message}
            </span>
            <button
              type="button"
              className="text-slate-300 hover:text-slate-100 text-base leading-none px-1.5 py-0.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 transition-colors cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                removeNotification(notif.id);
              }}
              aria-label="Dismiss notification"
            >
              ×
            </button>
            <div
              className="absolute bottom-0 left-0 right-0 h-[2px] bg-slate-800/60"
              aria-hidden="true"
            >
              <div className={`h-full ${style.timerBar} animate-toast-timer`} />
            </div>
          </div>
        );
      })}
    </div>
  );
});
