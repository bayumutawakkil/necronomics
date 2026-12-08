'use client';

import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { v4 as uuidv4 } from 'uuid';
import { GAME_CONFIG } from '@/lib/game/constants';
import type { EventSeverity, UIState } from '@/types/game';

const INITIAL_UI_STATE: UIState = {
  panelVisibility: {
    resources: true,
    units: true,
    buildings: true,
    events: true,
  },
  notifications: [],
  activeModal: null,
  modalData: {},
  selectedUnitId: null,
  selectedBuildingId: null,
};

const notificationTimers = new Map<string, ReturnType<typeof setTimeout>>();

function clearNotificationTimer(id: string): void {
  const handle = notificationTimers.get(id);
  if (handle) {
    clearTimeout(handle);
    notificationTimers.delete(id);
  }
}

interface UIStore extends UIState {
  togglePanel: (panel: keyof UIState['panelVisibility']) => void;
  setPanelVisibility: (panel: keyof UIState['panelVisibility'], visible: boolean) => void;

  addNotification: (message: string, severity?: EventSeverity) => void;
  removeNotification: (id: string) => void;
  clearNotifications: () => void;

  openModal: (modalName: string, data?: Record<string, unknown>) => void;
  closeModal: () => void;

  selectUnit: (unitId: string | null) => void;
  selectBuilding: (buildingId: string | null) => void;
}

export const useUIStore = create<UIStore>()(
  immer((set) => ({
    ...INITIAL_UI_STATE,

    togglePanel: (panel) =>
      set((state) => {
        state.panelVisibility[panel] = !state.panelVisibility[panel];
      }),

    setPanelVisibility: (panel, visible) =>
      set((state) => {
        state.panelVisibility[panel] = visible;
      }),

    addNotification: (message, severity = 'info') => {
      const id = `notif-${uuidv4()}`;
      const droppedIds: string[] = [];

      set((state) => {
        state.notifications.push({
          id,
          message,
          severity,
          timestamp: Date.now(),
        });

        if (state.notifications.length > 5) {
          const overflow = state.notifications.length - 5;
          for (let i = 0; i < overflow; i++) {
            droppedIds.push(state.notifications[i].id);
          }
          state.notifications = state.notifications.slice(-5);
        }
      });

      for (const droppedId of droppedIds) {
        clearNotificationTimer(droppedId);
      }

      const timer = setTimeout(() => {
        notificationTimers.delete(id);
        useUIStore.setState((draft) => {
          draft.notifications = draft.notifications.filter((n) => n.id !== id);
        });
      }, GAME_CONFIG.NOTIFICATION_TIMEOUT);

      notificationTimers.set(id, timer);
    },

    removeNotification: (id) => {
      clearNotificationTimer(id);
      set((state) => {
        state.notifications = state.notifications.filter((n) => n.id !== id);
      });
    },

    clearNotifications: () => {
      for (const id of notificationTimers.keys()) {
        clearNotificationTimer(id);
      }
      set((state) => {
        state.notifications = [];
      });
    },

    openModal: (modalName, data = {}) =>
      set((state) => {
        state.activeModal = modalName;
        state.modalData = data;
      }),

    closeModal: () =>
      set((state) => {
        state.activeModal = null;
        state.modalData = {};
      }),

    selectUnit: (unitId) =>
      set((state) => {
        state.selectedUnitId = unitId;
      }),

    selectBuilding: (buildingId) =>
      set((state) => {
        state.selectedBuildingId = buildingId;
      }),
  })),
);

export const selectNotifications = (state: UIStore) => state.notifications;
export const selectPanelVisibility = (state: UIStore) => state.panelVisibility;
export const selectActiveModal = (state: UIStore) => state.activeModal;
