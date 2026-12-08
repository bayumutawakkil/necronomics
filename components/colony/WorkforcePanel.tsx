'use client';

import { useMemo } from 'react';
import {
  useGameStore,
  selectResourceRates,
  selectResources,
  selectUnits,
} from '@/stores/useGameStore';
import { useResearchStore, selectCompletedResearches } from '@/stores/useResearchStore';
import { ResourceRatesPanel } from '@/components/ui/ResourceRatesPanel';
import { UnitCard } from '@/components/ui/UnitCard';
import { CorpseIcon, MorgueIcon } from '@/components/ui/Icons';
import { UNIT_TYPES, type Unit, type UnitType } from '@/types/game';

interface WorkforcePanelProps {
  visibleOnMobile: boolean;
}

export function WorkforcePanel({ visibleOnMobile }: WorkforcePanelProps) {
  const units = useGameStore(selectUnits);
  const resources = useGameStore(selectResources);
  const resourceRates = useGameStore(selectResourceRates);
  const completedResearches = useResearchStore(selectCompletedResearches);

  const { assignedTotal, idleTotal, unitsByType } = useMemo(() => {
    const grouped: Record<UnitType, Unit[]> = {
      skeleton: [],
      zombie: [],
      ghoul: [],
      ghost: [],
      vampire: [],
    };
    let assigned = 0;

    for (const unit of units) {
      grouped[unit.type].push(unit);
      if (unit.assignedTo) assigned += 1;
    }

    return {
      assignedTotal: assigned,
      idleTotal: units.length - assigned,
      unitsByType: grouped,
    };
  }, [units]);

  const activeTypeCount = useMemo(
    () => UNIT_TYPES.filter((type) => unitsByType[type].length > 0).length,
    [unitsByType],
  );

  return (
    <section
      id="colony-panel-workforce"
      aria-labelledby="workforce-panel-heading"
      className={`lg:col-span-4 crypt-panel rounded-2xl p-4 flex-col gap-4 ${
        visibleOnMobile ? 'flex' : 'hidden lg:flex'
      }`}
    >
      <div className="flex items-center justify-between border-b border-slate-800/80 pb-3 gap-2">
        <h2
          id="workforce-panel-heading"
          className="font-display text-xs font-bold tracking-[0.14em] text-bone uppercase flex items-center gap-2"
        >
          <CorpseIcon size={16} className="text-violet-400" />
          <span>Workforce &amp; Flow</span>
        </h2>
        <div className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums">
          <span className="px-2 py-0.5 rounded bg-emerald-950/50 border border-emerald-500/30 text-emerald-300 font-semibold">
            {assignedTotal} work
          </span>
          <span className="px-2 py-0.5 rounded bg-amber-950/50 border border-amber-500/30 text-amber-300 font-semibold">
            {idleTotal} idle
          </span>
        </div>
      </div>

      <ResourceRatesPanel rates={resourceRates} resources={resources} />

      <div className="flex items-center justify-between pt-1">
        <h3 className="font-display text-[11px] font-bold text-slate-400 tracking-wider uppercase">
          Undead Cohorts ({units.length})
        </h3>
        <span className="text-[11px] font-mono tabular-nums text-slate-400">
          {activeTypeCount} active types
        </span>
      </div>

      {units.length === 0 ? (
        <div className="text-center py-10 px-4 flex flex-col items-center gap-2.5 rounded-xl border border-dashed border-slate-800 bg-[#090710]/60">
          <MorgueIcon size={26} className="text-slate-400" />
          <div>
            <p className="font-display text-sm text-bone tracking-wider">No Undead Raised</p>
            <p className="text-xs text-slate-400 mt-1 max-w-[220px]">
              Raise Skeletons under Undead Incantations and assign them to boost facility yields.
            </p>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {UNIT_TYPES.map((type) => {
            const group = unitsByType[type];
            if (group.length === 0) return null;
            return (
              <UnitCard
                key={type}
                unit={group[0]}
                count={group.length}
                groupUnits={group}
                completedResearches={completedResearches}
              />
            );
          })}
        </div>
      )}
    </section>
  );
}
