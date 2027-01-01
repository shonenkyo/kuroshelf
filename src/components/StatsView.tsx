import React, { useMemo } from 'react';
import {
  getMediaTypeLabel,
  getStatusColorClass,
  getStatusLabel,
  MEDIA_TYPES,
  STATUS_OPTIONS,
  type MediaItem,
} from '../types/media';

interface StatsViewProps {
  items: MediaItem[];
  onSelectItem: (item: MediaItem) => void;
  onFilterTag: (tag: string) => void;
}

export const StatsView: React.FC<StatsViewProps> = ({ items, onSelectItem, onFilterTag }) => {
  const stats = useMemo(() => {
    const total = items.length;
    const byType = MEDIA_TYPES.map((m) => ({
      ...m,
      count: items.filter((i) => i.mediaType === m.key).length,
    }));
    const byStatus = STATUS_OPTIONS.map((s) => ({
      ...s,
      count: items.filter((i) => i.status === s.key).length,
    }));

    let chaptersLogged = 0;
    let episodesLogged = 0;
    let hoursLogged = 0;
    let pagesLogged = 0;
    let ratingSum = 0;
    let ratingCount = 0;

    const tagCounts = new Map<string, number>();

    for (const item of items) {
      if (item.progressUnit === 'chapters') chaptersLogged += item.progressCurrent;
      else if (item.progressUnit === 'episodes') episodesLogged += item.progressCurrent;
      else if (item.progressUnit === 'hours') hoursLogged += item.progressCurrent;
      else if (item.progressUnit === 'pages') pagesLogged += item.progressCurrent;

      if (item.rating !== null && item.rating > 0) {
        ratingSum += item.rating;
        ratingCount += 1;
      }

      for (const tag of item.tags) {
        tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
      }
    }

    const topTags = [...tagCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 14);

    const topRated = [...items]
      .filter((i) => i.rating !== null && i.rating > 0)
      .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
      .slice(0, 6);

    const avgRating = ratingCount > 0 ? ratingSum / ratingCount : null;

    return {
      total,
      byType,
      byStatus,
      chaptersLogged,
      episodesLogged,
      hoursLogged,
      pagesLogged,
      avgRating,
      topTags,
      topRated,
    };
  }, [items]);

  if (items.length === 0) {
    return (
      <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
        Add titles to your library to view progress statistics and genre breakdowns.
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-5xl">
      {/* Progress totals strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-6 pb-6 border-b border-[#e2e5eb] dark:border-[#1e2430]">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Chapters Read</p>
          <p className="mt-1 font-mono-num text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {Math.round(stats.chaptersLogged).toLocaleString()}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Episodes Watched</p>
          <p className="mt-1 font-mono-num text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {Math.round(stats.episodesLogged).toLocaleString()}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Hours Played</p>
          <p className="mt-1 font-mono-num text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {stats.hoursLogged.toLocaleString(undefined, { maximumFractionDigits: 1 })}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Pages Read</p>
          <p className="mt-1 font-mono-num text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {Math.round(stats.pagesLogged).toLocaleString()}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Average Rating</p>
          <p className="mt-1 font-mono-num text-2xl font-semibold text-amber-600 dark:text-amber-400">
            {stats.avgRating !== null ? stats.avgRating.toFixed(1) : '—'}
          </p>
        </div>
      </div>

      {/* Format & Status Distributions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 mb-4">
            By Format
          </h3>
          <div className="space-y-3">
            {stats.byType.map((entry) => {
              const pct = stats.total > 0 ? Math.round((entry.count / stats.total) * 100) : 0;
              return (
                <div key={entry.key}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-700 dark:text-slate-300 font-medium">{entry.plural}</span>
                    <span className="font-mono-num text-slate-500 dark:text-slate-400">
                      {entry.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 dark:bg-[#1f2633] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-blue-500 transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 mb-4">
            By Status
          </h3>
          <div className="space-y-3">
            {stats.byStatus.map((entry) => {
              const pct = stats.total > 0 ? Math.round((entry.count / stats.total) * 100) : 0;
              const barColor =
                entry.key === 'completed'
                  ? 'bg-emerald-500'
                  : entry.key === 'on_hold'
                    ? 'bg-amber-500'
                    : entry.key === 'dropped'
                      ? 'bg-rose-500'
                      : entry.key === 'consuming'
                        ? 'bg-blue-500'
                        : 'bg-slate-400 dark:bg-slate-500';
              return (
                <div key={entry.key}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className={`font-medium ${getStatusColorClass(entry.key)}`}>
                      {entry.label}
                    </span>
                    <span className="font-mono-num text-slate-500 dark:text-slate-400">
                      {entry.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 dark:bg-[#1f2633] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${barColor} transition-all duration-300`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Top Tags & Highest Rated */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-10 pt-6 border-t border-[#e2e5eb] dark:border-[#1e2430]">
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
            Most Used Tags
          </h3>
          {stats.topTags.length === 0 ? (
            <p className="text-xs text-slate-500">No tags added yet.</p>
          ) : (
            <div className="divide-y divide-[#eceef2] dark:divide-[#1e2430]">
              {stats.topTags.map(([tag, count]) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onFilterTag(tag)}
                  className="w-full flex items-center justify-between py-2 text-xs hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                >
                  <span className="text-slate-700 dark:text-slate-300">{tag}</span>
                  <span className="font-mono-num text-slate-500 dark:text-slate-400">{count}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
            Highest Rated
          </h3>
          {stats.topRated.length === 0 ? (
            <p className="text-xs text-slate-500">Rate titles in your library to see top picks.</p>
          ) : (
            <div className="divide-y divide-[#eceef2] dark:divide-[#1e2430]">
              {stats.topRated.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectItem(item)}
                  className="w-full flex items-center justify-between gap-3 py-2 text-left hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {getMediaTypeLabel(item.mediaType)} · {getStatusLabel(item.status, item.mediaType)}
                    </p>
                  </div>
                  <span className="font-mono-num text-xs font-semibold text-amber-600 dark:text-amber-400 shrink-0">
                    {item.rating?.toFixed(1)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
