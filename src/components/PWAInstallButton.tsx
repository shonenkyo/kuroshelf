import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, ExternalLink, Github, X } from 'lucide-react';

interface LatestReleaseInfo {
  configured: boolean;
  available?: boolean;
  version?: string;
  tagName?: string;
  releaseUrl?: string;
  setupUrl?: string;
  setupName?: string;
  portableUrl?: string;
  portableName?: string;
}

function getSafeGithubReleasesUrl(): string {
  const raw = (import.meta.env.VITE_GITHUB_REPO_URL ?? '').trim();
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return '';
    const host = parsed.hostname.toLowerCase();
    if (host !== 'github.com' && host !== 'www.github.com') return '';
    const cleanPath = parsed.pathname.replace(/\/+$/, '').replace(/\.git$/i, '');
    if (!cleanPath || cleanPath === '/') return '';
    return `${parsed.origin}${cleanPath}/releases/latest`;
  } catch {
    return '';
  }
}

const RELEASE_CMD = 'git tag v1.0.0 && git push origin v1.0.0';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const [isDesktopApp, setIsDesktopApp] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);
  const [latest, setLatest] = useState<LatestReleaseInfo | null>(null);

  const envReleasesUrl = getSafeGithubReleasesUrl();
  const releasesUrl = latest?.releaseUrl || envReleasesUrl;

  useEffect(() => {
    setIsDesktopApp(Boolean(window.kuroShelfDesktop?.isDesktopApp));
  }, []);

  useEffect(() => {
    if (!showGuide || isDesktopApp) return;
    let active = true;
    fetch('/api/app/latest-release')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data && typeof data === 'object') {
          setLatest(data as LatestReleaseInfo);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [showGuide, isDesktopApp]);

  // Hide the download button when already running inside the Windows desktop app
  if (isDesktopApp) {
    return null;
  }

  const handleCopyCommand = async () => {
    try {
      await navigator.clipboard.writeText(RELEASE_CMD);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={
          compact
            ? 'inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border ks-border ks-text hover:bg-black/5 dark:hover:bg-white/5 transition-colors whitespace-nowrap shrink-0 cursor-pointer'
            : 'w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg border ks-border ks-text hover:bg-black/5 dark:hover:bg-white/5 transition-colors whitespace-nowrap shrink-0 cursor-pointer'
        }
      >
        <Download className="w-3.5 h-3.5 shrink-0 ks-accent-text" />
        <span>Windows App (GitHub)</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border ks-border ks-surface p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-base font-semibold ks-text">
                  Download KuroShelf for Windows
                </h3>
                <p className="text-xs ks-muted mt-1">
                  {latest?.available && latest.version
                    ? `Latest release: v${latest.version} · Installer updates automatically from GitHub.`
                    : 'KuroShelf installs as a standalone Windows desktop app and auto-updates from GitHub Releases.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close download guide"
                className="p-1.5 rounded-lg ks-muted hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {latest?.setupUrl ? (
              <div className="space-y-2">
                <a
                  href={latest.setupUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium rounded-lg ks-accent-bg hover:opacity-90 transition-opacity"
                >
                  <Download className="w-4 h-4" />
                  Download Installer ({latest.version ? `v${latest.version}` : '.exe'})
                </a>
                {latest.portableUrl && (
                  <a
                    href={latest.portableUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 py-2 px-4 text-xs font-medium rounded-lg border ks-border ks-text hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
                  >
                    Download Portable (.exe)
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            ) : (
              <ol className="space-y-2.5 text-sm ks-text list-decimal list-inside">
                <li>
                  Open the project&apos;s <strong>GitHub Releases</strong> page.
                </li>
                <li>
                  Download <strong>KuroShelf-Setup.exe</strong> (auto-updating installer) or <strong>KuroShelf-Portable.exe</strong>.
                </li>
                <li>
                  Run the downloaded <strong>.exe</strong> to launch KuroShelf in its own Windows window.
                </li>
              </ol>
            )}

            <div className="pt-2 border-t ks-border space-y-2">
              <p className="text-xs font-medium ks-muted">
                Publishing a new release (triggers automatic updates)
              </p>
              <div className="flex items-center justify-between gap-2 rounded-lg border ks-border ks-elevated px-3 py-2">
                <code className="text-[11px] font-mono ks-text truncate">
                  {RELEASE_CMD}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopyCommand()}
                  className="inline-flex items-center gap-1 text-[11px] font-medium ks-accent-text hover:opacity-80 shrink-0 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <p className="text-[11.5px] ks-muted leading-relaxed">
                Push a new <code>v*</code> tag (e.g. <code>v1.0.1</code>) and GitHub Actions publishes the installer + <code>latest.yml</code> so installed desktop apps update automatically.
              </p>
            </div>

            <div className="flex items-center gap-2 pt-1">
              {releasesUrl ? (
                <a
                  href={releasesUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-2 py-2 px-4 text-sm font-medium rounded-lg border ks-border ks-text hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
                >
                  <Github className="w-4 h-4" />
                  Open GitHub Releases
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              ) : null}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className={`${releasesUrl ? 'px-4' : 'w-full'} py-2 text-sm font-medium rounded-lg border ks-border ks-text hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer`}
              >
                {releasesUrl ? 'Close' : 'Got it'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
