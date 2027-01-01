import React, { useState } from 'react';
import { ChevronDown, ChevronRight, ExternalLink, Globe, Search } from 'lucide-react';
import { buildDirectoryUrl, WEBNOVEL_DIRECTORIES } from '../lib/webnovelDirectories';

interface WebnovelDirectoriesPanelProps {
  initialQuery?: string;
  compact?: boolean;
  onSearchInApp?: (query: string) => void;
}

export const WebnovelDirectoriesPanel: React.FC<WebnovelDirectoriesPanelProps> = ({
  initialQuery = '',
  compact = false,
  onSearchInApp,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(initialQuery);

  return (
    <section
      aria-label="Webnovel Directories"
      className={compact ? 'pt-3 border-t ks-border' : 'mb-6 pb-4 border-b ks-border'}
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-3 rounded-lg border ks-border ks-surface px-3.5 py-2.5 text-left hover:border-blue-500/60 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          {open ? (
            <ChevronDown className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
          ) : (
            <ChevronRight className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
          )}
          <span className="font-display text-sm font-semibold ks-text truncate">
            Webnovel Directories
          </span>
          <span className="font-mono-num text-xs text-slate-400 shrink-0">
            {WEBNOVEL_DIRECTORIES.length}
          </span>
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
          {open ? 'Hide' : 'Click to open'}
        </span>
      </button>

      {open && (
        <div className="mt-3 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Live lookup runs across Wuxiaworld, RanobeDB, Wikipedia, AniList & Open Library. Jump to any directory below to browse or grab a title URL.
            </p>

            <div className="flex items-center gap-2 shrink-0">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && onSearchInApp && query.trim().length >= 2) {
                      onSearchInApp(query.trim());
                    }
                  }}
                  placeholder="Title across directories..."
                  className="w-48 sm:w-56 rounded-lg border ks-border ks-surface pl-8 pr-3 py-1.5 text-xs ks-text placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                />
              </div>
              {onSearchInApp && (
                <button
                  type="button"
                  onClick={() => onSearchInApp(query.trim())}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg ks-accent-bg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5" />
                  Search Live
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
            {WEBNOVEL_DIRECTORIES.map((dir) => {
              const href = buildDirectoryUrl(dir, query);
              return (
                <a
                  key={dir.id}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-start justify-between gap-3 rounded-lg border ks-border ks-surface px-3.5 py-2.5 hover:border-blue-500/70 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold ks-text group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
                        {dir.name}
                      </span>
                      <span className="text-[10.5px] text-slate-400 whitespace-nowrap shrink-0">
                        {dir.region}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                      {dir.focus}
                    </p>
                    <p className="text-[10.5px] text-slate-400 dark:text-slate-500 mt-1">
                      {dir.liveSearch ? 'Live Search · Direct URL Import' : 'Browse & Manual / URL Entry'}
                    </p>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-500 shrink-0 mt-0.5" />
                </a>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
