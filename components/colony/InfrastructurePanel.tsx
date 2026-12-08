'use client';

import { useMemo } from 'react';
import {
  useGameStore,
  selectBuildings,
  selectResources,
  selectUnits,
} from '@/stores/useGameStore';
import { useResearchStore, selectCompletedResearches } from '@/stores/useResearchStore';
import { BUILDING_STATS } from '@/lib/game/constants';
import { indexUnitsById } from '@/lib/game/calculations';
import { BuildingCard } from '@/components/ui/BuildingCard';
import { FactoryIcon, StructuresIcon } from '@/components/ui/Icons';
import { UNIT_TYPES, type Building, type BuildingType, type UnitType } from '@/types/game';

interface InfrastructurePanelProps {
  visibleOnMobile: boolean;
  onAssign: (buildingType: BuildingType, level: number) => void;
  onUnassign: (buildingType: BuildingType, level: number) => void;
  onUpgrade: (buildingId: string) => void;
}

export function InfrastructurePanel({
  visibleOnMobile,
  onAssign,
  onUnassign,
  onUpgrade,
}: InfrastructurePanelProps) {
  const buildings = useGameStore(selectBuildings);
  const units = useGameStore(selectUnits);
  const resources = useGameStore(selectResources);
  const completedResearches = useResearchStore(selectCompletedResearches);

  const unitsById = useMemo(() => indexUnitsById(units), [units]);

  const idleCountsByType = useMemo(() => {
    const counts = {
      skeleton: 0,
      zombie: 0,
      ghoul: 0,
      ghost: 0,
      vampire: 0,
    } as Record<UnitType, number>;

    for (const unit of units) {
      if (!unit.assignedTo) {
        counts[unit.type] += 1;
      }
    }
    return counts;
  }, [units]);

  const groupedBuildings = useMemo(() => {
    const groups = new Map<string, Building[]>();
    for (const building of buildings) {
      const key = `${building.type}:${building.level}`;
      const list = groups.get(key);
      if (list) {
        list.push(building);
      } else {
        groups.set(key, [building]);
      }
    }
    return Array.from(groups.values());
  }, [buildings]);

  void UNIT_TYPES;

  return (
    <section
      id="colony-panel-infrastructure"
      aria-labelledby="infrastructure-panel-heading"
      className={`lg:col-span-4 crypt-panel rounded-2xl p-4 flex-col gap-4 ${
        visibleOnMobile ? 'flex' : 'hidden lg:flex'
      }`}
    >
      <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
        <h2
          id="infrastructure-panel-heading"
          className="font-display text-xs font-bold tracking-[0.14em] text-bone uppercase flex items-center gap-2"
        >
          <FactoryIcon size={16} className="text-violet-400" />
          <span>Infrastructure</span>
        </h2>
        <span className="text-[11px] font-mono tabular-nums bg-slate-900/90 border border-slate-800 px-2.5 py-0.5 rounded-md text-violet-300 font-bold">
          {buildings.length} {buildings.length === 1 ? 'Complex' : 'Complexes'}
        </span>
      </div>

      {groupedBuildings.length === 0 ? (
        <div className="text-center py-12 px-4 flex flex-col items-center gap-3 rounded-xl border border-dashed border-slate-800 bg-[#090710]/60">
          <StructuresIcon size={28} className="text-slate-400" />
          <div>
            <p className="font-display text-sm text-bone tracking-wider">No Facilities Built</p>
            <p className="text-xs text-slate-400 mt-1 max-w-[240px]">
              Construct a <span className="text-yellow-200 font-medium">Graveyard</span> (20 bone)
              or <span className="text-amber-200 font-medium">Morgue</span> (30 bone) to automate
              production.
            </p>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {groupedBuildings.map((groupBuildings) => {
            const rep = groupBuildings[0];
            const preferredUnit = BUILDING_STATS[rep.type].preferredUnit;
            return (
              <BuildingCard
                key={`${rep.type}-${rep.level}`}
                groupBuildings={groupBuildings}
                unitsById={unitsById}
                idlePreferredCount={idleCountsByType[preferredUnit]}
                completedResearches={completedResearches}
                resources={resources}
                onAssign={onAssign}
                onUnassign={onUnassign}
                onUpgrade={onUpgrade}
              />
            );
          })}
        </div>
      )}
    </section>
  );
}
