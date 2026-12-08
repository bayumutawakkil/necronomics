'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useGameStore } from '@/stores/useGameStore';
import { useUIStore } from '@/stores/useUIStore';
import { BUILDING_METADATA, UNIT_METADATA } from '@/lib/game/constants';
import type { BuildingType, UnitType } from '@/types/game';

export function useColonyActions() {
  const harvestCorpseAction = useGameStore((s) => s.harvestCorpse);
  const butcherCorpseAction = useGameStore((s) => s.butcherCorpse);
  const raiseUnitAction = useGameStore((s) => s.raiseUnit);
  const buildFacilityAction = useGameStore((s) => s.buildFacility);
  const upgradeBuildingAction = useGameStore((s) => s.upgradeBuilding);
  const assignPreferredWorkerAction = useGameStore((s) => s.assignPreferredWorker);
  const unassignWorkerAction = useGameStore((s) => s.unassignWorkerFromBuildingType);
  const addNotification = useUIStore((s) => s.addNotification);

  const [lastAction, setLastAction] = useState<string | null>(null);
  const pulseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
    };
  }, []);

  const pulse = useCallback((msg: string) => {
    setLastAction(msg);
    if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
    pulseTimerRef.current = setTimeout(() => setLastAction(null), 1800);
  }, []);

  const handleHarvestCorpse = useCallback(() => {
    const res = harvestCorpseAction();
    addNotification(res.message, res.success ? 'info' : 'warning');
    if (res.success) pulse('CORPSE HARVESTED');
  }, [harvestCorpseAction, addNotification, pulse]);

  const handleButcherCorpse = useCallback(() => {
    const res = butcherCorpseAction();
    addNotification(res.message, res.success ? 'info' : 'warning');
    if (res.success) pulse('BUTCHERED');
  }, [butcherCorpseAction, addNotification, pulse]);

  const handleRaiseUnit = useCallback(
    (type: UnitType) => {
      const res = raiseUnitAction(type);
      addNotification(res.message, res.success ? 'info' : 'warning');
      if (res.success) {
        const meta = UNIT_METADATA[type];
        pulse(`${type.toUpperCase()} ${meta.raiseVerb.toUpperCase()}`);
      }
    },
    [raiseUnitAction, addNotification, pulse],
  );

  const handleBuildFacility = useCallback(
    (type: BuildingType) => {
      const res = buildFacilityAction(type);
      addNotification(res.message, res.success ? 'info' : 'warning');
      if (res.success) {
        pulse(`${BUILDING_METADATA[type].label.toUpperCase()} BUILT`);
      }
    },
    [buildFacilityAction, addNotification, pulse],
  );

  const handleAssignWorker = useCallback(
    (buildingType: BuildingType, level: number) => {
      const res = assignPreferredWorkerAction(buildingType, level);
      addNotification(res.message, res.success ? 'info' : 'warning');
    },
    [assignPreferredWorkerAction, addNotification],
  );

  const handleUnassignWorker = useCallback(
    (buildingType: BuildingType, level: number) => {
      const res = unassignWorkerAction(buildingType, level);
      if (res.success) {
        addNotification(res.message, 'info');
      }
    },
    [unassignWorkerAction, addNotification],
  );

  const handleUpgradeBuilding = useCallback(
    (buildingId: string) => {
      const res = upgradeBuildingAction(buildingId);
      addNotification(res.message, res.success ? 'info' : 'warning');
      if (res.success) pulse('BUILDING UPGRADED');
    },
    [upgradeBuildingAction, addNotification, pulse],
  );

  return {
    lastAction,
    handleHarvestCorpse,
    handleButcherCorpse,
    handleRaiseUnit,
    handleBuildFacility,
    handleAssignWorker,
    handleUnassignWorker,
    handleUpgradeBuilding,
  };
}
