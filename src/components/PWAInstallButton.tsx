import React, { useState } from 'react';
import { Download, Monitor, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          compact
            ? 'inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#d4d9e2] dark:border-[#2a3342] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1e2430] transition-colors whitespace-nowrap shrink-0 cursor-pointer'
            : 'w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#d4d9e2] dark:border-[#262f3d] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1c222d] transition-colors whitespace-nowrap shrink-0 cursor-pointer'
        }
      >
        {isInstallable ? (
          <Download className="w-3.5 h-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
        ) : (
          <Monitor className="w-3.5 h-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
        )}
        <span>{isInstallable ? 'Install Desktop App' : 'Get Windows App'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-[#e2e5eb] dark:border-[#262f3d] bg-white dark:bg-[#151921] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  {isIOS ? 'Install on iPhone or iPad' : 'Install KuroShelf as a Windows App'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Run KuroShelf in its own standalone desktop window with offline caching.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1e2430] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300 list-decimal list-inside">
                <li>Tap the <strong>Share</strong> button in Safari.</li>
                <li>Scroll down and choose <strong>Add to Home Screen</strong>.</li>
                <li>Tap <strong>Add</strong> to launch KuroShelf like a native app.</li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300 list-decimal list-inside">
                <li>Open KuroShelf in <strong>Microsoft Edge</strong> or <strong>Google Chrome</strong> on Windows.</li>
                <li>Click the <strong>App Available / Install</strong> icon on the right side of the address bar.</li>
                <li>Confirm <strong>Install</strong> to pin KuroShelf to your Start Menu and Taskbar.</li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full py-2 text-sm font-medium rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 hover:opacity-90 transition-opacity cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
