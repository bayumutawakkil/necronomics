'use client';

import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { persist } from 'zustand/middleware';
import { ResearchId, ResearchState } from '@/types/research';
import { RESEARCHES } from '@/lib/game/researches';
import {
  getResearchStatus as getDomainResearchStatus,
  isResearchAvailable as isDomainResearchAvailable,
} from '@/lib/game/actions';
import { advanceResearchProgressMut } from '@/lib/game/simulation';

interface ResearchStore extends ResearchState {
  // Actions
  startResearch: (researchId: ResearchId) => boolean;
  cancelResearch: () => void;
  completeResearch: (researchId: ResearchId) => void;
  updateResearchProgress: (delta: number) => void;

  // Queries
  isResearchCompleted: (researchId: ResearchId) => boolean;
  isResearchAvailable: (
    researchId: ResearchId,
    corpsesProcessed: number,
    buildingsBuilt: number,
  ) => boolean;
  getResearchStatus: (
    researchId: ResearchId,
    corpsesProcessed: number,
    buildingsBuilt: number,
  ) => 'locked' | 'available' | 'researching' | 'completed';
}

const INITIAL_STATE: ResearchState = {
  completedResearches: [],
  currentResearch: null,
};

export const useResearchStore = create<ResearchStore>()(
  persist(
    immer((set, get) => ({
      ...INITIAL_STATE,

      startResearch: (researchId) => {
        const state = get();
        if (state.currentResearch) return false; // Already researching
        
        const research = RESEARCHES[researchId];
        if (!research) return false;
        
        set((s) => {
          s.currentResearch = {
            researchId,
            startedAt: Date.now(),
            progress: 0,
          };
        });
        
        return true;
      },

      cancelResearch: () => {
        set((s) => {
          s.currentResearch = null;
        });
      },

      completeResearch: (researchId) => {
        set((s) => {
          if (!s.completedResearches.includes(researchId)) {
            s.completedResearches.push(researchId);
          }
          s.currentResearch = null;
        });
      },

      updateResearchProgress: (delta) => {
        set((s) => {
          advanceResearchProgressMut(s, delta);
        });
      },

      isResearchCompleted: (researchId) => {
        return get().completedResearches.includes(researchId);
      },

      isResearchAvailable: (researchId, corpsesProcessed, buildingsBuilt) => {
        return isDomainResearchAvailable(
          researchId,
          get().completedResearches,
          corpsesProcessed,
          buildingsBuilt,
        );
      },

      getResearchStatus: (researchId, corpsesProcessed, buildingsBuilt) => {
        const state = get();
        return getDomainResearchStatus(
          researchId,
          state.completedResearches,
          state.currentResearch?.researchId ?? null,
          corpsesProcessed,
          buildingsBuilt,
        );
      },
    })),
    {
      name: 'necroconomics-research-state',
      version: 1,
    }
  )
);
