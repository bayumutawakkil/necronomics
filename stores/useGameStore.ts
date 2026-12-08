'use client';

import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { persist } from 'zustand/middleware';
import {
  ActionResult,
  Building,
  BuildingType,
  GameState,
  Resources,
  ResourceType,
  Unit,
  UnitType,
} from '@/types/game';
import { useResearchStore } from '@/stores/useResearchStore';
import { GAME_CONFIG } from '@/lib/game/constants';
import { calculateOfflineProgress } from '@/lib/game/calculations';
import {
  applySingleTickMut,
  simulateOfflineTicks,
  type OfflineSimulationResult,
} from '@/lib/game/simulation';
import {
  assignPreferredWorkerMut,
  assignUnitToBuildingMut,
  buildFacilityMut,
  butcherCorpseMut,
  harvestCorpseMut,
  raiseUnitMut,
  unassignUnitMut,
  unassignWorkerFromBuildingTypeMut,
  upgradeBuildingMut,
} from '@/lib/game/actions';
import {
  createInitialGameState,
  GAME_SAVE_VERSION,
  migrateGameState,
  serializeGameState,
} from '@/lib/game/migration';

const INITIAL_STATE: GameState = createInitialGameState();

export interface GameStore extends GameState {
  // Resource management
  addResource: (type: ResourceType, amount: number) => void;
  removeResource: (type: ResourceType, amount: number) => boolean;
  hasResources: (resources: Partial<Resources>) => boolean;

  // Player domain actions (atomic)
  harvestCorpse: () => ActionResult;
  butcherCorpse: () => ActionResult;
  raiseUnit: (type: UnitType) => ActionResult<Unit>;
  buildFacility: (type: BuildingType) => ActionResult<Building>;
  upgradeBuilding: (buildingId: string) => ActionResult<Building>;
  assignUnitToBuilding: (unitId: string, buildingId: string) => ActionResult;
  assignPreferredWorker: (buildingType: BuildingType, targetLevel?: number) => ActionResult;
  unassignUnit: (unitId: string) => ActionResult;
  unassignWorkerFromBuildingType: (buildingType: BuildingType, targetLevel?: number) => ActionResult;

  // Low-level entity operations (used by tests & state restoration)
  addUnit: (unit: Unit) => void;
  removeUnit: (unitId: string) => void;
  updateUnit: (unitId: string, updates: Partial<Unit>) => void;
  addBuilding: (building: Building) => void;
  removeBuilding: (buildingId: string) => void;
  updateBuilding: (buildingId: string, updates: Partial<Building>) => void;

  // Simulation & offline progress
  processTick: () => void;
  applyOfflineProgress: (now?: number) => OfflineSimulationResult | null;
  touchLastSaved: (now?: number) => void;

  // State management
  resetGame: () => void;
  loadGame: (state: unknown) => void;

  // Cloud save identifiers & serialization
  setSaveId: (saveId: string, userId: string) => void;
  getSaveData: () => GameState;
}

