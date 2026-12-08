'use client';

import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { persist } from 'zustand/middleware';
import { GameState, Resources, Unit, Building, ResourceType } from '@/types/game';
import { useResearchStore } from '@/stores/useResearchStore';
import { applySingleTickMut } from '@/lib/game/simulation';
import {
  assignUnitToBuildingMut,
  unassignUnitMut,
  upgradeBuildingMut,
} from '@/lib/game/actions';
import { createInitialGameState, migrateGameState } from '@/lib/game/migration';

const INITIAL_STATE: GameState = createInitialGameState();

interface GameStore extends GameState {
  // Resource management
  addResource: (type: ResourceType, amount: number) => void;
  removeResource: (type: ResourceType, amount: number) => boolean;
  hasResources: (resources: Partial<Resources>) => boolean;

  // Unit management
  addUnit: (unit: Unit) => void;
  removeUnit: (unitId: string) => void;
  updateUnit: (unitId: string, updates: Partial<Unit>) => void;
  assignUnitToBuilding: (unitId: string, buildingId: string) => boolean;
  unassignUnit: (unitId: string) => void;

  // Building management
  addBuilding: (building: Building) => void;
  removeBuilding: (buildingId: string) => void;
  updateBuilding: (buildingId: string, updates: Partial<Building>) => void;
  upgradeBuilding: (buildingId: string) => { success: boolean; message: string };

  // Game loop
  processTick: () => void;

  // State management
  resetGame: () => void;
  loadGame: (state: Partial<GameState> | unknown) => void;

  // Supabase persistence
  setSaveId: (saveId: string, userId: string) => void;
  getSaveData: () => GameState;
}

export const useGameStore = create<GameStore>()(
  persist(
    immer((set, get) => ({
      ...INITIAL_STATE,

      // Resource management
      addResource: (type, amount) =>
        set((state) => {
          state.resources[type] += amount;
        }),

      removeResource: (type, amount) => {
        let removed = false;
        set((s) => {
          if (s.resources[type] >= amount) {
            s.resources[type] -= amount;
            removed = true;
          }
        });
        return removed;
      },

      hasResources: (resources) => {
        const state = get();
        return Object.entries(resources).every(
          ([type, amount]) => state.resources[type as ResourceType] >= (amount || 0),
        );
      },

      // Unit management
      addUnit: (unit) =>
        set((state) => {
          state.units.push(unit);
          state.stats.totalUndeadCreated += 1;
          state.unitCurrentCounts[unit.type] += 1;
          state.unitCreatedCounts[unit.type] += 1;
        }),

      removeUnit: (unitId) =>
        set((state) => {
          const unit = state.units.find((u) => u.id === unitId);
          if (unit) {
            state.unitCurrentCounts[unit.type] = Math.max(
              0,
              state.unitCurrentCounts[unit.type] - 1,
            );
          }
          state.buildings.forEach((b) => {
            b.assignedUnits = b.assignedUnits.filter((id) => id !== unitId);
          });
          state.units = state.units.filter((u) => u.id !== unitId);
        }),

      updateUnit: (unitId, updates) =>
        set((state) => {
          const unit = state.units.find((u) => u.id === unitId);
          if (unit) {
            Object.assign(unit, updates);
          }
        }),

      // Building management
      addBuilding: (building) =>
        set((state) => {
          state.buildings.push({ ...building, assignedUnits: [] });
          state.stats.totalBuildingsBuilt += 1;
        }),

      removeBuilding: (buildingId) =>
        set((state) => {
          state.units.forEach((u) => {
            if (u.assignedTo === buildingId) {
              u.assignedTo = undefined;
            }
          });
          state.buildings = state.buildings.filter((b) => b.id !== buildingId);
        }),

      updateBuilding: (buildingId, updates) =>
        set((state) => {
          const building = state.buildings.find((b) => b.id === buildingId);
          if (building) {
            Object.assign(building, updates);
          }
        }),

      upgradeBuilding: (buildingId) => {
        let result: { success: boolean; message: string } = {
          success: false,
          message: 'Building not found.',
        };
        set((nextState) => {
          const res = upgradeBuildingMut(nextState, buildingId);
          result = { success: res.success, message: res.message };
        });
        return result;
      },

      assignUnitToBuilding: (unitId, buildingId) => {
        const completedResearches = useResearchStore.getState().completedResearches;
        let assigned = false;
        set((s) => {
          assigned = assignUnitToBuildingMut(s, unitId, buildingId, completedResearches).success;
        });
        return assigned;
      },

      unassignUnit: (unitId) =>
        set((state) => {
          unassignUnitMut(state, unitId);
        }),

      // Game loop
      processTick: () => {
        const completedResearches = useResearchStore.getState().completedResearches;
        set((state) => {
          applySingleTickMut(state, completedResearches);
        });
      },

      // State management
      resetGame: () => set(createInitialGameState()),

      loadGame: (partialState) =>
        set(() => migrateGameState(partialState, 1)),

      // Supabase persistence
      setSaveId: (saveId, userId) =>
        set((state) => {
          state.saveId = saveId;
          state.userId = userId;
        }),

      getSaveData: () => get(),
    })),
    {
      name: 'necroconomics-game-state',
      version: 2,
      migrate: (persisted, version) => migrateGameState(persisted, version),
    },
  ),
);

// Selectors to prevent unnecessary re-renders
export const selectResources = (state: GameStore) => state.resources;
export const selectUnits = (state: GameStore) => state.units;
export const selectBuildings = (state: GameStore) => state.buildings;
export const selectGamePhase = (state: GameStore) => state.gamePhase;
export const selectStats = (state: GameStore) => state.stats;
