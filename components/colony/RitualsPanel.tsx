'use client';

import {
  useGameStore,
  selectBuildings,
  selectResources,
  selectStats,
  selectUnitCurrentCounts,
} from '@/stores/useGameStore';
import { useResearchStore, selectCompletedResearches } from '@/stores/useResearchStore';
import {
  UNIT_COST_SCALING,
  UNIT_METADATA,
  UNIT_STATS,
} from '@/lib/game/constants';
import { calculateUnitCost } from '@/lib/game/calculations';
import { getUnitUnlockStatus, hasResources } from '@/lib/game/actions';
import { ActionButton } from '@/components/ui/ActionButton';
import { CorpseIcon, GraveyardIcon, StructuresIcon, UnitIcon } from '@/components/ui/Icons';
import { InfoHint } from '@/components/ui/Tooltip';
import { FacilityBuildGrid } from './FacilityBuildGrid';
import { UNIT_TYPES, type BuildingType } from '@/types/game';

interface RitualsPanelProps {
  visibleOnMobile: boolean;
  lastAction: string | null;
  onHarvestCorpse: () => void;
  onButcherCorpse: () => void;
  onRaiseUnit: (type: (typeof UNIT_TYPES)[number]) => void;
  onBuildFacility: (type: BuildingType) => void;
}

export function RitualsPanel({
  visibleOnMobile,
  lastAction,
  onHarvestCorpse,
  onButcherCorpse,
  onRaiseUnit,
  onBuildFacility,
}: RitualsPanelProps) {
  const resources = useGameStore(selectResources);
  const stats = useGameStore(selectStats);
  const unitCurrentCounts = useGameStore(selectUnitCurrentCounts);
  const buildings = useGameStore(selectBuildings);
  const completedResearches = useResearchStore(selectCompletedResearches);

  const butcherBatches = Math.floor(resources.corpse / 5);
  const buildingCountsByType = buildings.reduce((acc, b) => {
    acc[b.type] = (acc[b.type] ?? 0) + 1;
    return acc;
  }, {} as Partial<Record<BuildingType, number>>);

  return (
    <section
      id="colony-panel-actions"
      aria-labelledby="rituals-panel-heading"
      className={`lg:col-span-4 crypt-panel rounded-2xl p-4 flex-col gap-5 ${
        visibleOnMobile ? 'flex' : 'hidden lg:flex'
      }`}
    >
      <div className="flex items-center justify-between border-b border-slate-800/80 pb-3 gap-2">
        <h2
          id="rituals-panel-heading"
          className="font-display text-xs font-bold tracking-[0.14em] text-bone uppercase flex items-center gap-2"
        >
          <StructuresIcon size={16} className="text-violet-400" />
          <span>Rituals &amp; Construction</span>
        </h2>
        {lastAction && (
          <span
            role="status"
            className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-violet-500/20 border border-violet-400/40 text-violet-200 animate-fade-in-up"
          >
            {lastAction}
          </span>
        )}
      </div>

      {/* Harvesting & Butchery */}
      <div className="flex flex-col gap-2.5">
        <h3 className="font-display text-[11px] font-bold text-slate-400 tracking-wider uppercase">
          Alchemical Harvesting
        </h3>

        <ActionButton
          icon={<CorpseIcon size={20} className="text-rose-400" />}
          label="Harvest Corpse"
          subtitle="Scavenge nearby battlefields"
          disabled={false}
          onClick={onHarvestCorpse}
          badgeText="FREE · +1 Corpse"
          variant="danger"
        />

        <ActionButton
          icon={<GraveyardIcon size={20} className="text-amber-200" />}
          label="Butcher Corpses"
          subtitle="Process raw corpses into building materials"
          countBadge={butcherBatches > 0 ? `${butcherBatches} ready` : undefined}
          disabled={resources.corpse < 5}
          onClick={onButcherCorpse}
          costs={{ corpse: 5 }}
          resources={resources}
          effectText="→ +8 bone, +4 flesh"
          variant="secondary"
        />
      </div>

      {/* Undead Incantations */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-[11px] font-bold text-slate-400 tracking-wider uppercase">
            Undead Incantations
          </h3>
          <InfoHint
            align="right"
            label="Unit cost scaling"
            content="Each living unit of a type increases its next raise cost by 10% (1.1^alive). When a unit decays and dies, costs drop back down and it salvages +2 bone & +3 flesh."
          />
        </div>

        {UNIT_TYPES.map((type) => {
          const meta = UNIT_METADATA[type];
          const unlock = getUnitUnlockStatus(type, stats);
          const cost = calculateUnitCost(
            UNIT_STATS[type].baseCost,
            unitCurrentCounts[type],
            UNIT_COST_SCALING,
            completedResearches,
            type,
          );
          const affordable = hasResources(resources, cost);

          return (
            <ActionButton
              key={type}
              icon={<UnitIcon name={type} size={20} />}
              label={meta.raiseActionLabel}
              subtitle={meta.subtitle}
              countBadge={`${unitCurrentCounts[type]} alive`}
              disabled={!unlock.unlocked || !affordable}
              onClick={() => onRaiseUnit(type)}
              costs={cost}
              resources={resources}
              locked={!unlock.unlocked}
              lockProgress={
                !unlock.unlocked
                  ? {
                      current: unlock.current,
                      target: unlock.target,
                      unit: unlock.unitLabel,
                    }
                  : undefined
              }
              variant={meta.actionVariant}
            />
          );
        })}
      </div>

      <FacilityBuildGrid
        resources={resources}
        buildingCountsByType={buildingCountsByType}
        onBuildFacility={onBuildFacility}
      />
    </section>
  );
}
