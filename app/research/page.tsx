'use client';

import { useState } from 'react';
import { GameHeader } from '@/components/ui/GameHeader';
import { InfoHint } from '@/components/ui/Tooltip';
import { useGameStore } from '@/stores/useGameStore';
import { useResearchStore } from '@/stores/useResearchStore';
import { useUIStore } from '@/stores/useUIStore';
import { useGameLoop } from '@/lib/hooks/useGameLoop';
import { RESEARCHES, RESEARCH_CATEGORIES } from '@/lib/game/researches';
import { Research, ResearchCategory, ResearchId } from '@/types/research';
import { Resources } from '@/types/game';
import {
  CorpseIcon,
  LabIcon,
  StarIcon,
  CheckIcon,
  LockIcon,
  StructuresIcon,
  ClockIcon,
  ResearchIcon,
  ResourceIcon,
} from '@/components/ui/Icons';

const RESOURCE_SHORT_LABELS: Record<keyof Resources, string> = {
  corpse: 'corpse',
  bone: 'bone',
  flesh: 'flesh',
  soul_residue: 'soul',
  necrotic_cement: 'cement',
  biomatter_fuel: 'fuel',
  magic_battery: 'battery',
  ritual_energy: 'ritual',
};

function formatResearchEffects(research: Research): string[] {
  const badges: string[] = [];
  const { effects } = research;

  if (effects.unitEfficiencyBonus) {
    Object.entries(effects.unitEfficiencyBonus).forEach(([unit, bonus]) => {
      if (bonus) badges.push(`+${Math.round(bonus * 100)}% ${unit} efficiency`);
    });
  }
  if (effects.buildingProductionMultiplier) {
    const entries = Object.entries(effects.buildingProductionMultiplier);
    if (entries.length >= 6) {
      const mult = entries[0]?.[1];
      if (mult) badges.push(`+${Math.round((mult - 1) * 100)}% all facility output`);
    } else {
      entries.forEach(([bld, mult]) => {
        if (mult) badges.push(`+${Math.round((mult - 1) * 100)}% ${bld.replace(/_/g, ' ')} output`);
      });
    }
  }
  if (effects.decayRateReduction) {
    const entries = Object.entries(effects.decayRateReduction);
    if (entries.length >= 5) {
      const red = entries[0]?.[1];
      if (red) badges.push(`-${Math.round(red * 100)}% all unit decay`);
    } else {
      entries.forEach(([unit, red]) => {
        if (red) badges.push(`-${Math.round(red * 100)}% ${unit} decay`);
      });
    }
  }
  if (effects.unitCostReduction) {
    Object.entries(effects.unitCostReduction).forEach(([unit, red]) => {
      if (red) badges.push(`-${Math.round(red * 100)}% ${unit} cost`);
    });
  }
  if (effects.maxUnitsIncrease) {
    badges.push(`+${effects.maxUnitsIncrease} worker slots / building`);
  }
  if (effects.maintenanceReduction) {
    badges.push(`-${Math.round(effects.maintenanceReduction * 100)}% building upkeep`);
  }

  return badges;
}

