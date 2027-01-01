import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  ExternalLink,
  Gamepad2,
  Play,
  Search,
  Tv,
  X,
} from 'lucide-react';
import {
  buildPlatformSearchUrl,
  detectPlatformName,
  getActionVerb,
  MEDIA_PLATFORMS,
  type MediaPlatform,
} from '../lib/platforms';
import { getUnitShort, type MediaItem } from '../types/media';
import { CoverImage } from './CoverImage';

interface ReadWatchSectionProps {
  items: MediaItem[];
  onSelectItem: (item: MediaItem) => void;
}

type PlatformGroup = {
  id: string;
  title: string;
  subtitle: string;
  icon: React.FC<{ className?: string }>;
  match: (p: MediaPlatform) => boolean;
};

const PLATFORM_GROUPS: PlatformGroup[] = [
  {
    id: 'watch',
    title: 'Watch Anime',
    subtitle: 'Official streaming apps and licensed channels',
    icon: Tv,
    match: (p) => p.kind === 'watch',
  },
  {
    id: 'comics',
    title: 'Read Manhwa, Manhua, Manga & Webcomics',
    subtitle: 'Official vertical webtoons, simulpubs & comic readers',
    icon: BookOpen,
    match: (p) =>
      p.kind === 'read' &&
      p.types.some((t) => t === 'manga' || t === 'manhwa' || t === 'manhua' || t === 'webcomic'),
  },
  {
    id: 'novels',
    title: 'Read Webnovels & Novels',
    subtitle: 'Serial fiction platforms, translation indexes & ebook stores',
    icon: BookOpen,
    match: (p) =>
      p.kind === 'read' && p.types.some((t) => t === 'webnovel' || t === 'novel'),
  },
  {
    id: 'games',
    title: 'Play Games',
    subtitle: 'PC and console storefronts',
    icon: Gamepad2,
    match: (p) => p.kind === 'play',
  },
];

export const ReadWatchSection: React.FC<ReadWatchSectionProps> = ({ items, onSelectItem }) => {
  const [query, setQuery] = useState('');

  const activeItems = useMemo(
    () =>
      items
        .filter((i) => i.status === 'consuming')
        .slice(0, 6),
    [items]
  );

  // Deduplicate platforms across groups while keeping relevant ones visible
  const renderCard = (platform: MediaPlatform) => {
    const href = buildPlatformSearchUrl(platform, query);
    return (
      <a
        key={platform.id}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="group flex items-start justify-between gap-3 rounded-lg border ks-border ks-surface px-4 py-3 hover:border-blue-500/70 transition-colors"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold ks-text group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
              {platform.name}
            </span>
            <span className="text-[11px] text-slate-400 whitespace-nowrap shrink-0">
              {platform.access}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
            {platform.note}
          </p>
          {query.trim() && (
            <p className="text-[11px] text-blue-600 dark:text-blue-400 mt-1 truncate">
              Search “{query.trim()}”
            </p>
          )}
        </div>
        <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-500 shrink-0 mt-1" />
      </a>
    );
  };

  return (
    <div className="max-w-6xl space-y-8">
      {/* Header + Live Title Filter */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b ks-border">
        <div>
          <h2 className="font-display text-xl font-bold ks-text">
            Where to Read, Watch & Play
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Jump straight into official streaming apps, comic readers, webnovel platforms, and game stores. Type a title to search across every site at once.
          </p>
        </div>

        <div className="relative w-full sm:w-72 shrink-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search a title across platforms..."
            className="w-full rounded-lg border ks-border ks-surface pl-9 pr-8 py-2 text-xs ks-text placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Continue In-Progress Titles */}
      {activeItems.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h3 className="font-display text-sm font-semibold ks-text">
              Continue Your Active Titles
            </h3>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Saved links or quick platform lookup
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {activeItems.map((item) => {
              const verb = getActionVerb(item.mediaType);
              const platformLabel = item.sourceUrl ? detectPlatformName(item.sourceUrl) : null;
              return (
                <div
                  key={item.id}
                  className="flex items-center gap-3 rounded-lg border ks-border ks-surface p-2.5"
                >
                  <button
                    type="button"
                    onClick={() => onSelectItem(item)}
                    className="w-11 aspect-[3/4] rounded overflow-hidden shrink-0 border ks-border cursor-pointer"
                  >
                    <CoverImage
                      src={item.coverUrl}
                      alt={item.title}
                      mediaType={item.mediaType}
                      className="w-full h-full"
                    />
                  </button>
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => onSelectItem(item)}
                      className="text-left text-xs font-semibold ks-text hover:text-blue-600 dark:hover:text-blue-400 truncate block w-full cursor-pointer"
                    >
                      {item.title}
                    </button>
                    <p className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {item.progressCurrent}
                      {item.progressTotal ? ` / ${item.progressTotal}` : ''} {getUnitShort(item.progressUnit)}
                    </p>
                    <div className="mt-1.5 flex items-center gap-3">
                      {item.sourceUrl ? (
                        <a
                          href={item.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
                        >
                          <Play className="w-3 h-3" />
                          {verb}{platformLabel ? ` on ${platformLabel}` : ''}
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onSelectItem(item)}
                          className="text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
                        >
                          Find where to {verb.toLowerCase()}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Platform Groups */}
      <div className="space-y-8">
        {PLATFORM_GROUPS.map((group) => {
          const Icon = group.icon;
          const platforms = MEDIA_PLATFORMS.filter(group.match);
          return (
            <section key={group.id} className="space-y-3">
              <div className="flex items-center justify-between gap-4 pb-2 border-b ks-border">
                <div className="flex items-center gap-2 min-w-0">
                  <Icon className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                  <h3 className="font-display text-base font-semibold ks-text truncate">
                    {group.title}
                  </h3>
                </div>
                <span className="hidden sm:block text-xs text-slate-500 dark:text-slate-400 shrink-0">
                  {group.subtitle}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {platforms.map(renderCard)}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
