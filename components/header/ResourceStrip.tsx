'use client';

import { useMemo, useState } from 'react';
import { useGameStore, selectResourceRates, selectResources } from '@/stores/useGameStore';
import { CORE_RESOURCES } from '@/lib/game/constants';
import { useResourceDepletion } from '@/lib/hooks/useResourceDepletion';
import { ResourceCard } from '@/components/ui/ResourceCard';
import { RESOURCE_TYPES, type ResourceType } from '@/types/game';

export function ResourceStrip() {
  const resources = useGameStore(selectResources);
  const resourceRates = useGameStore(selectResourceRates);
  const dangerResources = useResourceDepletion(resources);
  const [showAllResources, setShowAllResources] = useState(false);

  const visibleResources = useMemo(() => {
    if (showAllResources) return RESOURCE_TYPES;
    return RESOURCE_TYPES.filter((key) => {
      const amount = resources[key];
      const rate = resourceRates[key] ?? 0;
      return CORE_RESOURCES.includes(key) || amount > 0 || rate !== 0;
    });
  }, [showAllResources, resources, resourceRates]);

  const hiddenDormantCount = RESOURCE_TYPES.length - visibleResources.length;

  return (
    <section aria-label="Colony Resources" className="bg-[#090710]/85 px-3 sm:px-5 py-2.5">
      <div className="max-w-[1440px] mx-auto flex flex-col gap-2">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-4 xl:grid-cols-8 gap-2">
          {visibleResources.map((resource: ResourceType) => (
            <ResourceCard
              key={resource}
              resource={resource}
              amount={Math.max(0, resources[resource])}
              rate={resourceRates[resource] ?? 0}
              compact
              isDanger={dangerResources.has(resource)}
            />
          ))}
        </div>

        {(hiddenDormantCount > 0 || showAllResources) && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowAllResources((prev) => !prev)}
              aria-expanded={showAllResources}
              className="text-[11px] font-mono text-slate-300 hover:text-violet-300 px-2.5 py-1 rounded-md border border-slate-800/80 bg-[#0d0b14] hover:border-violet-500/35 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
            >
              {showAllResources
                ? 'Hide Dormant Stockpiles'
                : `Show All Stockpiles (+${hiddenDormantCount} dormant)`}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
