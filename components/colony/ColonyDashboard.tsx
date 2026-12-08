'use client';

import { useState } from 'react';
import {
  useGameStore,
  selectBuildings,
  selectStats,
  selectUnits,
} from '@/stores/useGameStore';
import { useColonyActions } from '@/lib/hooks/useColonyActions';
import { GameHeader } from '@/components/header/GameHeader';
import { MobileSectionTabs, type MobileTab } from './MobileSectionTabs';
import { StarterGuideBanner } from './StarterGuideBanner';
import { RitualsPanel } from './RitualsPanel';
import { InfrastructurePanel } from './InfrastructurePanel';
import { WorkforcePanel } from './WorkforcePanel';
import { MetricsDrawer } from './MetricsDrawer';

export function ColonyDashboard() {
  const buildings = useGameStore(selectBuildings);
  const units = useGameStore(selectUnits);
  const stats = useGameStore(selectStats);
  const [mobileTab, setMobileTab] = useState<MobileTab>('actions');

  const {
    lastAction,
    handleHarvestCorpse,
    handleButcherCorpse,
    handleRaiseUnit,
    handleBuildFacility,
    handleAssignWorker,
    handleUnassignWorker,
    handleUpgradeBuilding,
  } = useColonyActions();

  const showStarterGuide = buildings.length === 0 && stats.totalCorpsesProcessed < 15;

  return (
    <div className="min-h-screen text-slate-100 flex flex-col font-sans select-none relative">
      <div className="necro-bg-fog animate-fog-drift" aria-hidden="true" />
      <div className="necro-bg-vignette" aria-hidden="true" />

      <GameHeader
        subtitle="The Dead Economy"
        bottomSlot={
          <MobileSectionTabs
            activeTab={mobileTab}
            onSelectTab={setMobileTab}
            buildingsCount={buildings.length}
            unitsCount={units.length}
          />
        }
      />

      <main
        id="main-content"
        className="flex-1 px-3 sm:px-5 py-5 max-w-[1440px] w-full mx-auto z-10 pb-20"
      >
        {showStarterGuide && <StarterGuideBanner />}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <RitualsPanel
            visibleOnMobile={mobileTab === 'actions'}
            lastAction={lastAction}
            onHarvestCorpse={handleHarvestCorpse}
            onButcherCorpse={handleButcherCorpse}
            onRaiseUnit={handleRaiseUnit}
            onBuildFacility={handleBuildFacility}
          />

          <InfrastructurePanel
            visibleOnMobile={mobileTab === 'infrastructure'}
            onAssign={handleAssignWorker}
            onUnassign={handleUnassignWorker}
            onUpgrade={handleUpgradeBuilding}
          />

          <WorkforcePanel visibleOnMobile={mobileTab === 'workforce'} />
        </div>
      </main>

      <MetricsDrawer />
    </div>
  );
}