export default function ResearchPage() {
  useGameLoop();

  const resources = useGameStore((s) => s.resources);
  const stats = useGameStore((s) => s.stats);
  const removeResource = useGameStore((s) => s.removeResource);
  const hasResources = useGameStore((s) => s.hasResources);

  const completedResearches = useResearchStore((s) => s.completedResearches);
  const currentResearch = useResearchStore((s) => s.currentResearch);
  const startResearch = useResearchStore((s) => s.startResearch);
  const cancelResearch = useResearchStore((s) => s.cancelResearch);
  const getResearchStatus = useResearchStore((s) => s.getResearchStatus);

  const addNotification = useUIStore((s) => s.addNotification);

  const [selectedCategory, setSelectedCategory] = useState<ResearchCategory | 'all'>('all');
  const [confirmAbort, setConfirmAbort] = useState(false);

  const handleStartResearch = (researchId: string) => {
    const id = researchId as ResearchId;
    const research = RESEARCHES[id];
    if (!research) return;

    if (!hasResources(research.cost)) {
      addNotification('Not enough resources!', 'warning');
      return;
    }

    Object.entries(research.cost).forEach(([res, amt]) => {
      if (amt) removeResource(res as keyof Resources, amt);
    });

    if (startResearch(id)) {
      setConfirmAbort(false);
      addNotification(`Started researching: ${research.name}`, 'info');
    }
  };

  const handleConfirmAbort = () => {
    cancelResearch();
    setConfirmAbort(false);
    addNotification('Research cancelled (spent resources are not refunded).', 'warning');
  };

  const allResearches = Object.values(RESEARCHES);
  const filteredResearches = allResearches.filter(
    (r) => selectedCategory === 'all' || r.category === selectedCategory,
  );

  const researchesByStatus = {
    available: filteredResearches.filter(
      (r) =>
        getResearchStatus(r.id, stats.totalCorpsesProcessed, stats.totalBuildingsBuilt) ===
        'available',
    ),
    locked: filteredResearches.filter(
      (r) =>
        getResearchStatus(r.id, stats.totalCorpsesProcessed, stats.totalBuildingsBuilt) ===
        'locked',
    ),
    completed: filteredResearches.filter(
      (r) =>
        getResearchStatus(r.id, stats.totalCorpsesProcessed, stats.totalBuildingsBuilt) ===
        'completed',
    ),
  };

  const totalCount = allResearches.length;
  const completedTotal = completedResearches.length;

  return (
    <div className="min-h-screen text-slate-100 flex flex-col font-sans select-none relative">
      {/* Atmosphere Gfx */}
      <div className="necro-bg-fog animate-fog-drift" aria-hidden="true" />
      <div className="necro-bg-vignette" aria-hidden="true" />

      <GameHeader subtitle="Research Lab" />

      {/* Main Container */}
      <main className="flex-1 px-3 sm:px-5 py-6 max-w-[1440px] w-full mx-auto z-10 flex flex-col gap-6 pb-16">
        {/* Lab Overview & Progress */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 crypt-panel rounded-2xl px-4 py-3.5">
          <div className="flex items-center gap-3">
            <LabIcon size={20} className="text-violet-400 shrink-0" />
            <div>
              <h2 className="font-display text-sm font-bold tracking-wider uppercase text-bone">
                Necromantic Archives
              </h2>
              <p className="text-xs text-slate-400">
                Completed upgrades apply dynamically to both existing and newly raised units &amp; facilities.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 font-mono tabular-nums text-xs shrink-0">
            <span className="px-2.5 py-1 rounded-lg bg-[#090710] border border-slate-800 text-emerald-300 font-bold">
              {completedTotal}/{totalCount} Perfected
            </span>
          </div>
        </div>

        {/* Ongoing Research Area */}
        {currentResearch && (() => {
          const research = RESEARCHES[currentResearch.researchId];
          if (!research) return null;
          const pct = Math.min(100, currentResearch.progress);
          const remainingSeconds = Math.max(
            0,
            Math.ceil(research.duration * (1 - pct / 100)),
          );
          const effectBadges = formatResearchEffects(research);

          return (
            <section className="crypt-panel border-violet-500/40 rounded-2xl p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-xs font-bold tracking-[0.14em] text-violet-300 uppercase flex items-center gap-2">
                  <LabIcon size={16} className="text-violet-400 animate-pulse" />
                  <span>Ongoing Lab Experiment</span>
                </h2>
                <span className="text-xs font-mono tabular-nums text-violet-200 font-bold">
                  ~{remainingSeconds}s remaining
                </span>
              </div>

              <div className="flex flex-col md:flex-row md:items-center gap-4 p-4 bg-[#090710]/90 border border-slate-800/80 rounded-xl">
                <div className="h-12 w-12 rounded-xl bg-violet-950/60 border border-violet-500/35 flex items-center justify-center shrink-0">
                  <ResearchIcon name={research.icon} size={28} />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <h3 className="font-display text-base font-bold text-bone uppercase tracking-wider">
                      {research.name}
                    </h3>
                    {effectBadges.map((badge) => (
                      <span
                        key={badge}
                        className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950/50 border border-emerald-500/30 text-emerald-300 font-semibold"
                      >
                        {badge}
                      </span>
                    ))}
                  </div>
                  <p className="text-xs text-slate-300 mb-3">{research.description}</p>

                  <div className="relative w-full h-2.5 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                    <div
                      className="relative h-full bg-gradient-to-r from-violet-600 via-indigo-500 to-violet-400 transition-all duration-500 shadow-[0_0_12px_rgba(147,83,255,0.45)]"
                      style={{ width: `${pct}%` }}
                    >
                      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/25 to-transparent animate-progress-shimmer" />
                    </div>
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-400 font-mono tabular-nums mt-1.5">
                    <span>{Math.floor(pct)}% Complete</span>
                    <span>
                      {Math.min(research.duration, research.duration - remainingSeconds)}s /{' '}
                      {research.duration}s
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!confirmAbort ? (
                    <button
                      type="button"
                      onClick={() => setConfirmAbort(true)}
                      className="w-full md:w-auto px-4 py-2 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 hover:border-rose-400/55 text-rose-200 font-bold rounded-lg text-xs font-display uppercase tracking-wider cursor-pointer transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                    >
                      Abort
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleConfirmAbort}
                        className="px-3 py-2 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-lg text-[11px] font-display uppercase tracking-wider cursor-pointer transition-all active:scale-95"
                      >
                        Confirm (No Refund)
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAbort(false)}
                        className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold rounded-lg text-[11px] cursor-pointer"
                      >
                        Keep
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </section>
          );
        })()}

        {/* Category Tabs */}
        <div
          role="tablist"
          aria-label="Research categories"
          className="flex flex-wrap gap-1.5 items-center bg-[#0d0b14]/90 p-1.5 border border-slate-800/80 rounded-xl self-start"
        >
          {(['all', ...Object.keys(RESEARCH_CATEGORIES)] as (ResearchCategory | 'all')[]).map(
            (catKey) => {
              const catItems = allResearches.filter(
                (r) => catKey === 'all' || r.category === catKey,
              );
              const affordableInCat = catItems.filter(
                (r) =>
                  getResearchStatus(
                    r.id,
                    stats.totalCorpsesProcessed,
                    stats.totalBuildingsBuilt,
                  ) === 'available' && hasResources(r.cost),
              ).length;

              const isSelected = selectedCategory === catKey;
              const catMeta =
                catKey === 'all' ? null : RESEARCH_CATEGORIES[catKey as ResearchCategory];

              return (
                <button
                  key={catKey}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedCategory(catKey)}
                  className={`px-3.5 py-2 rounded-lg font-display text-[11px] font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
                    isSelected
                      ? 'bg-violet-600/20 border border-violet-400/45 text-bone shadow-md'
                      : 'border border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                  }`}
                >
                  {catMeta && <ResearchIcon name={catMeta.icon} size={13} />}
                  <span>{catMeta ? catMeta.name : 'All Fields'}</span>
                  <span className="text-[10px] font-mono tabular-nums text-slate-400">
                    ({catItems.length})
                  </span>
                  {affordableInCat > 0 && (
                    <span
                      className="w-2 h-2 rounded-full bg-emerald-400"
                      title={`${affordableInCat} affordable`}
                    />
                  )}
                </button>
              );
            },
          )}
        </div>

        {/* Available Field Cards */}
        {researchesByStatus.available.length > 0 && (
          <section className="crypt-panel rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
              <h2 className="font-display text-xs font-bold tracking-[0.14em] text-bone uppercase flex items-center gap-2">
                <StarIcon size={16} className="text-violet-400" />
                <span>Available Research Upgrades</span>
                <InfoHint
                  label="Research rules"
                  content="Only one experiment can run at a time. Costs are deducted immediately when starting."
                />
              </h2>
              <span className="text-[11px] font-mono tabular-nums bg-slate-900 border border-slate-800 px-2.5 py-0.5 rounded-md text-violet-300 font-bold">
                {researchesByStatus.available.length}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {researchesByStatus.available.map((research) => (
                <ResearchCard
                  key={research.id}
                  research={research}
                  status="available"
                  resources={resources}
                  onStart={handleStartResearch}
                  canAfford={hasResources(research.cost)}
                  isResearching={!!currentResearch}
                />
              ))}
            </div>
          </section>
        )}

        {/* Locked Fields */}
        {researchesByStatus.locked.length > 0 && (
          <section className="crypt-panel rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
              <h2 className="font-display text-xs font-bold tracking-[0.14em] text-slate-300 uppercase flex items-center gap-2">
                <LockIcon size={16} className="text-amber-400" />
                <span>Locked Discoveries</span>
              </h2>
              <span className="text-[11px] font-mono tabular-nums bg-slate-900 border border-slate-800 px-2.5 py-0.5 rounded-md text-slate-300 font-bold">
                {researchesByStatus.locked.length}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {researchesByStatus.locked.map((research) => (
                <ResearchCard
                  key={research.id}
                  research={research}
                  status="locked"
                  resources={resources}
                  completedResearches={completedResearches}
                  corpsesProcessed={stats.totalCorpsesProcessed}
                  buildingsBuilt={stats.totalBuildingsBuilt}
                />
              ))}
            </div>
          </section>
        )}

        {/* Completed Upgrades */}
        {researchesByStatus.completed.length > 0 && (
          <section className="crypt-panel rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
              <h2 className="font-display text-xs font-bold tracking-[0.14em] text-emerald-300 uppercase flex items-center gap-2">
                <CheckIcon size={16} className="text-emerald-400" strokeWidth={3} />
                <span>Perfected Researches</span>
              </h2>
              <span className="text-[11px] font-mono tabular-nums bg-slate-900 border border-slate-800 px-2.5 py-0.5 rounded-md text-emerald-300 font-bold">
                {researchesByStatus.completed.length}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {researchesByStatus.completed.map((research) => (
                <ResearchCard
                  key={research.id}
                  research={research}
                  status="completed"
                  resources={resources}
                />
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

interface ResearchCardProps {
  research: Research;
  status: 'available' | 'locked' | 'completed';
  resources: Resources;
  onStart?: (id: string) => void;
  canAfford?: boolean;
  isResearching?: boolean;
  completedResearches?: string[];
  corpsesProcessed?: number;
  buildingsBuilt?: number;
}

function ResearchCard({
  research,
  status,
  resources,
  onStart,
  canAfford,
  isResearching,
  completedResearches = [],
  corpsesProcessed = 0,
  buildingsBuilt = 0,
}: ResearchCardProps) {
  const effectBadges = formatResearchEffects(research);
  const costEntries = Object.entries(research.cost).filter(
    ([, amt]) => (amt ?? 0) > 0,
  ) as [keyof Resources, number][];

  const missingResources = costEntries
    .filter(([res, amt]) => resources[res] < amt)
    .map(([res]) => RESOURCE_SHORT_LABELS[res]);

  return (
    <article
      className={`p-4 rounded-xl border flex flex-col justify-between min-h-[235px] transition-all duration-200 ${
        status === 'completed'
          ? 'bg-[#0b1312]/80 border-emerald-500/30 shadow-md'
          : status === 'locked'
            ? 'bg-[#0b0913]/85 border-slate-800/80 shadow-sm'
            : 'bg-[#100d1b]/95 border-violet-500/30 hover:border-violet-400/60 shadow-lg'
      }`}
    >
      <div>
        {/* Header */}
        <div className="flex items-start gap-3 mb-3 border-b border-slate-800/80 pb-2.5">
          <div className="h-9 w-9 rounded-lg bg-slate-900/90 border border-slate-800 flex items-center justify-center shrink-0">
            <ResearchIcon name={research.icon} size={22} />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-bone truncate">
              {research.name}
            </h3>
            <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold block mt-0.5">
              {RESEARCH_CATEGORIES[research.category].name}
            </span>
          </div>
        </div>

        {/* Description & Effect Chips */}
        <p className="text-xs text-slate-300 leading-relaxed mb-2.5">{research.description}</p>
        {effectBadges.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-3">
            {effectBadges.map((badge) => (
              <span
                key={badge}
                className="text-[10px] font-mono px-2 py-0.5 rounded bg-violet-950/50 border border-violet-500/30 text-violet-200 font-semibold"
              >
                {badge}
              </span>
            ))}
          </div>
        )}
      </div>

      <div>
        {status !== 'completed' && (
          <div className="flex flex-col gap-2 mb-3.5">
            {/* Per-resource Cost Badges */}
            <div className="flex flex-wrap gap-1.5 items-center">
              <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                Cost:
              </span>
              {costEntries.map(([res, amt]) => {
                const affordable = resources[res] >= amt;
                return (
                  <span
                    key={res}
                    className={`inline-flex items-center gap-1 text-[11px] font-mono tabular-nums font-bold px-2 py-0.5 rounded-md border ${
                      affordable
                        ? 'bg-emerald-950/45 border-emerald-500/35 text-emerald-300'
                        : 'bg-rose-950/45 border-rose-500/35 text-rose-300'
                    }`}
                  >
                    <ResourceIcon name={res} size={11} />
                    <span>
                      {affordable
                        ? `${amt} ${RESOURCE_SHORT_LABELS[res]}`
                        : `${Math.floor(resources[res])}/${amt} ${RESOURCE_SHORT_LABELS[res]}`}
                    </span>
                  </span>
                );
              })}
            </div>

            {/* Prerequisites & Requirements */}
            {status === 'locked' && (
              <div className="bg-[#08060e] border border-slate-800/80 p-2.5 rounded-lg flex flex-col gap-1.5 text-[11px] font-mono tabular-nums">
                {research.prerequisites.map((prereqId) => {
                  const met = completedResearches.includes(prereqId);
                  return (
                    <div
                      key={prereqId}
                      className={`flex items-center gap-1.5 ${
                        met ? 'text-emerald-300' : 'text-slate-300'
                      }`}
                    >
                      <span>{met ? '✓' : '○'}</span>
                      <span>Requires: {RESEARCHES[prereqId]?.name ?? prereqId}</span>
                    </div>
                  );
                })}

                {research.requiredCorpsesProcessed && (
                  <div className="space-y-1">
                    <div
                      className={`flex items-center justify-between ${
                        corpsesProcessed >= research.requiredCorpsesProcessed
                          ? 'text-emerald-300'
                          : 'text-amber-200'
                      }`}
                    >
                      <span className="flex items-center gap-1">
                        <CorpseIcon size={12} />
                        <span>Corpses Processed</span>
                      </span>
                      <span>
                        {Math.min(corpsesProcessed, research.requiredCorpsesProcessed)}/
                        {research.requiredCorpsesProcessed}
                      </span>
                    </div>
                    <div className="w-full h-1 bg-slate-900 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-amber-400 rounded-full"
                        style={{
                          width: `${Math.min(
                            100,
                            (corpsesProcessed / research.requiredCorpsesProcessed) * 100,
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                )}

                {research.requiredBuildingsBuilt && (
                  <div className="space-y-1">
                    <div
                      className={`flex items-center justify-between ${
                        buildingsBuilt >= research.requiredBuildingsBuilt
                          ? 'text-emerald-300'
                          : 'text-amber-200'
                      }`}
                    >
                      <span className="flex items-center gap-1">
                        <StructuresIcon size={12} />
                        <span>Buildings Built</span>
                      </span>
                      <span>
                        {Math.min(buildingsBuilt, research.requiredBuildingsBuilt)}/
                        {research.requiredBuildingsBuilt}
                      </span>
                    </div>
                    <div className="w-full h-1 bg-slate-900 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-amber-400 rounded-full"
                        style={{
                          width: `${Math.min(
                            100,
                            (buildingsBuilt / research.requiredBuildingsBuilt) * 100,
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Footer Duration & Action */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/70">
          <span className="text-[11px] font-mono tabular-nums text-slate-400 flex items-center gap-1.5">
            <ClockIcon size={13} className="text-slate-400" />
            <span>{research.duration}s</span>
          </span>

          {status === 'available' && (
            <button
              type="button"
              onClick={() => onStart?.(research.id)}
              disabled={!canAfford || isResearching}
              className={`px-3.5 py-2 rounded-lg font-display text-[10px] font-bold uppercase tracking-wider transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
                canAfford && !isResearching
                  ? 'bg-violet-600/25 hover:bg-violet-600/40 border border-violet-400/45 hover:border-violet-300 text-bone cursor-pointer active:scale-95'
                  : 'bg-slate-900 border border-slate-800 text-slate-400 cursor-not-allowed'
              }`}
            >
              {isResearching
                ? 'Lab Busy'
                : canAfford
                  ? 'Start Research'
                  : `Missing ${missingResources.join(', ')}`}
            </button>
          )}

          {status === 'completed' && (
            <div className="px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-display text-[10px] font-bold uppercase tracking-wider flex items-center gap-1">
              <CheckIcon size={12} className="text-emerald-400" />
              <span>Perfected</span>
            </div>
          )}

          {status === 'locked' && (
            <div className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 font-display text-[10px] font-bold uppercase tracking-wider flex items-center gap-1">
              <LockIcon size={12} className="text-amber-400" />
              <span>Locked</span>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
