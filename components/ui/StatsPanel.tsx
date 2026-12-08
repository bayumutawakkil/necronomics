'use client';

import React, { useMemo } from 'react';
import { Building, GameStats, Unit } from '@/types/game';
import { BUILDING_METADATA, RESOURCE_METADATA } from '@/lib/game/constants';
import {
  calculateResourceFlowBreakdown,
  calculateUnitEfficiencyBonus,
} from '@/lib/game/calculations';
import { formatDuration } from '@/lib/game/formatters';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ClockIcon,
  CorpseIcon,
  HourglassIcon,
  ResourceIcon,
  ZombieIcon,
} from '@/components/ui/Icons';
import { InfoHint } from '@/components/ui/Tooltip';

interface StatsPanelProps {
  stats: GameStats;
  tick: number;
  buildings?: Building[];
  units?: Unit[];
  completedResearches?: readonly string[];
}

export function StatsPanel({
  stats,
  tick,
  buildings = [],
  units = [],
  completedResearches = [],
}: StatsPanelProps) {
  const [activeTab, setActiveTab] = React.useState<'analytics' | 'ledger'>('analytics');
  const [expandedResource, setExpandedResource] = React.useState<string | null>(null);

  const totalUndead = units.length;
  const assignedUndead = units.filter((u) => Boolean(u.assignedTo)).length;
  const idleUndead = totalUndead - assignedUndead;

  const avgFreshness =
    totalUndead > 0
      ? units.reduce((sum, u) => sum + (u.freshness ?? 100), 0) / totalUndead
      : 0;

  const globalEfficiencyBonus = calculateUnitEfficiencyBonus(units);
  const avgEfficiency = totalUndead > 0 ? (globalEfficiencyBonus / totalUndead) * 100 : 0;

  const buildingCounts = useMemo(() => {
    const counts = {
      graveyard: 0,
      morgue: 0,
      bone_mill: 0,
      necro_factory: 0,
      ritual_chamber: 0,
      decay_pit: 0,
    };
    for (const b of buildings) {
      counts[b.type] += 1;
    }
    return counts;
  }, [buildings]);

  const ledger = useMemo(
    () => calculateResourceFlowBreakdown(buildings, units, completedResearches),
    [buildings, units, completedResearches],
  );

  return (
    <div className="flex flex-col gap-4 bg-[#0d0b14]/95 border border-slate-800/80 rounded-xl p-4 backdrop-blur-md shadow-2xl animate-fade-in-up">
      {/* Tab Navigation */}
      <div className="flex items-center justify-between border-b border-slate-800/80 pb-2 gap-2">
        <div className="flex gap-1" role="tablist" aria-label="Colony metrics views">
          <button
            id="metrics-tab-analytics"
            type="button"
            role="tab"
            aria-selected={activeTab === 'analytics'}
            aria-controls="metrics-panel-analytics"
            onClick={() => setActiveTab('analytics')}
            className={`min-h-[34px] px-3.5 py-1.5 rounded-lg font-display text-[11px] font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
              activeTab === 'analytics'
                ? 'bg-violet-600/20 border border-violet-400/40 text-bone'
                : 'border border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Colony Analytics
          </button>
          <button
            id="metrics-tab-ledger"
            type="button"
            role="tab"
            aria-selected={activeTab === 'ledger'}
            aria-controls="metrics-panel-ledger"
            onClick={() => setActiveTab('ledger')}
            className={`min-h-[34px] px-3.5 py-1.5 rounded-lg font-display text-[11px] font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
              activeTab === 'ledger'
                ? 'bg-violet-600/20 border border-violet-400/40 text-bone'
                : 'border border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Economic Ledger
          </button>
        </div>

        <span className="text-[11px] font-mono tabular-nums text-slate-400 hidden sm:inline">
          Total Created: {stats.totalUndeadCreated.toLocaleString()} undead ·{' '}
          {stats.totalBuildingsBuilt.toLocaleString()} structures
        </span>
      </div>

      {/* Tab 1: Colony Analytics */}
      {activeTab === 'analytics' && (
        <div
          id="metrics-panel-analytics"
          role="tabpanel"
          aria-labelledby="metrics-tab-analytics"
          className="grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          <div className="flex flex-col gap-2.5">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 font-display">
              Colony Progress
            </h3>
            <div className="grid grid-cols-1 gap-2 text-xs font-mono tabular-nums">
              <div className="flex items-center justify-between p-2.5 bg-[#090710]/85 border border-slate-800/80 rounded-lg">
                <span className="text-slate-300 flex items-center gap-1.5">
                  <ClockIcon size={14} /> Simulation Ticks
                </span>
                <span className="text-bone font-bold">{tick.toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between p-2.5 bg-[#090710]/85 border border-slate-800/80 rounded-lg">
                <span className="text-slate-300 flex items-center gap-1.5">
                  <HourglassIcon size={14} /> Uptime
                </span>
                <span className="text-bone font-bold">{formatDuration(stats.uptimeSeconds)}</span>
              </div>
              <div className="flex items-center justify-between p-2.5 bg-[#090710]/85 border border-slate-800/80 rounded-lg">
                <span className="text-slate-300 flex items-center gap-1.5">
                  <CorpseIcon size={14} /> Corpses Processed
                  <InfoHint
                    label="Corpses processed milestones"
                    content="Tracks corpses butchered and raised. Unlocks Zombies at 50 and advances phases at 100 / 1,000 / 10,000."
                  />
                </span>
                <span className="text-bone font-bold">
                  {stats.totalCorpsesProcessed.toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 font-display">
              Workforce Health
            </h3>
            <div className="grid grid-cols-1 gap-2 text-xs font-mono tabular-nums">
              <div className="flex items-center justify-between p-2.5 bg-[#090710]/85 border border-slate-800/80 rounded-lg">
                <span className="text-slate-300 flex items-center gap-1.5">
                  <ZombieIcon size={14} /> Population
                </span>
                <span className="text-bone font-bold">
                  {totalUndead}{' '}
                  <span className="text-[11px] font-normal text-slate-400">
                    ({assignedUndead} work / {idleUndead} idle)
                  </span>
                </span>
              </div>
              <div className="flex items-center justify-between p-2.5 bg-[#090710]/85 border border-slate-800/80 rounded-lg">
                <span className="text-slate-300 flex items-center gap-1.5">
                  Avg Freshness
                  <InfoHint
                    label="Average freshness explanation"
                    content="Decaying units collapse at 0% freshness and yield +2 Bone and +3 Flesh. Vampires are immortal."
                  />
                </span>
                <span
                  className={`font-bold ${
                    totalUndead > 0 && avgFreshness < 35
                      ? 'text-rose-400 animate-pulse'
                      : 'text-bone'
                  }`}
                >
                  {totalUndead > 0 ? `${avgFreshness.toFixed(1)}%` : '—'}
                </span>
              </div>
              <div className="flex items-center justify-between p-2.5 bg-[#090710]/85 border border-slate-800/80 rounded-lg">
                <span className="text-slate-300 flex items-center gap-1.5">
                  Avg Labor Bonus
                  <InfoHint
                    label="Labor efficiency explanation"
                    content="Each worker adds their efficiency to their assigned building's output, while increasing its input upkeep by 0.5× their efficiency."
                  />
                </span>
                <span className="text-emerald-400 font-bold">
                  +{avgEfficiency.toFixed(0)}% / unit
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 font-display">
              Infrastructure Count
            </h3>
            <div className="p-3 bg-[#090710]/85 border border-slate-800/80 rounded-lg text-xs font-mono tabular-nums grid grid-cols-2 gap-x-4 gap-y-2">
              {(Object.keys(buildingCounts) as (keyof typeof buildingCounts)[]).map((bType) => (
                <div key={bType} className="flex justify-between">
                  <span className="text-slate-300">{BUILDING_METADATA[bType].shortLabel}</span>
                  <span className="text-bone font-bold">{buildingCounts[bType]}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Economic Ledger */}
      {activeTab === 'ledger' && (
        <div
          id="metrics-panel-ledger"
          role="tabpanel"
          aria-labelledby="metrics-tab-ledger"
          className="flex flex-col gap-2.5"
        >
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Select a resource row to inspect individual producers and upkeep sinks.</span>
            <InfoHint
              align="right"
              label="Economic ledger notes"
              content="Ledger shows theoretical steady-state rates including research modifiers. Actual output pauses on any tick where a facility lacks input resources."
            />
          </div>

          <div className="flex flex-col gap-1.5 max-h-[320px] overflow-y-auto pr-1">
            {Object.values(ledger).map((item) => {
              const netRate = item.totalGained - item.totalSpent;
              const isExpanded = expandedResource === item.resource;
              const resMeta = RESOURCE_METADATA[item.resource];

              let rateColor = 'text-slate-400';
              if (netRate > 0) rateColor = 'text-emerald-400';
              else if (netRate < 0) rateColor = 'text-rose-400';

              return (
                <div
                  key={item.resource}
                  className="bg-[#090710]/85 border border-slate-800/80 rounded-lg overflow-hidden transition-colors"
                >
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => setExpandedResource(isExpanded ? null : item.resource)}
                    className="w-full flex items-center justify-between p-2.5 hover:bg-slate-900/50 cursor-pointer transition-colors text-xs font-mono tabular-nums text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-400"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ResourceIcon name={item.resource} size={16} />
                      <span className="font-display font-bold text-bone uppercase tracking-wider truncate">
                        {resMeta.label}
                      </span>
                      {resMeta.dormant && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400 uppercase">
                          Dormant
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 sm:gap-4 text-right shrink-0">
                      <div className="hidden sm:flex gap-3 text-[11px]">
                        <span className="text-slate-400">
                          In:{' '}
                          <span className="text-emerald-400 font-semibold">
                            +{item.totalGained.toFixed(2)}/s
                          </span>
                        </span>
                        <span className="text-slate-400">
                          Out:{' '}
                          <span className="text-amber-300 font-semibold">
                            -{item.totalSpent.toFixed(2)}/s
                          </span>
                        </span>
                      </div>
                      <span className={`font-bold w-20 text-right ${rateColor}`}>
                        {netRate > 0 ? '+' : ''}
                        {netRate.toFixed(2)}/s
                      </span>
                      <span className="text-slate-400">
                        {isExpanded ? <ArrowUpIcon size={12} /> : <ArrowDownIcon size={12} />}
                      </span>
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="px-4 py-3 bg-[#06040b] border-t border-slate-800/80 grid grid-cols-1 md:grid-cols-2 gap-4 text-[11px] font-mono tabular-nums animate-fade-in-up">
                      <div className="flex flex-col gap-1.5 md:border-r md:border-slate-800/70 md:pr-4">
                        <h4 className="font-display text-[10px] font-bold text-emerald-400 uppercase tracking-wider pb-1 border-b border-slate-800/60">
                          Production / Inflows
                        </h4>
                        {item.gains.length === 0 ? (
                          <span className="text-slate-400 italic">Zero active producers</span>
                        ) : (
                          item.gains.map((gain, idx) => (
                            <div key={idx} className="flex justify-between text-slate-300">
                              <span>• {gain.source}</span>
                              <span className="text-emerald-400 font-semibold">
                                +{gain.rate.toFixed(2)}/s
                              </span>
                            </div>
                          ))
                        )}
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <h4 className="font-display text-[10px] font-bold text-amber-300 uppercase tracking-wider pb-1 border-b border-slate-800/60">
                          Consumption / Outflows
                        </h4>
                        {item.losses.length === 0 ? (
                          <span className="text-slate-400 italic">Zero active consumers</span>
                        ) : (
                          item.losses.map((loss, idx) => (
                            <div key={idx} className="flex justify-between text-slate-300">
                              <span>• {loss.sink}</span>
                              <span className="text-amber-300 font-semibold">
                                -{loss.rate.toFixed(2)}/s
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
