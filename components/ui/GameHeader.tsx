'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { v4 as uuidv4 } from 'uuid';
import { useGameStore } from '@/stores/useGameStore';
import { useResearchStore } from '@/stores/useResearchStore';
import { useUIStore } from '@/stores/useUIStore';
import { RESEARCHES } from '@/lib/game/researches';
import { Resources, GamePhase } from '@/types/game';
import { ResourceCard } from '@/components/ui/ResourceCard';
import { Tooltip } from '@/components/ui/Tooltip';
import {
  CorpseIcon,
  CloudIcon,
  ClipboardIcon,
  LabIcon,
  StructuresIcon,
} from '@/components/ui/Icons';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const CORE_RESOURCES: (keyof Resources)[] = [
  'corpse',
  'bone',
  'flesh',
  'soul_residue',
];

const PHASE_META: Record<
  GamePhase,
  { label: string; nextAt: number | null; badgeClass: string }
> = {
  early: {
    label: 'Early Age',
    nextAt: 100,
    badgeClass: 'bg-slate-800/80 border-slate-700 text-slate-200',
  },
  mid: {
    label: 'Mid Age',
    nextAt: 1000,
    badgeClass: 'bg-violet-950/70 border-violet-500/40 text-violet-200',
  },
  late: {
    label: 'Late Age',
    nextAt: 10000,
    badgeClass: 'bg-amber-950/70 border-amber-500/40 text-amber-200',
  },
  endgame: {
    label: 'Endgame',
    nextAt: null,
    badgeClass: 'bg-rose-950/70 border-rose-500/40 text-rose-200',
  },
};

interface GameHeaderProps {
  subtitle?: string;
}

