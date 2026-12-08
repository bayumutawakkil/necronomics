'use client';

import { useCloudSave } from '@/lib/hooks/useCloudSave';
import { ClipboardIcon, CloudIcon } from '@/components/ui/Icons';

export function CloudSaveMenu() {
  const {
    saveId,
    cloudOpen,
    setCloudOpen,
    closeMenu,
    loadInputId,
    setLoadInputId,
    syncStatus,
    syncError,
    cloudConfigured,
    menuRef,
    triggerRef,
    handleCloudSave,
    handleCloudLoad,
    handleGenerateNewId,
    handleCopySaveId,
  } = useCloudSave();

  const statusDotClass =
    !cloudConfigured
      ? 'bg-slate-600'
      : syncStatus === 'synced'
        ? 'bg-emerald-400'
        : syncStatus === 'syncing'
          ? 'bg-sky-400 animate-pulse'
          : syncStatus === 'error'
            ? 'bg-rose-500'
            : 'bg-slate-500';

  return (
    <div className="relative" ref={menuRef}>
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={cloudOpen}
        aria-haspopup="dialog"
        onClick={() => setCloudOpen((prev) => !prev)}
        className="min-h-[34px] px-3 py-1.5 rounded-xl bg-[#0d0b14] border border-slate-800 hover:border-violet-400/40 text-slate-200 text-xs font-semibold flex items-center gap-2 cursor-pointer transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
      >
        <CloudIcon size={14} className="text-slate-300" />
        <span className="hidden sm:inline">Cloud Save</span>
        <span
          className={`w-2 h-2 rounded-full ${statusDotClass}`}
          aria-label={cloudConfigured ? `Sync status: ${syncStatus}` : 'Cloud save unavailable'}
        />
      </button>

      {cloudOpen && (
        <div
          role="dialog"
          aria-label="Database Backup"
          className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-1.5rem)] bg-[#0d0b14]/98 border border-slate-700/80 p-4 rounded-xl shadow-2xl backdrop-blur-xl z-50 animate-fade-in-up"
        >
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-xs font-bold text-bone tracking-wider uppercase">
              Database Backup
            </h3>
            <button
              type="button"
              onClick={() => closeMenu(true)}
              aria-label="Close backup panel"
              className="text-slate-400 hover:text-slate-100 text-base px-1.5 py-0.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 cursor-pointer"
            >
              ×
            </button>
          </div>

          {!cloudConfigured && (
            <div className="mb-3 text-[11px] text-amber-200 bg-amber-950/35 border border-amber-500/30 p-2.5 rounded-lg">
              Cloud save is disabled (missing Supabase environment configuration). Local browser saves remain active.
            </div>
          )}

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
                onClick={handleCopySaveId}
                disabled={!saveId}
                className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed border border-slate-800 hover:border-violet-400/40 text-slate-300 cursor-pointer flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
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
              disabled={!cloudConfigured || syncStatus === 'syncing'}
              className="py-2 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-xs uppercase tracking-wider cursor-pointer transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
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
                disabled={!cloudConfigured}
                className="bg-slate-900/90 border border-slate-800 focus:border-violet-400/50 disabled:opacity-50 text-[11px] text-slate-200 px-2.5 py-1.5 rounded-lg flex-1 font-mono focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void handleCloudLoad(loadInputId)}
                disabled={!cloudConfigured || syncStatus === 'syncing'}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-45 disabled:cursor-not-allowed text-emerald-300 border border-emerald-500/30 hover:border-emerald-400/50 text-xs font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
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
  );
}
