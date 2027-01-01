import React, { useEffect, useState } from 'react';
import { ArrowDownToLine, CheckCircle2, Loader2, RefreshCw, X } from 'lucide-react';
import type { AppUpdateState } from '../types/desktop';

const DEFAULT_STATE: AppUpdateState = {
  status: 'idle',
  currentVersion: '',
  latestVersion: null,
  percent: 0,
  message: '',
  releaseNotesUrl: '',
};

export function useDesktopAutoUpdate() {
  const [state, setState] = useState<AppUpdateState>(DEFAULT_STATE);
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const bridge = window.kuroShelfDesktop;
    if (!bridge?.isDesktopApp) return;
    setIsDesktop(true);

    let active = true;
    void bridge.getUpdateState?.().then((initial) => {
      if (active && initial) setState(initial);
    });

    const unsub = bridge.onUpdateStatus?.((next) => {
      if (active && next) setState(next);
    });

    return () => {
      active = false;
      unsub?.();
    };
  }, []);

  const checkForUpdates = async () => {
    const bridge = window.kuroShelfDesktop;
    if (!bridge?.checkForUpdates) return;
    const next = await bridge.checkForUpdates();
    if (next) setState(next);
  };

  const installUpdate = async () => {
    const bridge = window.kuroShelfDesktop;
    if (!bridge?.installUpdate) return;
    await bridge.installUpdate();
  };

  return {
    isDesktop,
    state,
    checkForUpdates,
    installUpdate,
  };
}

export const UpdateSidebarControl: React.FC<{
  isDesktop: boolean;
  state: AppUpdateState;
  onCheck: () => void;
  onInstall: () => void;
}> = ({ isDesktop, state, onCheck, onInstall }) => {
  if (!isDesktop) return null;

  const isBusy = state.status === 'checking' || state.status === 'downloading' || state.status === 'available';

  if (state.status === 'downloaded') {
    return (
      <button
        type="button"
        onClick={onInstall}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium rounded-lg ks-accent-bg hover:opacity-90 transition-opacity cursor-pointer"
      >
        <span className="flex items-center gap-2 truncate">
          <ArrowDownToLine className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">
            Install v{state.latestVersion ?? 'update'}
          </span>
        </span>
        <span className="text-[10.5px] opacity-85 shrink-0">Restart</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onCheck}
      disabled={isBusy}
      className="w-full flex items-center justify-between gap-2 px-3 py-1.5 text-[11.5px] font-medium rounded-lg border ks-border ks-muted hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-60 transition-colors cursor-pointer"
    >
      <span className="flex items-center gap-2 truncate">
        {isBusy ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin ks-accent-text shrink-0" />
        ) : state.status === 'up-to-date' ? (
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
        ) : (
          <RefreshCw className="w-3.5 h-3.5 shrink-0" />
        )}
        <span className="truncate">
          {state.status === 'checking'
            ? 'Checking updates…'
            : state.status === 'downloading' || state.status === 'available'
              ? `Updating ${state.percent}%…`
              : state.status === 'up-to-date'
                ? 'Up to date'
                : 'Check for updates'}
        </span>
      </span>
      {state.currentVersion && (
        <span className="text-[10px] font-mono opacity-75 shrink-0">
          v{state.currentVersion}
        </span>
      )}
    </button>
  );
};

export const UpdateToast: React.FC<{
  isDesktop: boolean;
  state: AppUpdateState;
  onInstall: () => void;
}> = ({ isDesktop, state, onInstall }) => {
  const [dismissedVersion, setDismissedVersion] = useState<string | null>(null);

  if (!isDesktop) return null;

  const isDownloading = state.status === 'available' || state.status === 'downloading';
  const isReady = state.status === 'downloaded';

  if (!isDownloading && !isReady) return null;
  if (isReady && dismissedVersion && dismissedVersion === (state.latestVersion ?? 'ready')) {
    return null;
  }

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 w-72 rounded-xl border ks-border ks-surface p-3.5 shadow-lg space-y-2.5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold ks-text">
            {isReady
              ? `KuroShelf v${state.latestVersion ?? ''} ready`
              : `Downloading v${state.latestVersion ?? 'update'}`}
          </p>
          <p className="text-[11px] ks-muted mt-0.5 leading-snug">
            {state.message || (isReady ? 'Restart to apply the new release.' : 'Fetching latest release from GitHub…')}
          </p>
        </div>
        {isReady && (
          <button
            type="button"
            onClick={() => setDismissedVersion(state.latestVersion ?? 'ready')}
            aria-label="Dismiss update notification"
            className="p-1 rounded-md ks-muted hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {isDownloading ? (
        <div className="w-full h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
          <div
            className="h-full ks-accent-bg transition-all duration-300"
            style={{ width: `${Math.max(4, state.percent)}%` }}
          />
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onInstall}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-3 text-xs font-medium rounded-lg ks-accent-bg hover:opacity-90 transition-opacity cursor-pointer"
          >
            <ArrowDownToLine className="w-3.5 h-3.5" />
            Restart &amp; Install
          </button>
          <button
            type="button"
            onClick={() => setDismissedVersion(state.latestVersion ?? 'ready')}
            className="py-1.5 px-2.5 text-xs font-medium rounded-lg border ks-border ks-text hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
          >
            Later
          </button>
        </div>
      )}
    </div>
  );
};
