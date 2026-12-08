'use client';

import { useEffect, useRef, useState } from 'react';
import { RESOURCE_TYPES, type Resources, type ResourceType } from '@/types/game';
import { RESOURCE_METADATA } from '@/lib/game/constants';
import { useUIStore } from '@/stores/useUIStore';

/**
 * Track positive-to-zero stockpile crossings and highlight depleted resources briefly.
 */
export function useResourceDepletion(resources: Resources): Set<ResourceType> {
  const addNotification = useUIStore((s) => s.addNotification);
  const [dangerResources, setDangerResources] = useState<Set<ResourceType>>(new Set());
  const prevResourcesRef = useRef<Resources>(resources);

  useEffect(() => {
    const prev = prevResourcesRef.current;
    const newlyDepleted = new Set<ResourceType>();

    for (const key of RESOURCE_TYPES) {
      if (prev[key] > 0 && resources[key] <= 0) {
        newlyDepleted.add(key);
        addNotification(
          `Warning: ${RESOURCE_METADATA[key].label.toLowerCase()} depleted!`,
          'warning',
        );
      }
    }

    prevResourcesRef.current = resources;

    if (newlyDepleted.size === 0) return;

    const showTimer = setTimeout(() => setDangerResources(newlyDepleted), 0);
    const clearTimer = setTimeout(() => setDangerResources(new Set()), 1500);
    return () => {
      clearTimeout(showTimer);
      clearTimeout(clearTimer);
    };
  }, [resources, addNotification]);

  return dangerResources;
}