export const useGameStore = create<GameStore>()(
  persist(
    immer((set, get) => ({
      ...INITIAL_STATE,

      addResource: (type, amount) =>
        set((state) => {
          state.resources[type] += amount;
        }),

      removeResource: (type, amount) => {
        let removed = false;
        set((state) => {
          if (state.resources[type] >= amount) {
            state.resources[type] -= amount;
            removed = true;
          }
        });
        return removed;
      },

      hasResources: (resources) => {
        const state = get();
        return Object.entries(resources).every(
          ([type, amount]) => state.resources[type as ResourceType] >= (amount ?? 0),
        );
      },

      harvestCorpse: () => {
        let result: ActionResult = { success: true, message: '' };
        set((state) => {
          result = harvestCorpseMut(state);
        });
        return result;
      },

      butcherCorpse: () => {
        let result: ActionResult = {
          success: false,
          reason: 'insufficient_resources',
          message: 'Need 5 corpses!',
        };
        set((state) => {
          result = butcherCorpseMut(state);
        });
        return result;
      },

      raiseUnit: (type) => {
        const completedResearches = useResearchStore.getState().completedResearches;
        let result: ActionResult<Unit> = {
          success: false,
          reason: 'unknown',
          message: 'Unable to raise unit.',
        };
        set((state) => {
          result = raiseUnitMut(state, type, completedResearches);
        });
        return result;
      },

      buildFacility: (type) => {
        let result: ActionResult<Building> = {
          success: false,
          reason: 'insufficient_resources',
          message: 'Unable to construct facility.',
        };
        set((state) => {
          result = buildFacilityMut(state, type);
        });
        return result;
      },

      upgradeBuilding: (buildingId) => {
        let result: ActionResult<Building> = {
          success: false,
          reason: 'not_found',
          message: 'Building not found.',
        };
        set((state) => {
          result = upgradeBuildingMut(state, buildingId);
        });
        return result;
      },

      assignUnitToBuilding: (unitId, buildingId) => {
        const completedResearches = useResearchStore.getState().completedResearches;
        let result: ActionResult = {
          success: false,
          reason: 'not_found',
          message: 'Unit or building not found.',
        };
        set((state) => {
          result = assignUnitToBuildingMut(state, unitId, buildingId, completedResearches);
        });
        return result;
      },

      assignPreferredWorker: (buildingType, targetLevel) => {
        const completedResearches = useResearchStore.getState().completedResearches;
        let result: ActionResult = {
          success: false,
          reason: 'no_idle_workers',
          message: 'No idle workers available.',
        };
        set((state) => {
          result = assignPreferredWorkerMut(
            state,
            buildingType,
            completedResearches,
            targetLevel,
          );
        });
        return result;
      },

      unassignUnit: (unitId) => {
        let result: ActionResult = {
          success: false,
          reason: 'not_assigned',
          message: 'Unit is not assigned.',
        };
        set((state) => {
          result = unassignUnitMut(state, unitId);
        });
        return result;
      },

      unassignWorkerFromBuildingType: (buildingType, targetLevel) => {
        let result: ActionResult = {
          success: false,
          reason: 'no_assigned_workers',
          message: 'No assigned workers to remove.',
        };
        set((state) => {
          result = unassignWorkerFromBuildingTypeMut(state, buildingType, targetLevel);
        });
        return result;
      },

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
          for (const building of state.buildings) {
            building.assignedUnits = building.assignedUnits.filter((id) => id !== unitId);
          }
          state.units = state.units.filter((u) => u.id !== unitId);
        }),

      updateUnit: (unitId, updates) =>
        set((state) => {
          const unit = state.units.find((u) => u.id === unitId);
          if (unit) {
            Object.assign(unit, updates);
          }
        }),

      addBuilding: (building) =>
        set((state) => {
          state.buildings.push({ ...building, assignedUnits: [] });
          state.stats.totalBuildingsBuilt += 1;
        }),

      removeBuilding: (buildingId) =>
        set((state) => {
          for (const unit of state.units) {
            if (unit.assignedTo === buildingId) {
              unit.assignedTo = undefined;
            }
          }
          state.buildings = state.buildings.filter((b) => b.id !== buildingId);
        }),

      updateBuilding: (buildingId, updates) =>
        set((state) => {
          const building = state.buildings.find((b) => b.id === buildingId);
          if (building) {
            Object.assign(building, updates);
          }
        }),

      processTick: () => {
        const completedResearches = useResearchStore.getState().completedResearches;
        set((state) => {
          applySingleTickMut(state, completedResearches);
        });
      },

      applyOfflineProgress: (now = Date.now()) => {
        const gameSnapshot = serializeGameState(get());
        const offlineTicks = calculateOfflineProgress(
          gameSnapshot.lastSaved,
          GAME_CONFIG.OFFLINE_PROGRESS_CAP,
          now,
        );
        if (offlineTicks <= 0) return null;

        const researchState = useResearchStore.getState();
        const researchSnapshot = {
          completedResearches: [...researchState.completedResearches],
          currentResearch: researchState.currentResearch
            ? { ...researchState.currentResearch }
            : null,
        };

        const result = simulateOfflineTicks(gameSnapshot, researchSnapshot, offlineTicks, {
          now,
        });

        set(() => result.gameState);
        useResearchStore.getState().loadResearch(result.researchState);

        return result;
      },

      touchLastSaved: (now = Date.now()) =>
        set((state) => {
          state.lastSaved = now;
        }),

      resetGame: () => {
        set(() => createInitialGameState());
        useResearchStore.getState().resetResearch();
      },

      loadGame: (rawState) => set(() => migrateGameState(rawState, 1)),

      setSaveId: (saveId, userId) =>
        set((state) => {
          state.saveId = saveId;
          state.userId = userId;
        }),

      getSaveData: () => serializeGameState(get()),
    })),
    {
      name: 'necroconomics-game-state',
      version: GAME_SAVE_VERSION,
      partialize: (state) => serializeGameState(state),
      migrate: (persisted, version) => migrateGameState(persisted, version),
    },
  ),
);

// Granular selectors to keep component re-renders tightly scoped
export const selectResources = (state: GameStore) => state.resources;
export const selectResource = (type: ResourceType) => (state: GameStore) => state.resources[type];
export const selectResourceRates = (state: GameStore) => state.resourceRates;
export const selectUnits = (state: GameStore) => state.units;
export const selectBuildings = (state: GameStore) => state.buildings;
export const selectGamePhase = (state: GameStore) => state.gamePhase;
export const selectStats = (state: GameStore) => state.stats;
export const selectTick = (state: GameStore) => state.tick;
export const selectSaveId = (state: GameStore) => state.saveId;
export const selectLastSaved = (state: GameStore) => state.lastSaved;
export const selectUnitCurrentCounts = (state: GameStore) => state.unitCurrentCounts;
