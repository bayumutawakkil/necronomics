'use client';

import { useEffect, useRef } from 'react';
import { useGameStore } from '@/stores/useGameStore';
import { useResearchStore } from '@/stores/useResearchStore';
import { useUIStore } from '@/stores/useUIStore';
import { GAME_CONFIG } from '@/lib/game/constants';
import { RESEARCHES } from '@/lib/game/researches';
import { formatDuration } from '@/lib/game/formatters';
import { enableDebugMode } from '@/lib/game/debug';

/**
 * Global simulation loop hook.
 * Mounted once at root layout level so route changes never restart ticks or offline calculations.
 */
export function useGameLoop(): void {
  const offlineProcessedRef = useRef(false);

  // Run batch offline progress once after both persisted stores have hydrated.
  useEffect(() => {
    const runPostHydration = () => {
      if (offlineProcessedRef.current) return;
      if (!useGameStore.persist.hasHydrated() || !useResearchStore.persist.hasHydrated()) {
        return;
      }
      offlineProcessedRef.current = true;

      if (process.env.NODE_ENV === 'development') {
        enableDebugMode();
      }

      const result = useGameStore.getState().applyOfflineProgress();
      if (result && result.ticksSimulated >= 10) {
        const addNotification = useUIStore.getState().addNotification;
        addNotification(
          `Welcome back! Simulated ${formatDuration(result.ticksSimulated)} of offline colony output.`,
          'info',
        );
        for (const researchId of result.completedResearchIds) {
          const research = RESEARCHES[researchId];
          if (research) {
            addNotification(`Research perfected while away: ${research.name}!`, 'info');
          }
        }
      }
    };

    runPostHydration();

    const unsubGame = useGameStore.persist.onFinishHydration(runPostHydration);
    const unsubResearch = useResearchStore.persist.onFinishHydration(runPostHydration);

    return () => {
      unsubGame();
      unsubResearch();
    };
  }, []);

  // Single stable 1-second simulation interval for both colony ticks and active research.
  useEffect(() => {
    const interval = setInterval(() => {
      useGameStore.getState().processTick();
      const completedId = useResearchStore.getState().updateResearchProgress(1);
      if (completedId) {
        const research = RESEARCHES[completedId];
        if (research) {
          useUIStore
            .getState()
            .addNotification(`Research perfected: ${research.name}!`, 'info');
        }
      }
    }, GAME_CONFIG.TICK_INTERVAL);

    return () => clearInterval(interval);
  }, []);

  // Record accurate timestamp before tab hides or unloads so offline progress stays exact.
  useEffect(() => {
    const recordExitTimestamp = () => {
      useGameStore.getState().touchLastSaved();
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        recordExitTimestamp();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', recordExitTimestamp);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', recordExitTimestamp);
    };
  }, []);
}
