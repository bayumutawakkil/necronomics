'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { useGameStore, selectLastSaved, selectSaveId } from '@/stores/useGameStore';
import { useResearchStore } from '@/stores/useResearchStore';
import { useUIStore } from '@/stores/useUIStore';
import {
  backupColonyToCloud,
  isCloudSaveAvailable,
  isValidSaveId,
  restoreColonyFromCloud,
} from '@/lib/services/cloudSave';

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

export function useCloudSave() {
  const saveId = useGameStore(selectSaveId);
  const lastSaved = useGameStore(selectLastSaved);
  const addNotification = useUIStore((s) => s.addNotification);

  const [cloudOpen, setCloudOpen] = useState(false);
  const [loadInputId, setLoadInputId] = useState('');
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);

  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const cloudConfigured = isCloudSaveAvailable();

  const closeMenu = useCallback((restoreFocus = false) => {
    setCloudOpen(false);
    if (restoreFocus) {
      triggerRef.current?.focus();
    }
  }, []);

  useEffect(() => {
    if (!cloudOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeMenu(true);
      }
    };

    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        closeMenu(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('mousedown', handleClickOutside);
    };
  }, [cloudOpen, closeMenu]);

  const handleCloudSave = useCallback(
    async (showNotification = true) => {
      if (!cloudConfigured) {
        setSyncStatus('error');
        setSyncError('Cloud save is disabled (missing Supabase credentials).');
        if (showNotification) {
          addNotification('Cloud save is disabled in this environment.', 'warning');
        }
        return;
      }

      let activeSaveId = useGameStore.getState().saveId;
      if (!activeSaveId) {
        activeSaveId = uuidv4();
        useGameStore.getState().setSaveId(activeSaveId, '');
      }

      setSyncStatus('syncing');
      try {
        const gameState = useGameStore.getState().getSaveData();
        const researchStore = useResearchStore.getState();
        await backupColonyToCloud(activeSaveId, gameState, {
          completedResearches: researchStore.completedResearches,
          currentResearch: researchStore.currentResearch,
        });

        setSyncStatus('synced');
        setSyncError(null);
        if (showNotification) {
          addNotification('Colony backed up to cloud!', 'info');
        }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Sync failed';
        setSyncStatus('error');
        setSyncError(message);
        if (showNotification) {
          addNotification('Cloud save failed.', 'warning');
        }
      }
    },
    [addNotification, cloudConfigured],
  );

  useEffect(() => {
    if (saveId && lastSaved > 0 && cloudConfigured) {
      const timer = setTimeout(() => {
        void handleCloudSave(false);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [lastSaved, saveId, cloudConfigured, handleCloudSave]);

  const handleCloudLoad = useCallback(
    async (targetId: string) => {
      if (!cloudConfigured) {
        addNotification('Cloud save is disabled in this environment.', 'warning');
        return;
      }

      const trimmed = targetId.trim();
      if (!isValidSaveId(trimmed)) {
        addNotification('Enter a valid UUID Save ID.', 'warning');
        setSyncError('Invalid Save ID format (expected UUID).');
        return;
      }

      setSyncStatus('syncing');
      try {
        const restored = await restoreColonyFromCloud(trimmed);
        if (!restored) {
          addNotification('Save ID not found.', 'warning');
          setSyncStatus('error');
          return;
        }

        useGameStore.getState().loadGame(restored.game);
        if (restored.research) {
          useResearchStore.getState().loadResearch(restored.research);
        }
        setSyncStatus('synced');
        setSyncError(null);
        addNotification('Colony restored from cloud!', 'info');
        closeMenu(true);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Download failed';
        setSyncStatus('error');
        setSyncError(message);
        addNotification('Cloud load failed.', 'warning');
      }
    },
    [addNotification, closeMenu, cloudConfigured],
  );

  const handleGenerateNewId = useCallback(() => {
    const newId = uuidv4();
    useGameStore.getState().setSaveId(newId, '');
    addNotification('Generated new Save ID.', 'info');
  }, [addNotification]);

  const handleCopySaveId = useCallback(() => {
    if (!saveId) return;
    navigator.clipboard.writeText(saveId);
    addNotification('Save ID copied to clipboard.', 'info');
  }, [saveId, addNotification]);

  return {
    saveId,
    cloudOpen,
    setCloudOpen,
    closeMenu,
    loadInputId,
    setLoadInputId,
    syncStatus,
    syncError,
    cloudConfigured,
    menuRef,
    triggerRef,
    handleCloudSave,
    handleCloudLoad,
    handleGenerateNewId,
    handleCopySaveId,
  };
}
