'use client';

import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { persist } from 'zustand/middleware';
import type { ActionResult } from '@/types/game';
import type { Research, ResearchId, ResearchState, ResearchStatus } from '@/types/research';
import { RESEARCHES } from '@/lib/game/researches';
import {
  deductResourcesMut,
  getResearchStatus as getDomainResearchStatus,
  isResearchAvailable as isDomainResearchAvailable,
} from '@/lib/game/actions';
import { advanceResearchProgressMut } from '@/lib/game/simulation';
import {
  createInitialResearchState,
  migrateResearchState,
  RESEARCH_SAVE_VERSION,
} from '@/lib/game/migration';
import { useGameStore } from '@/stores/useGameStore';

export interface ResearchStore extends ResearchState {
  startResearch: (researchId: ResearchId) => boolean;
  startResearchWithCost: (researchId: ResearchId) => ActionResult<Research>;
  cancelResearch: () => void;
  completeResearch: (researchId: ResearchId) => void;
  updateResearchProgress: (delta: number) => ResearchId | null;
  resetResearch: () => void;
  loadResearch: (rawState: unknown) => void;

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
  ) => ResearchStatus;
}

const INITIAL_STATE: ResearchState = createInitialResearchState();

export const useResearchStore = create<ResearchStore>()(
  persist(
    immer((set, get) => ({
      ...INITIAL_STATE,

      startResearch: (researchId) => {
        const state = get();
        if (state.currentResearch) return false;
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

      startResearchWithCost: (researchId) => {
        const state = get();
        if (state.currentResearch) {
          return {
            success: false,
            reason: 'lab_busy',
            message: 'Another experiment is already in progress.',
          };
        }

        const research = RESEARCHES[researchId];
        if (!research) {
          return {
            success: false,
            reason: 'not_found',
            message: 'Research not found.',
          };
        }

        const gameStats = useGameStore.getState().stats;
        if (
          !isDomainResearchAvailable(
            researchId,
            state.completedResearches,
            gameStats.totalCorpsesProcessed,
            gameStats.totalBuildingsBuilt,
          )
        ) {
          return {
            success: false,
            reason: 'locked',
            message: 'Research prerequisites are not yet met.',
          };
        }

        let paid = false;
        useGameStore.setState((gameDraft) => {
          paid = deductResourcesMut(gameDraft.resources, research.cost);
        });

        if (!paid) {
          return {
            success: false,
            reason: 'insufficient_resources',
            message: 'Not enough resources!',
          };
        }

        set((s) => {
          s.currentResearch = {
            researchId,
            startedAt: Date.now(),
            progress: 0,
          };
        });

        return {
          success: true,
          message: `Started researching: ${research.name}`,
          data: research,
        };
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
        let completedId: ResearchId | null = null;
        set((s) => {
          completedId = advanceResearchProgressMut(s, delta);
        });
        return completedId;
      },

      resetResearch: () => set(() => createInitialResearchState()),

      loadResearch: (rawState) => set(() => migrateResearchState(rawState, 2)),

      isResearchCompleted: (researchId) => get().completedResearches.includes(researchId),

      isResearchAvailable: (researchId, corpsesProcessed, buildingsBuilt) =>
        isDomainResearchAvailable(
          researchId,
          get().completedResearches,
          corpsesProcessed,
          buildingsBuilt,
        ),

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
      version: RESEARCH_SAVE_VERSION,
      partialize: (state) => ({
        completedResearches: state.completedResearches,
        currentResearch: state.currentResearch,
      }),
      migrate: (persisted, version) => migrateResearchState(persisted, version),
    },
  ),
);

export const selectCompletedResearches = (state: ResearchStore) => state.completedResearches;
export const selectCurrentResearch = (state: ResearchStore) => state.currentResearch;
