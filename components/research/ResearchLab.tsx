'use client';

import { useCallback, useMemo, useState } from 'react';
import { GameHeader } from '@/components/header/GameHeader';
import { InfoHint } from '@/components/ui/Tooltip';
import { useGameStore, selectResources, selectStats } from '@/stores/useGameStore';
import {
  useResearchStore,
  selectCompletedResearches,
  selectCurrentResearch,
} from '@/stores/useResearchStore';
import { useUIStore } from '@/stores/useUIStore';
import { RESEARCHES, RESEARCH_CATEGORIES } from '@/lib/game/researches';
import { getResearchStatus, hasResources } from '@/lib/game/actions';
import { CheckIcon, LabIcon, LockIcon, ResearchIcon, StarIcon } from '@/components/ui/Icons';
import { OngoingResearchBanner } from './OngoingResearchBanner';
import { ResearchCard } from './ResearchCard';
import { RESEARCH_CATEGORY_LIST, type ResearchCategory, type ResearchId } from '@/types/research';

export function ResearchLab() {
  const resources = useGameStore(selectResources);
  const stats = useGameStore(selectStats);

  const completedResearches = useResearchStore(selectCompletedResearches);
  const currentResearch = useResearchStore(selectCurrentResearch);
  const startResearchWithCost = useResearchStore((s) => s.startResearchWithCost);
  const cancelResearch = useResearchStore((s) => s.cancelResearch);

  const addNotification = useUIStore((s) => s.addNotification);
  const [selectedCategory, setSelectedCategory] = useState<ResearchCategory | 'all'>('all');

  const handleStartResearch = useCallback(
    (researchId: ResearchId) => {
      const result = startResearchWithCost(researchId);
      addNotification(result.message, result.success ? 'info' : 'warning');
    },
    [startResearchWithCost, addNotification],
  );

  const handleAbortResearch = useCallback(() => {
    cancelResearch();
    addNotification('Research cancelled (spent resources are not refunded).', 'warning');
  }, [cancelResearch, addNotification]);

  const allResearches = useMemo(() => Object.values(RESEARCHES), []);

  const filteredResearches = useMemo(
    () =>
      allResearches.filter(
        (r) => selectedCategory === 'all' || r.category === selectedCategory,
      ),
    [allResearches, selectedCategory],
  );

  const researchesByStatus = useMemo(() => {
    const activeId = currentResearch?.researchId ?? null;
    return {
      available: filteredResearches.filter(
        (r) =>
          getResearchStatus(
            r.id,
            completedResearches,
            activeId,
            stats.totalCorpsesProcessed,
            stats.totalBuildingsBuilt,
          ) === 'available',
      ),
      locked: filteredResearches.filter(
        (r) =>
          getResearchStatus(
            r.id,
            completedResearches,
            activeId,
            stats.totalCorpsesProcessed,
            stats.totalBuildingsBuilt,
          ) === 'locked',
      ),
      completed: filteredResearches.filter(
        (r) =>
          getResearchStatus(
            r.id,
            completedResearches,
            activeId,
            stats.totalCorpsesProcessed,
            stats.totalBuildingsBuilt,
          ) === 'completed',
      ),
    };
  }, [
    filteredResearches,
    completedResearches,
    currentResearch,
    stats.totalCorpsesProcessed,
    stats.totalBuildingsBuilt,
  ]);

  const categoryKeys: (ResearchCategory | 'all')[] = ['all', ...RESEARCH_CATEGORY_LIST];

  return (
    <div className="min-h-screen text-slate-100 flex flex-col font-sans select-none relative">
      <div className="necro-bg-fog animate-fog-drift" aria-hidden="true" />
      <div className="necro-bg-vignette" aria-hidden="true" />

      <GameHeader subtitle="Research Lab" />

      <main
        id="main-content"
        className="flex-1 px-3 sm:px-5 py-6 max-w-[1440px] w-full mx-auto z-10 flex flex-col gap-6 pb-16"
      >
        {/* Lab Overview */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 crypt-panel rounded-2xl px-4 py-3.5">
          <div className="flex items-center gap-3">
            <LabIcon size={20} className="text-violet-400 shrink-0" />
            <div>
              <h2 className="font-display text-sm font-bold tracking-wider uppercase text-bone">
                Necromantic Archives
              </h2>
              <p className="text-xs text-slate-400">
                Completed upgrades apply dynamically to both existing and newly raised units &amp;
                facilities.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 font-mono tabular-nums text-xs shrink-0">
            <span className="px-2.5 py-1 rounded-lg bg-[#090710] border border-slate-800 text-emerald-300 font-bold">
              {completedResearches.length}/{allResearches.length} Perfected
            </span>
          </div>
        </div>

        {currentResearch && (
          <OngoingResearchBanner
            currentResearch={currentResearch}
            onAbort={handleAbortResearch}
          />
        )}

        {/* Category Tabs */}
        <div
          role="tablist"
          aria-label="Research categories"
          className="flex flex-wrap gap-1.5 items-center bg-[#0d0b14]/90 p-1.5 border border-slate-800/80 rounded-xl self-start"
        >
          {categoryKeys.map((catKey) => {
            const catItems = allResearches.filter(
              (r) => catKey === 'all' || r.category === catKey,
            );
            const affordableInCat = catItems.filter(
              (r) =>
                getResearchStatus(
                  r.id,
                  completedResearches,
                  currentResearch?.researchId ?? null,
                  stats.totalCorpsesProcessed,
                  stats.totalBuildingsBuilt,
                ) === 'available' && hasResources(resources, r.cost),
            ).length;

            const isSelected = selectedCategory === catKey;
            const catMeta = catKey === 'all' ? null : RESEARCH_CATEGORIES[catKey];

            return (
              <button
                key={catKey}
                id={`research-tab-${catKey}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls="research-tabpanel"
                onClick={() => setSelectedCategory(catKey)}
                className={`min-h-[36px] px-3.5 py-2 rounded-lg font-display text-[11px] font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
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
                    aria-label={`${affordableInCat} affordable`}
                  />
                )}
              </button>
            );
          })}
        </div>

        <div
          id="research-tabpanel"
          role="tabpanel"
          aria-labelledby={`research-tab-${selectedCategory}`}
          className="flex flex-col gap-6"
        >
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
                    canAfford={hasResources(resources, research.cost)}
                    isResearching={Boolean(currentResearch)}
                  />
                ))}
              </div>
            </section>
          )}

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
        </div>
      </main>
    </div>
  );
}
