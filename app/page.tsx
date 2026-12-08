'use client';

import { useEffect, useRef, useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { GameHeader } from '@/components/ui/GameHeader';
import { ActionButton } from '@/components/ui/ActionButton';
import { BuildingCard } from '@/components/ui/BuildingCard';
import { UnitCard } from '@/components/ui/UnitCard';
import { ResourceRatesPanel } from '@/components/ui/ResourceRatesPanel';
import { StatsPanel } from '@/components/ui/StatsPanel';
import { InfoHint } from '@/components/ui/Tooltip';
import { useGameStore } from '@/stores/useGameStore';
import { useResearchStore } from '@/stores/useResearchStore';
import { useUIStore } from '@/stores/useUIStore';
import { useGameLoop } from '@/lib/hooks/useGameLoop';
import { UNIT_STATS, BUILDING_STATS, GAME_CONFIG, UNIT_COST_SCALING } from '@/lib/game/constants';
import {
  calculateUnitCost,
  getMaxUnitsPerBuilding,
  getUnitEffectiveStats,
} from '@/lib/game/calculations';
import { Resources, Building, BuildingType, UnitType } from '@/types/game';
import {
  CorpseIcon,
  SkeletonIcon,
  ZombieIcon,
  GhoulIcon,
  GhostIcon,
  VampireIcon,
  MorgueIcon,
  BoneMillIcon,
  FactoryIcon,
  RitualChamberIcon,
  DecayPitIcon,
  GraveyardIcon,
  InfoIcon,
  StructuresIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  ResourceIcon,
} from '@/components/ui/Icons';

type MobileTab = 'actions' | 'infrastructure' | 'workforce';

function createUnitEntity(
  type: UnitType,
  completedResearches: string[],
) {
  const stats = getUnitEffectiveStats(type, completedResearches);
  return {
    id: uuidv4(),
    type,
    freshness: 100,
    efficiency: stats.efficiency,
    decay_rate: stats.decay_rate,
    insanity_risk: stats.insanity_risk,
    created_at: Date.now(),
    maintenance_cost: stats.maintenance_cost,
  };
}

function createBuildingEntity(type: BuildingType) {
  const bStats = BUILDING_STATS[type];
  return {
    id: uuidv4(),
    type,
    level: 1,
    efficiency: 1.0,
    production_rate: bStats.production_rate,
    maintenance_cost: bStats.maintenance_cost,
    is_active: true,
    created_at: Date.now(),
    assigned_units: [] as string[],
  };
}

interface FacilityBuildConfig {
  type: BuildingType;
  label: string;
  yieldLabel: string;
  inputLabel: string;
  workerLabel: string;
  icon: React.ReactNode;
}

const FACILITY_CONFIGS: FacilityBuildConfig[] = [
  {
    type: 'graveyard',
    label: 'Graveyard',
    yieldLabel: `+${BUILDING_STATS.graveyard.production_rate.corpse.toFixed(1)} corpse/s`,
    inputLabel: `-${BUILDING_STATS.graveyard.maintenance_cost.bone.toFixed(1)} bone/s`,
    workerLabel: 'Skeletons',
    icon: <GraveyardIcon size={20} className="text-yellow-200" />,
  },
  {
    type: 'morgue',
    label: 'Morgue',
    yieldLabel: `+${BUILDING_STATS.morgue.production_rate.bone.toFixed(1)} bone/s`,
    inputLabel: `-${BUILDING_STATS.morgue.maintenance_cost.bone.toFixed(1)} bone/s`,
    workerLabel: 'Skeletons',
    icon: <MorgueIcon size={20} className="text-amber-200" />,
  },
  {
    type: 'bone_mill',
    label: 'Bone Mill',
    yieldLabel: `+${BUILDING_STATS.bone_mill.production_rate.flesh.toFixed(1)} flesh/s`,
    inputLabel: `-${BUILDING_STATS.bone_mill.maintenance_cost.bone.toFixed(1)} bone/s`,
    workerLabel: 'Zombies',
    icon: <BoneMillIcon size={20} className="text-orange-400" />,
  },
  {
    type: 'necro_factory',
    label: 'Necro Factory',
    yieldLabel: `+${BUILDING_STATS.necro_factory.production_rate.soul_residue.toFixed(1)} soul/s`,
    inputLabel: `-${BUILDING_STATS.necro_factory.maintenance_cost.bone.toFixed(1)} bone/s`,
    workerLabel: 'Ghosts',
    icon: <FactoryIcon size={20} className="text-violet-400" />,
  },
  {
    type: 'ritual_chamber',
    label: 'Ritual Chamber',
    yieldLabel: `+${BUILDING_STATS.ritual_chamber.production_rate.ritual_energy.toFixed(1)} ritual/s`,
    inputLabel: `-${BUILDING_STATS.ritual_chamber.maintenance_cost.bone.toFixed(1)} bone/s`,
    workerLabel: 'Vampires',
    icon: <RitualChamberIcon size={20} className="text-rose-400" />,
  },
  {
    type: 'decay_pit',
    label: 'Decay Pit',
    yieldLabel: `+${BUILDING_STATS.decay_pit.production_rate.biomatter_fuel.toFixed(2)} fuel/s`,
    inputLabel: `-${BUILDING_STATS.decay_pit.maintenance_cost.bone.toFixed(1)} bone/s`,
    workerLabel: 'Ghouls',
    icon: <DecayPitIcon size={20} className="text-emerald-400" />,
  },
];

export default function GamePage() {
  const { tick } = useGameLoop();
  const stats = useGameStore((s) => s.stats);
  const units = useGameStore((s) => s.units);
  const buildings = useGameStore((s) => s.buildings);
  const resources = useGameStore((s) => s.resources);
  const resourceRates = useGameStore((s) => s.resourceRates);
  const unitCurrentCounts = useGameStore((s) => s.unitCurrentCounts);
  const completedResearches = useResearchStore((s) => s.completedResearches);
  const addResource = useGameStore((s) => s.addResource);
  const removeResource = useGameStore((s) => s.removeResource);
  const addUnit = useGameStore((s) => s.addUnit);
  const addBuilding = useGameStore((s) => s.addBuilding);
  const upgradeBuilding = useGameStore((s) => s.upgradeBuilding);
  const assignUnitToBuilding = useGameStore((s) => s.assignUnitToBuilding);
  const unassignUnit = useGameStore((s) => s.unassignUnit);
  const addNotification = useUIStore((s) => s.addNotification);

  const [lastAction, setLastAction] = useState<string | null>(null);
  const [statsOpen, setStatsOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<MobileTab>('actions');
  const pulseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
    };
  }, []);

  const pulse = (msg: string) => {
    setLastAction(msg);
    if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
    pulseTimerRef.current = setTimeout(() => setLastAction(null), 1800);
  };

  /* ── progression flags ── */
  const canRaiseZombie = stats.total_corpses_processed >= GAME_CONFIG.UNLOCK_ZOMBIE;
  const canRaiseGhost = stats.total_buildings_built >= GAME_CONFIG.UNLOCK_GHOST;
  const canRaiseVampire = stats.total_buildings_built >= GAME_CONFIG.UNLOCK_VAMPIRE;

  /* ── action handlers ── */
  const handleHarvestCorpse = () => {
    addResource('corpse', 1);
    addNotification('Harvested 1 corpse!', 'info');
    pulse('CORPSE HARVESTED');
  };

  const handleButcherCorpse = () => {
    if (resources.corpse < 5) {
      addNotification('Need 5 corpses!', 'warning');
      return;
    }
    removeResource('corpse', 5);
    addResource('bone', 8);
    addResource('flesh', 4);
    useGameStore.setState((s) => ({
      stats: { ...s.stats, total_corpses_processed: s.stats.total_corpses_processed + 5 },
      totalCorpsesProcessed: s.totalCorpsesProcessed + 5,
    }));
    addNotification('Butchered: 5 corpses -> 8 bone + 4 flesh', 'info');
    pulse('BUTCHERED');
  };

  const raiseUnit = (
    type: UnitType,
    corpsesProcessedDelta: number,
    verb: string,
    targetFacilityLabel: string,
    unlockCheck?: { unlocked: boolean; message: string },
  ) => {
    if (unlockCheck && !unlockCheck.unlocked) {
      addNotification(unlockCheck.message, 'warning');
      return;
    }

    const cost = calculateUnitCost(
      UNIT_STATS[type].base_cost,
      unitCurrentCounts[type],
      UNIT_COST_SCALING,
      completedResearches,
      type,
    );
    const canAfford = Object.entries(cost).every(
      ([res, amt]) => resources[res as keyof Resources] >= (amt || 0),
    );

    if (!canAfford) {
      const costStr = Object.entries(cost)
        .map(([res, amt]) => `${amt} ${res}`)
        .join(' + ');
      addNotification(`Need: ${costStr}`, 'warning');
      return;
    }

    Object.entries(cost).forEach(([res, amt]) => {
      if (amt) removeResource(res as keyof Resources, amt);
    });

    if (corpsesProcessedDelta > 0) {
      useGameStore.setState((s) => ({
        stats: {
          ...s.stats,
          total_corpses_processed: s.stats.total_corpses_processed + corpsesProcessedDelta,
        },
        totalCorpsesProcessed: s.totalCorpsesProcessed + corpsesProcessedDelta,
      }));
    }

    addUnit(createUnitEntity(type, completedResearches));
    const unitLabel = type.charAt(0).toUpperCase() + type.slice(1);
    addNotification(`${unitLabel} ${verb}! Assign to ${targetFacilityLabel}.`, 'info');
    pulse(`${type.toUpperCase()} ${verb.toUpperCase()}`);
  };

  const handleRaiseSkeleton = () =>
    raiseUnit('skeleton', 1, 'raised', 'Morgue or Graveyard');

  const handleRaiseZombie = () =>
    raiseUnit('zombie', 2, 'raised', 'Bone Mill', {
      unlocked: canRaiseZombie,
      message: `Unlock at ${GAME_CONFIG.UNLOCK_ZOMBIE} corpses (${stats.total_corpses_processed}/${GAME_CONFIG.UNLOCK_ZOMBIE})`,
    });

  const handleRaiseGhoul = () =>
    raiseUnit('ghoul', 3, 'raised', 'Decay Pit');

  const handleRaiseGhost = () =>
    raiseUnit('ghost', 0, 'summoned', 'Necro Factory', {
      unlocked: canRaiseGhost,
      message: `Unlock at ${GAME_CONFIG.UNLOCK_GHOST} buildings (${stats.total_buildings_built}/${GAME_CONFIG.UNLOCK_GHOST})`,
    });

  const handleRaiseVampire = () =>
    raiseUnit('vampire', 0, 'turned', 'Ritual Chamber', {
      unlocked: canRaiseVampire,
      message: `Unlock at ${GAME_CONFIG.UNLOCK_VAMPIRE} buildings (${stats.total_buildings_built}/${GAME_CONFIG.UNLOCK_VAMPIRE})`,
    });

  /* ── construction handlers ── */
  const handleBuildFacility = (type: BuildingType) => {
    const bStats = BUILDING_STATS[type];
    const cost = bStats.cost;
    if (resources.bone < cost) {
      addNotification(`Need: ${cost} bone`, 'warning');
      return;
    }
    removeResource('bone', cost);
    addBuilding(createBuildingEntity(type));

    const meta = FACILITY_CONFIGS.find((f) => f.type === type);
    addNotification(`${meta?.label ?? type} built! Assign ${meta?.workerLabel.toLowerCase()}.`, 'info');
    pulse(`${(meta?.label ?? type).toUpperCase()} BUILT`);
  };

  /* ── assignment ── */
  const handleAssignToBuildingType = (buildingType: string) => {
    const bStats = BUILDING_STATS[buildingType as keyof typeof BUILDING_STATS];
    const preferredUnitType = bStats?.preferred_unit;
    if (!preferredUnitType) return;

    const idleUnit = units.find((u) => u.type === preferredUnitType && !u.assigned_to);
    if (!idleUnit) {
      addNotification(`No idle ${preferredUnitType}s available!`, 'warning');
      return;
    }

    const availableBuilding = buildings.find(
      (b) =>
        b.type === buildingType &&
        (b.assigned_units ?? []).length < getMaxUnitsPerBuilding(completedResearches),
    );

    if (!availableBuilding) {
      addNotification(`No available slots in ${buildingType.replace(/_/g, ' ')}!`, 'warning');
      return;
    }

    assignUnitToBuilding(idleUnit.id, availableBuilding.id);
    const label = preferredUnitType.charAt(0).toUpperCase() + preferredUnitType.slice(1);
    addNotification(`${label} assigned to ${buildingType.replace(/_/g, ' ')}`, 'info');
  };

  const handleUnassignFromBuildingType = (buildingType: string) => {
    const assignedUnit = units.find((u) => {
      if (!u.assigned_to) return false;
      const b = buildings.find((bld) => bld.id === u.assigned_to);
      return b?.type === buildingType;
    });

    if (!assignedUnit) return;
    unassignUnit(assignedUnit.id);
    addNotification('Unit unassigned.', 'info');
  };

  const handleUpgradeBuilding = (buildingId: string) => {
    const result = upgradeBuilding(buildingId);
    addNotification(result.message, result.success ? 'info' : 'warning');
    if (result.success) {
      pulse('BUILDING UPGRADED');
    }
  };

  /* ── dynamic unit costs ── */
  const skeletonCost = calculateUnitCost(
    UNIT_STATS.skeleton.base_cost,
    unitCurrentCounts.skeleton,
    UNIT_COST_SCALING,
    completedResearches,
    'skeleton',
  );
  const zombieCost = calculateUnitCost(
    UNIT_STATS.zombie.base_cost,
    unitCurrentCounts.zombie,
    UNIT_COST_SCALING,
    completedResearches,
    'zombie',
  );
  const ghoulCost = calculateUnitCost(
    UNIT_STATS.ghoul.base_cost,
    unitCurrentCounts.ghoul,
    UNIT_COST_SCALING,
    completedResearches,
    'ghoul',
  );
  const ghostCost = calculateUnitCost(
    UNIT_STATS.ghost.base_cost,
    unitCurrentCounts.ghost,
    UNIT_COST_SCALING,
    completedResearches,
    'ghost',
  );
  const vampireCost = calculateUnitCost(
    UNIT_STATS.vampire.base_cost,
    unitCurrentCounts.vampire,
    UNIT_COST_SCALING,
    completedResearches,
    'vampire',
  );

  const canAffordCost = (cost: Partial<Resources>) =>
    Object.entries(cost).every(([res, amt]) => resources[res as keyof Resources] >= (amt || 0));

  const canAffordSkeleton = canAffordCost(skeletonCost);
  const canAffordZombie = canAffordCost(zombieCost);
  const canAffordGhoul = canAffordCost(ghoulCost);
  const canAffordGhost = canAffordCost(ghostCost);
  const canAffordVampire = canAffordCost(vampireCost);

  const UNIT_TYPES: UnitType[] = ['skeleton', 'zombie', 'ghoul', 'ghost', 'vampire'];

  const idleCountsByType = UNIT_TYPES.reduce((acc, type) => {
    acc[type] = units.filter((u) => u.type === type && !u.assigned_to).length;
    return acc;
  }, {} as Record<UnitType, number>);

  const assignedTotal = units.filter((u) => Boolean(u.assigned_to)).length;
  const idleTotal = units.length - assignedTotal;
  const butcherBatches = Math.floor(resources.corpse / 5);

  const groupedBuildings = Object.values(
    buildings.reduce((acc, b) => {
      const groupKey = `${b.type}:${b.level}`;
      if (!acc[groupKey]) {
        acc[groupKey] = { building: b, count: 0, assignedCount: 0 };
      }
      acc[groupKey].count += 1;
      acc[groupKey].assignedCount += units.filter((u) => u.assigned_to === b.id).length;
      return acc;
    }, {} as Record<string, { building: Building; count: number; assignedCount: number }>),
  );

  const buildingCountsByType = buildings.reduce((acc, b) => {
    acc[b.type] = (acc[b.type] || 0) + 1;
    return acc;
  }, {} as Partial<Record<BuildingType, number>>);

  const showStarterGuide = buildings.length === 0 && stats.total_corpses_processed < 15;

  return (
    <div className="min-h-screen text-slate-100 flex flex-col font-sans select-none relative">
      {/* Atmosphere Gfx */}
      <div className="necro-bg-fog animate-fog-drift" aria-hidden="true" />
      <div className="necro-bg-vignette" aria-hidden="true" />

      <GameHeader subtitle="The Dead Economy" />

      {/* Mobile Section Switcher */}
      <div className="lg:hidden sticky top-[118px] z-30 bg-[#07060c]/95 border-b border-slate-800/80 px-3 py-2 backdrop-blur-md">
        <div className="grid grid-cols-3 gap-1.5 bg-[#0d0b14] p-1 rounded-xl border border-slate-800/80">
          <button
            type="button"
            onClick={() => setMobileTab('actions')}
            className={`py-1.5 px-2 rounded-lg text-[11px] font-display font-bold uppercase tracking-wider transition-colors cursor-pointer ${
              mobileTab === 'actions'
                ? 'bg-violet-600/25 border border-violet-400/45 text-bone'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Rituals
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('infrastructure')}
            className={`py-1.5 px-2 rounded-lg text-[11px] font-display font-bold uppercase tracking-wider transition-colors cursor-pointer ${
              mobileTab === 'infrastructure'
                ? 'bg-violet-600/25 border border-violet-400/45 text-bone'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Facilities ({buildings.length})
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('workforce')}
            className={`py-1.5 px-2 rounded-lg text-[11px] font-display font-bold uppercase tracking-wider transition-colors cursor-pointer ${
              mobileTab === 'workforce'
                ? 'bg-violet-600/25 border border-violet-400/45 text-bone'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Army ({units.length})
          </button>
        </div>
      </div>

      {/* Main Dashboard */}
      <main className="flex-1 px-3 sm:px-5 py-5 max-w-[1440px] w-full mx-auto z-10 pb-20">
        {showStarterGuide && (
          <div className="mb-5 rounded-xl border border-violet-500/30 bg-violet-950/20 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2.5">
              <CorpseIcon size={18} className="text-violet-300 shrink-0" />
              <p className="text-slate-200">
                <span className="font-display font-bold text-bone uppercase tracking-wider mr-1.5">
                  Colony Quickstart:
                </span>
                1. Butcher <span className="font-mono text-amber-200">5 corpses</span> for bones &amp; flesh → 2. Build a{' '}
                <span className="text-yellow-200 font-semibold">Graveyard</span> or{' '}
                <span className="text-amber-200 font-semibold">Morgue</span> → 3. Raise &amp; assign{' '}
                <span className="text-violet-200 font-semibold">Skeletons</span>.
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* COLUMN 1: RITUALS & CONSTRUCTION (Primary Actions) */}
          <section
            className={`lg:col-span-4 crypt-panel rounded-2xl p-4 flex-col gap-5 ${
              mobileTab === 'actions' ? 'flex' : 'hidden lg:flex'
            }`}
          >
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-3 gap-2">
              <h2 className="font-display text-xs font-bold tracking-[0.14em] text-bone uppercase flex items-center gap-2">
                <StructuresIcon size={16} className="text-violet-400" />
                <span>Rituals &amp; Construction</span>
              </h2>
              {lastAction && (
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-violet-500/20 border border-violet-400/40 text-violet-200 animate-fade-in-up">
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
                onClick={handleHarvestCorpse}
                badgeText="FREE · +1 Corpse"
                variant="danger"
              />

              <ActionButton
                icon={<GraveyardIcon size={20} className="text-amber-200" />}
                label="Butcher Corpses"
                subtitle="Process raw corpses into building materials"
                countBadge={butcherBatches > 0 ? `${butcherBatches} ready` : undefined}
                disabled={resources.corpse < 5}
                onClick={handleButcherCorpse}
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

              <ActionButton
                icon={<SkeletonIcon size={20} className="text-amber-100" />}
                label="Raise Skeleton"
                subtitle="Morgue / Graveyard · Slow decay (0.02/s)"
                countBadge={`${unitCurrentCounts.skeleton} alive`}
                disabled={!canAffordSkeleton}
                onClick={handleRaiseSkeleton}
                costs={skeletonCost}
                resources={resources}
                variant="primary"
              />

              <ActionButton
                icon={<ZombieIcon size={20} className="text-emerald-400" />}
                label="Raise Zombie"
                subtitle="Bone Mill · Fast decay (0.05/s)"
                countBadge={`${unitCurrentCounts.zombie} alive`}
                disabled={!canRaiseZombie || !canAffordZombie}
                onClick={handleRaiseZombie}
                costs={zombieCost}
                resources={resources}
                locked={!canRaiseZombie}
                lockProgress={{
                  current: stats.total_corpses_processed,
                  target: GAME_CONFIG.UNLOCK_ZOMBIE,
                  unit: 'corpses',
                }}
                variant="success"
              />

              <ActionButton
                icon={<GhoulIcon size={20} className="text-orange-400" />}
                label="Raise Ghoul"
                subtitle="Decay Pit · Medium decay (0.03/s)"
                countBadge={`${unitCurrentCounts.ghoul} alive`}
                disabled={!canAffordGhoul}
                onClick={handleRaiseGhoul}
                costs={ghoulCost}
                resources={resources}
                variant="secondary"
              />

              <ActionButton
                icon={<GhostIcon size={20} className="text-violet-300" />}
                label="Summon Ghost"
                subtitle="Necro Factory · Very low decay (0.01/s)"
                countBadge={`${unitCurrentCounts.ghost} alive`}
                disabled={!canRaiseGhost || !canAffordGhost}
                onClick={handleRaiseGhost}
                costs={ghostCost}
                resources={resources}
                locked={!canRaiseGhost}
                lockProgress={{
                  current: stats.total_buildings_built,
                  target: GAME_CONFIG.UNLOCK_GHOST,
                  unit: 'buildings',
                }}
                variant="ritual"
              />

              <ActionButton
                icon={<VampireIcon size={20} className="text-rose-400" />}
                label="Turn Vampire"
                subtitle="Ritual Chamber · Immortal (0 decay)"
                countBadge={`${unitCurrentCounts.vampire} alive`}
                disabled={!canRaiseVampire || !canAffordVampire}
                onClick={handleRaiseVampire}
                costs={vampireCost}
                resources={resources}
                locked={!canRaiseVampire}
                lockProgress={{
                  current: stats.total_buildings_built,
                  target: GAME_CONFIG.UNLOCK_VAMPIRE,
                  unit: 'buildings',
                }}
                variant="danger"
              />
            </div>

            {/* Construct Industrial Facilities */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-[11px] font-bold text-slate-400 tracking-wider uppercase">
                  Construct Facilities
                </h3>
                <InfoHint
                  align="right"
                  label="Facility production rules"
                  content="Facilities produce every second when all input upkeep is available. Assign matching workers to boost output."
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {FACILITY_CONFIGS.map((facility) => {
                  const cost = BUILDING_STATS[facility.type].cost;
                  const affordable = resources.bone >= cost;
                  const owned = buildingCountsByType[facility.type] || 0;
                  const missing = Math.max(0, Math.ceil(cost - resources.bone));

                  return (
                    <button
                      key={facility.type}
                      type="button"
                      onClick={() => handleBuildFacility(facility.type)}
                      disabled={!affordable}
                      title={
                        affordable
                          ? `Build ${facility.label} for ${cost} bone`
                          : `Need ${missing} more bone`
                      }
                      className={`p-3 rounded-xl border text-left transition-all duration-200 flex flex-col justify-between gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
                        affordable
                          ? 'bg-[#100d1b]/95 border-slate-700/80 hover:border-emerald-400/50 hover:bg-[#151124] cursor-pointer active:scale-[0.98]'
                          : 'bg-[#0a0811]/85 border-slate-800/80 text-slate-300 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="shrink-0">{facility.icon}</span>
                          <span className="font-display font-bold tracking-wide uppercase text-bone text-[11px] truncate">
                            {facility.label}
                          </span>
                        </div>
                        {owned > 0 && (
                          <span className="text-[10px] font-mono tabular-nums px-1.5 py-0.2 rounded bg-slate-900 border border-slate-700 text-slate-300 shrink-0">
                            ×{owned}
                          </span>
                        )}
                      </div>

                      <div className="text-[11px] font-mono tabular-nums space-y-0.5">
                        <div className="text-emerald-400 font-semibold">{facility.yieldLabel}</div>
                        <div className="text-amber-300/90 text-[10px]">
                          Input: {facility.inputLabel} · {facility.workerLabel}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1.5 border-t border-slate-800/70">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-mono tabular-nums font-bold ${
                            affordable
                              ? 'bg-emerald-950/45 border-emerald-500/35 text-emerald-300'
                              : 'bg-rose-950/45 border-rose-500/35 text-rose-300'
                          }`}
                        >
                          <ResourceIcon name="bone" size={11} />
                          <span>{cost} bone</span>
                        </span>
                        {!affordable && (
                          <span className="text-[10px] font-mono tabular-nums text-rose-300/85">
                            -{missing}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* COLUMN 2: INFRASTRUCTURE & PRODUCTION */}
          <section
            className={`lg:col-span-4 crypt-panel rounded-2xl p-4 flex-col gap-4 ${
              mobileTab === 'infrastructure' ? 'flex' : 'hidden lg:flex'
            }`}
          >
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
              <h2 className="font-display text-xs font-bold tracking-[0.14em] text-bone uppercase flex items-center gap-2">
                <FactoryIcon size={16} className="text-violet-400" />
                <span>Infrastructure</span>
              </h2>
              <span className="text-[11px] font-mono tabular-nums bg-slate-900/90 border border-slate-800 px-2.5 py-0.5 rounded-md text-violet-300 font-bold">
                {buildings.length} {buildings.length === 1 ? 'Complex' : 'Complexes'}
              </span>
            </div>

            {groupedBuildings.length === 0 ? (
              <div className="text-center py-12 px-4 flex flex-col items-center gap-3 rounded-xl border border-dashed border-slate-800 bg-[#090710]/60">
                <StructuresIcon size={28} className="text-slate-500" />
                <div>
                  <p className="font-display text-sm text-bone tracking-wider">No Facilities Built</p>
                  <p className="text-xs text-slate-400 mt-1 max-w-[240px]">
                    Construct a <span className="text-yellow-200 font-medium">Graveyard</span> (20 bone) or{' '}
                    <span className="text-amber-200 font-medium">Morgue</span> (30 bone) to automate production.
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {groupedBuildings.map(({ building, count, assignedCount }) => {
                  const preferredUnit = BUILDING_STATS[building.type]?.preferred_unit;
                  const idlePreferredCount = preferredUnit
                    ? idleCountsByType[preferredUnit]
                    : undefined;

                  return (
                    <BuildingCard
                      key={`${building.type}-${building.level}`}
                      building={building}
                      assignedCount={assignedCount}
                      count={count}
                      idlePreferredCount={idlePreferredCount}
                      completedResearches={completedResearches}
                      resources={resources}
                      onAssign={handleAssignToBuildingType}
                      onUnassign={handleUnassignFromBuildingType}
                      onUpgrade={handleUpgradeBuilding}
                    />
                  );
                })}
              </div>
            )}
          </section>

          {/* COLUMN 3: WORKFORCE & RESOURCE FLOW */}
          <section
            className={`lg:col-span-4 crypt-panel rounded-2xl p-4 flex-col gap-4 ${
              mobileTab === 'workforce' ? 'flex' : 'hidden lg:flex'
            }`}
          >
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-3 gap-2">
              <h2 className="font-display text-xs font-bold tracking-[0.14em] text-bone uppercase flex items-center gap-2">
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
                {new Set(units.map((u) => u.type)).size} active types
              </span>
            </div>

            {units.length === 0 ? (
              <div className="text-center py-10 px-4 flex flex-col items-center gap-2.5 rounded-xl border border-dashed border-slate-800 bg-[#090710]/60">
                <MorgueIcon size={26} className="text-slate-500" />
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
                  const group = units.filter((u) => u.type === type);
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
        </div>
      </main>

      {/* Drawer stats panel */}
      <footer className="z-45 sticky bottom-0 bg-[#07060c]/95 border-t border-slate-800/80 backdrop-blur-xl">
        <button
          type="button"
          aria-expanded={statsOpen}
          onClick={() => setStatsOpen(!statsOpen)}
          className="w-full max-w-[1440px] mx-auto px-4 py-2.5 text-[11px] uppercase font-mono tabular-nums tracking-wider text-slate-300 hover:text-bone transition-colors flex items-center justify-between gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
        >
          <span className="flex items-center gap-2">
            <InfoIcon size={14} className="text-violet-400" />
            <span className="font-display font-bold">Colony System Metrics</span>
          </span>
          <span className="flex items-center gap-3 text-slate-400">
            <span className="hidden sm:inline">
              Tick #{tick.toLocaleString()} · Pop {units.length} · Facilities {buildings.length}
            </span>
            {statsOpen ? (
              <ArrowDownIcon size={13} className="text-slate-300" />
            ) : (
              <ArrowUpIcon size={13} className="text-slate-300" />
            )}
          </span>
        </button>

        {statsOpen && (
          <div className="max-w-[1440px] mx-auto px-3 sm:px-5 pb-4 animate-fade-in-up">
            <StatsPanel stats={stats} tick={tick} buildings={buildings} units={units} />
          </div>
        )}
      </footer>
    </div>
  );
}