export function GameHeader({ subtitle = 'The Dead Economy' }: GameHeaderProps) {
  const pathname = usePathname();
  const resources = useGameStore((s) => s.resources);
  const resourceRates = useGameStore((s) => s.resourceRates);
  const stats = useGameStore((s) => s.stats);
  const gamePhase = useGameStore((s) => s.gamePhase);
  const saveId = useGameStore((s) => s.save_id);
  const lastSaved = useGameStore((s) => s.lastSaved);
  const completedResearches = useResearchStore((s) => s.completedResearches);
  const currentResearch = useResearchStore((s) => s.currentResearch);

  const addNotification = useUIStore((s) => s.addNotification);

  const [cloudOpen, setCloudOpen] = useState(false);
  const [loadInputId, setLoadInputId] = useState('');
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [showAllResources, setShowAllResources] = useState(false);
  const [dangerResources, setDangerResources] = useState<Set<keyof Resources>>(new Set());

  const cloudMenuRef = useRef<HTMLDivElement>(null);
  const prevResourcesRef = useRef<Resources>(resources);
  const prevCompletedCountRef = useRef<number | null>(null);

  // Detect positive -> zero crossings to highlight depleted resources
  useEffect(() => {
    const prev = prevResourcesRef.current;
    const newDanger = new Set<keyof Resources>();

    (Object.keys(resources) as (keyof Resources)[]).forEach((key) => {
      const cur = resources[key];
      if (prev[key] > 0 && cur <= 0) {
        newDanger.add(key);
        addNotification(`Warning: ${key.replace(/_/g, ' ')} depleted!`, 'warning');
      }
    });

    prevResourcesRef.current = resources;

    if (newDanger.size === 0) return;

    const showTimer = setTimeout(() => setDangerResources(newDanger), 0);
    const clearTimer = setTimeout(() => setDangerResources(new Set()), 1500);
    return () => {
      clearTimeout(showTimer);
      clearTimeout(clearTimer);
    };
  }, [resources, addNotification]);

  // Notify when an ongoing research completes on any route
  useEffect(() => {
    if (prevCompletedCountRef.current === null) {
      prevCompletedCountRef.current = completedResearches.length;
      return;
    }
    if (completedResearches.length > prevCompletedCountRef.current) {
      const latestId = completedResearches[completedResearches.length - 1];
      const latest = RESEARCHES[latestId];
      if (latest) {
        addNotification(`Research perfected: ${latest.name}!`, 'info');
      }
    }
    prevCompletedCountRef.current = completedResearches.length;
  }, [completedResearches, addNotification]);

  // Close Cloud Save dropdown on Escape or outside click
  useEffect(() => {
    if (!cloudOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setCloudOpen(false);
      }
    };
    const handleClickOutside = (event: MouseEvent) => {
      if (cloudMenuRef.current && !cloudMenuRef.current.contains(event.target as Node)) {
        setCloudOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('mousedown', handleClickOutside);
    };
  }, [cloudOpen]);

  // TODO(security): Migrate anonymous Save ID sharing to authenticated Supabase Auth HttpOnly cookie sessions with Row-Level Security.
  const handleCloudSave = useCallback(
    async (showNotification = true) => {
      let activeSaveId = useGameStore.getState().save_id;
      if (!activeSaveId) {
        activeSaveId = uuidv4();
        useGameStore.getState().setSaveId(activeSaveId, '');
      }

      setSyncStatus('syncing');
      try {
        const gameState = useGameStore.getState().getSaveData();
        const { supabase } = await import('@/lib/supabase');

        const { data: existing, error: checkError } = await supabase
          .from('saves')
          .select('id')
          .eq('id', activeSaveId)
          .maybeSingle();

        if (checkError) throw checkError;

        let dbError;
        if (existing) {
          const { error } = await supabase
            .from('saves')
            .update({
              state: gameState,
              updated_at: new Date().toISOString(),
            })
            .eq('id', activeSaveId);
          dbError = error;
        } else {
          const { error } = await supabase
            .from('saves')
            .insert({
              id: activeSaveId,
              state: gameState,
              updated_at: new Date().toISOString(),
            });
          dbError = error;
        }

        if (dbError) throw dbError;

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
    [addNotification],
  );

  // Hook auto-sync with the game loop's 60-tick save frequency
  useEffect(() => {
    if (saveId && lastSaved > 0) {
      const timer = setTimeout(() => {
        void handleCloudSave(false);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [lastSaved, saveId, handleCloudSave]);

  const handleCloudLoad = async (targetId: string) => {
    const trimmed = targetId.trim();
    if (!UUID_REGEX.test(trimmed)) {
      addNotification('Enter a valid UUID Save ID.', 'warning');
      setSyncError('Invalid Save ID format (expected UUID).');
      return;
    }

    setSyncStatus('syncing');
    try {
      const { supabase } = await import('@/lib/supabase');
      const { data, error } = await supabase
        .from('saves')
        .select('state')
        .eq('id', trimmed)
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        addNotification('Save ID not found.', 'warning');
        setSyncStatus('error');
        return;
      }

      useGameStore.getState().loadGame(data.state);
      setSyncStatus('synced');
      setSyncError(null);
      addNotification('Colony restored from cloud!', 'info');
      setCloudOpen(false);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Download failed';
      setSyncStatus('error');
      setSyncError(message);
      addNotification('Cloud load failed.', 'warning');
    }
  };

  const handleGenerateNewId = () => {
    const newId = uuidv4();
    useGameStore.getState().setSaveId(newId, '');
    addNotification('Generated new Save ID.', 'info');
  };

  const affordableResearchCount = useMemo(() => {
    return Object.values(RESEARCHES).filter((research) => {
      if (completedResearches.includes(research.id)) return false;
      const prereqsMet = research.prerequisites.every((prereqId) =>
        completedResearches.includes(prereqId),
      );
      if (!prereqsMet) return false;
      if (
        research.requiredCorpsesProcessed &&
        stats.total_corpses_processed < research.requiredCorpsesProcessed
      ) {
        return false;
      }
      if (
        research.requiredBuildingsBuilt &&
        stats.total_buildings_built < research.requiredBuildingsBuilt
      ) {
        return false;
      }
      return Object.entries(research.cost).every(
        ([res, amt]) => resources[res as keyof Resources] >= (amt || 0),
      );
    }).length;
  }, [
    stats.total_corpses_processed,
    stats.total_buildings_built,
    resources,
    completedResearches,
  ]);

  const resourceEntries = Object.entries(resources) as [keyof Resources, number][];
  const visibleResources = useMemo(() => {
    if (showAllResources) return resourceEntries;
    return resourceEntries.filter(([key, amount]) => {
      const rate = resourceRates[key] ?? 0;
      return CORE_RESOURCES.includes(key) || amount > 0 || rate !== 0;
    });
  }, [showAllResources, resourceEntries, resourceRates]);

  const hiddenDormantCount = resourceEntries.length - visibleResources.length;
  const phaseInfo = PHASE_META[gamePhase];
  const isColonyRoute = pathname === '/';
  const isResearchRoute = pathname?.startsWith('/research') ?? false;

  return (
    <div className="sticky top-0 z-40 bg-[#07060c]/90 border-b border-slate-800/80 backdrop-blur-xl shadow-[0_8px_30px_rgba(0,0,0,0.45)]">
      {/* Top Bar */}
      <header className="border-b border-slate-900/80">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-3">
          {/* Brand & Phase */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-violet-950/60 border border-violet-500/30 flex items-center justify-center shrink-0">
              <CorpseIcon size={22} className="text-violet-400 animate-skull-pulse" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-display text-base sm:text-lg font-bold tracking-[0.18em] text-bone leading-none">
                  NECROCONOMICS
                </h1>
                <Tooltip
                  position="bottom"
                  align="left"
                  content={
                    <div className="space-y-1">
                      <div className="font-semibold text-bone">Progression Phase: {phaseInfo.label}</div>
                      <p className="text-slate-300">
                        Corpses processed:{' '}
                        <span className="font-mono tabular-nums text-violet-300">
                          {stats.total_corpses_processed.toLocaleString()}
                        </span>
                        {phaseInfo.nextAt !== null
                          ? ` / ${phaseInfo.nextAt.toLocaleString()} for next age`
                          : ' (Max age reached)'}
                      </p>
                    </div>
                  }
                >
                  <span
                    tabIndex={0}
                    className={`px-2 py-0.5 rounded-full border text-[10px] font-mono tabular-nums font-semibold uppercase tracking-wider cursor-help focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${phaseInfo.badgeClass}`}
                  >
                    {phaseInfo.label}
                  </span>
                </Tooltip>
              </div>
              <p className="font-lore italic text-xs tracking-wide text-slate-400 mt-0.5 truncate">
                {subtitle}
              </p>
            </div>
          </div>

          {/* Navigation & Cloud Save */}
          <div className="flex items-center gap-2 sm:gap-3 ml-auto">
            <nav
              aria-label="Primary"
              className="flex items-center gap-1 bg-[#0d0b14] p-1 border border-slate-800/80 rounded-xl"
            >
              <Link
                href="/"
                aria-current={isColonyRoute ? 'page' : undefined}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all duration-200 flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
                  isColonyRoute
                    ? 'bg-violet-600/20 border border-violet-400/45 text-bone shadow-[0_0_16px_rgba(147,83,255,0.2)]'
                    : 'border border-transparent text-slate-400 hover:text-slate-100 hover:bg-slate-800/40'
                }`}
              >
                <StructuresIcon size={13} className={isColonyRoute ? 'text-violet-300' : 'text-slate-400'} />
                <span>Colony</span>
              </Link>

              <Link
                href="/research"
                aria-current={isResearchRoute ? 'page' : undefined}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all duration-200 flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
                  isResearchRoute
                    ? 'bg-violet-600/20 border border-violet-400/45 text-bone shadow-[0_0_16px_rgba(147,83,255,0.2)]'
                    : 'border border-transparent text-slate-400 hover:text-slate-100 hover:bg-slate-800/40'
                }`}
              >
                <LabIcon size={13} className={isResearchRoute ? 'text-violet-300' : 'text-slate-400'} />
                <span>Research</span>
                {currentResearch ? (
                  <span
                    className="ml-0.5 px-1.5 py-0.5 rounded-full bg-violet-500/25 border border-violet-400/40 text-violet-200 text-[10px] font-mono tabular-nums font-bold animate-pulse"
                    title="Experiment in progress"
                  >
                    {Math.floor(currentResearch.progress)}%
                  </span>
                ) : affordableResearchCount > 0 ? (
                  <span
                    className="ml-0.5 px-1.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/45 text-emerald-300 text-[10px] font-mono tabular-nums font-bold"
                    title={`${affordableResearchCount} research upgrade(s) ready to start`}
                  >
                    {affordableResearchCount}
                  </span>
                ) : null}
              </Link>
            </nav>

            {/* Cloud Save Dropdown */}
            <div className="relative" ref={cloudMenuRef}>
              <button
                type="button"
                aria-expanded={cloudOpen}
                aria-haspopup="dialog"
                onClick={() => setCloudOpen((prev) => !prev)}
                className="px-3 py-1.5 rounded-xl bg-[#0d0b14] border border-slate-800 hover:border-violet-400/40 text-slate-200 text-xs font-semibold flex items-center gap-2 cursor-pointer transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
              >
                <CloudIcon size={14} className="text-slate-300" />
                <span className="hidden sm:inline">Cloud Save</span>
                <span
                  className={`w-2 h-2 rounded-full ${
                    syncStatus === 'synced'
                      ? 'bg-emerald-400'
                      : syncStatus === 'syncing'
                        ? 'bg-sky-400 animate-pulse'
                        : syncStatus === 'error'
                          ? 'bg-rose-500'
                          : 'bg-slate-500'
                  }`}
                  aria-label={`Sync status: ${syncStatus}`}
                />
              </button>

              {cloudOpen && (
                <div
                  role="dialog"
                  aria-label="Database Backup"
                  className="absolute right-0 mt-2 w-80 bg-[#0d0b14]/98 border border-slate-700/80 p-4 rounded-xl shadow-2xl backdrop-blur-xl z-50 animate-fade-in-up"
                >
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-display text-xs font-bold text-bone tracking-wider uppercase">
                      Database Backup
                    </h3>
                    <button
                      type="button"
                      onClick={() => setCloudOpen(false)}
                      aria-label="Close backup panel"
                      className="text-slate-400 hover:text-slate-100 text-base px-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 cursor-pointer"
                    >
                      ×
                    </button>
                  </div>

                  <div className="mb-3.5">
                    <label
                      htmlFor="cloud-save-id"
                      className="text-[10px] uppercase tracking-wider text-slate-400 block font-semibold mb-1"
                    >
                      Your Save ID
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        id="cloud-save-id"
                        type="text"
                        readOnly
                        value={saveId || 'No ID generated'}
                        className="bg-slate-900/90 border border-slate-800 text-[11px] text-slate-200 px-2.5 py-1.5 rounded-lg flex-1 font-mono focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (saveId) {
                            navigator.clipboard.writeText(saveId);
                            addNotification('Save ID copied to clipboard.', 'info');
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-violet-400/40 text-slate-300 cursor-pointer flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
                        title="Copy Save ID"
                        aria-label="Copy Save ID"
                      >
                        <ClipboardIcon size={13} />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 mb-3.5">
                    <button
                      type="button"
                      onClick={() => void handleCloudSave(true)}
                      disabled={syncStatus === 'syncing'}
                      className="py-2 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white font-semibold text-xs uppercase tracking-wider cursor-pointer transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
                    >
                      {syncStatus === 'syncing' ? 'Syncing...' : 'Backup Colony State'}
                    </button>
                    <button
                      type="button"
                      onClick={handleGenerateNewId}
                      className="py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 text-slate-300 font-semibold text-[11px] uppercase tracking-wider cursor-pointer transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
                    >
                      New Save ID
                    </button>
                  </div>

                  <div className="h-[1px] bg-slate-800/80 mb-3.5" />

                  <div>
                    <label
                      htmlFor="cloud-load-id"
                      className="text-[10px] uppercase tracking-wider text-slate-400 block font-semibold mb-1"
                    >
                      Load Cloud Colony
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        id="cloud-load-id"
                        type="text"
                        placeholder="Paste UUID Save ID..."
                        value={loadInputId}
                        onChange={(e) => setLoadInputId(e.target.value)}
                        className="bg-slate-900/90 border border-slate-800 focus:border-violet-400/50 text-[11px] text-slate-200 px-2.5 py-1.5 rounded-lg flex-1 font-mono focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => void handleCloudLoad(loadInputId)}
                        className="px-3.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 hover:border-emerald-400/50 text-xs font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                      >
                        Load
                      </button>
                    </div>
                  </div>

                  {syncError && (
                    <div className="mt-2.5 text-[11px] text-rose-300 bg-rose-950/35 border border-rose-500/30 p-2 rounded-lg font-mono">
                      {syncError}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Resource Strip */}
      <section aria-label="Colony Resources" className="bg-[#090710]/85 px-3 sm:px-5 py-2.5">
        <div className="max-w-[1440px] mx-auto flex flex-col gap-2">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-4 xl:grid-cols-8 gap-2">
            {visibleResources.map(([resource, amount]) => {
              const rate = resourceRates[resource] || 0;
              return (
                <ResourceCard
                  key={resource}
                  resource={resource}
                  amount={Math.max(0, amount)}
                  rate={rate}
                  compact
                  isDanger={dangerResources.has(resource)}
                />
              );
            })}
          </div>

          {(hiddenDormantCount > 0 || showAllResources) && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowAllResources((prev) => !prev)}
                className="text-[11px] font-mono text-slate-400 hover:text-violet-300 px-2 py-0.5 rounded-md border border-slate-800/80 bg-[#0d0b14] hover:border-violet-500/35 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
              >
                {showAllResources
                  ? 'Hide Dormant Stockpiles'
                  : `Show All Stockpiles (+${hiddenDormantCount} dormant)`}
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
