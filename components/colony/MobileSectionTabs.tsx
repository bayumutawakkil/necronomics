'use client';

export type MobileTab = 'actions' | 'infrastructure' | 'workforce';

interface MobileSectionTabsProps {
  activeTab: MobileTab;
  onSelectTab: (tab: MobileTab) => void;
  buildingsCount: number;
  unitsCount: number;
}

export function MobileSectionTabs({
  activeTab,
  onSelectTab,
  buildingsCount,
  unitsCount,
}: MobileSectionTabsProps) {
  const tabs: { id: MobileTab; label: string; panelId: string }[] = [
    { id: 'actions', label: 'Rituals', panelId: 'colony-panel-actions' },
    {
      id: 'infrastructure',
      label: `Facilities (${buildingsCount})`,
      panelId: 'colony-panel-infrastructure',
    },
    { id: 'workforce', label: `Army (${unitsCount})`, panelId: 'colony-panel-workforce' },
  ];

  return (
    <div className="lg:hidden border-t border-slate-800/80 bg-[#07060c]/95 px-3 py-2">
      <div
        role="tablist"
        aria-label="Colony dashboard sections"
        className="grid grid-cols-3 gap-1.5 bg-[#0d0b14] p-1 rounded-xl border border-slate-800/80"
      >
        {tabs.map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`mobile-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={tab.panelId}
              onClick={() => onSelectTab(tab.id)}
              className={`min-h-[36px] py-1.5 px-2 rounded-lg text-[11px] font-display font-bold uppercase tracking-wider transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
                isSelected
                  ? 'bg-violet-600/25 border border-violet-400/45 text-bone'
                  : 'border border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
