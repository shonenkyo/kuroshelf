import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Loader2,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import {
  getMediaTypeLabel,
  getUnitShort,
  MEDIA_TYPES,
  type MediaItem,
  type MediaItemDraft,
  type MediaType,
  type MetadataSearchResult,
  type RecommendationResult,
} from '../types/media';
import { CoverImage } from './CoverImage';

interface RecommendationsSectionProps {
  items: MediaItem[];
  lockedType?: MediaType;
  initialTargetType?: MediaType | 'all';
  targetNonce?: number;
  onSeeAll?: (type: MediaType) => void;
  onQuickAdd: (res: MetadataSearchResult) => Promise<void>;
  onCustomizeAdd: (draft: Partial<MediaItemDraft>) => void;
  onOpenSearch: () => void;
  onSelectLibraryItem: (item: MediaItem) => void;
}

function normalizeTitle(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9\u3000-\u9fff\uac00-\ud7af]+/g, ' ').trim();
}

export const RecommendationsSection: React.FC<RecommendationsSectionProps> = ({
  items,
  lockedType,
  initialTargetType,
  targetNonce,
  onSeeAll,
  onQuickAdd,
  onCustomizeAdd,
  onOpenSearch,
  onSelectLibraryItem,
}) => {
  const [targetType, setTargetType] = useState<MediaType | 'all'>(lockedType ?? initialTargetType ?? 'all');
  const [focusItemId, setFocusItemId] = useState<string>('auto');
  const [recs, setRecs] = useState<RecommendationResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [addingKey, setAddingKey] = useState<string | null>(null);
  const [addedKeys, setAddedKeys] = useState<Set<string>>(new Set());

  const effectiveType: MediaType | 'all' = lockedType ?? targetType;
  const effectiveMeta = effectiveType === 'all' ? null : MEDIA_TYPES.find((m) => m.key === effectiveType) ?? null;

  useEffect(() => {
    if (lockedType) {
      setTargetType(lockedType);
      setFocusItemId('auto');
    }
  }, [lockedType]);

  useEffect(() => {
    if (!lockedType && targetNonce && initialTargetType) {
      setTargetType(initialTargetType);
      setFocusItemId('auto');
    }
  }, [lockedType, initialTargetType, targetNonce]);

  // Rank best seeds: prioritize items inside the active category first!
  const rankedSeeds = useMemo(() => {
    const scoreSort = (a: MediaItem, b: MediaItem) => {
      if (a.isFavorite !== b.isFavorite) return a.isFavorite ? -1 : 1;
      const ra = a.rating ?? 0;
      const rb = b.rating ?? 0;
      if (rb !== ra) return rb - ra;
      if ((a.status === 'consuming') !== (b.status === 'consuming')) {
        return a.status === 'consuming' ? -1 : 1;
      }
      return (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0);
    };
    if (effectiveType !== 'all') {
      const inCategory = items.filter((i) => i.mediaType === effectiveType).sort(scoreSort);
      if (inCategory.length > 0) return inCategory;
    }
    return [...items].sort(scoreSort);
  }, [items, effectiveType]);

  const savedByTitle = useMemo(() => {
    const map = new Map<string, MediaItem>();
    for (const i of items) {
      const k1 = normalizeTitle(i.title);
      if (k1) map.set(k1, i);
      if (i.altTitle) {
        const k2 = normalizeTitle(i.altTitle);
        if (k2) map.set(k2, i);
      }
    }
    return map;
  }, [items]);

  const activeTypes = useMemo(() => {
    const present = new Set<MediaType>(items.map((i) => i.mediaType));
    return MEDIA_TYPES.filter((m) => present.has(m.key));
  }, [items]);

  const fetchRecs = useCallback(async () => {
    if (items.length === 0) {
      setRecs([]);
      return;
    }

    const chosenSeeds =
      focusItemId !== 'auto'
        ? items.filter((i) => i.id === focusItemId)
        : rankedSeeds.slice(0, 6);

    if (chosenSeeds.length === 0) return;

    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/metadata/recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          seeds: chosenSeeds.map((s) => ({
            title: s.title,
            mediaType: s.mediaType,
            tags: s.tags.slice(0, 8),
            rating: s.rating,
          })),
          excludeTitles: items.flatMap((i) => (i.altTitle ? [i.title, i.altTitle] : [i.title])).slice(0, 200),
          targetType: effectiveType,
          limit: lockedType ? 6 : 16,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not load recommendations.');
      setRecs(Array.isArray(data?.recommendations) ? data.recommendations : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load recommendations right now.');
    } finally {
      setLoading(false);
    }
  }, [items, focusItemId, rankedSeeds, effectiveType, lockedType]);

  useEffect(() => {
    void fetchRecs();
  }, [fetchRecs]);

  const handleAdd = async (rec: RecommendationResult, key: string) => {
    setAddingKey(key);
    try {
      await onQuickAdd(rec);
      setAddedKeys((prev) => new Set(prev).add(key));
    } finally {
      setAddingKey(null);
    }
  };

  if (items.length === 0) {
    if (lockedType) return null;
    return (
      <div className="max-w-xl mx-auto py-16 text-center space-y-3">
        <Sparkles className="w-7 h-7 mx-auto text-slate-400 stroke-[1.5]" />
        <h2 className="font-display text-xl font-bold ks-text">
          Recommendations start with your library
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
          Add a few manga, manhwa, webnovels, anime, novels, or games you enjoy—and KuroShelf will recommend similar titles based on what you read, watch, and play.
        </p>
        <div className="pt-2">
          <button
            type="button"
            onClick={onOpenSearch}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg ks-accent-bg transition-colors cursor-pointer"
          >
            Search & Add Titles
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={lockedType ? 'mt-8 pt-6 border-t ks-border space-y-4' : 'max-w-6xl space-y-6'}>
      {/* Header & Controls */}
      {lockedType && effectiveMeta ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display text-base font-semibold ks-text">
              Recommended {effectiveMeta.plural}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Based on your saved {effectiveMeta.plural.toLowerCase()}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={loading}
              onClick={() => void fetchRecs()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border ks-border ks-surface ks-text hover:border-blue-500/70 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            {onSeeAll && (
              <button
                type="button"
                onClick={() => onSeeAll(lockedType)}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap cursor-pointer"
              >
                See all
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b ks-border">
          <div className="min-w-0">
            <h2 className="font-display text-xl font-bold ks-text">
              {effectiveMeta ? `Recommended ${effectiveMeta.plural}` : 'Recommended For You'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {focusItemId !== 'auto'
                ? (() => {
                    const focused = items.find((i) => i.id === focusItemId);
                    return `Recommended ${effectiveMeta ? effectiveMeta.plural.toLowerCase() : 'titles'} based on “${focused?.title ?? ''}”${focused ? ` (${getMediaTypeLabel(focused.mediaType)})` : ''}.`;
                  })()
                : effectiveMeta
                  ? items.some((i) => i.mediaType === effectiveMeta.key)
                    ? `Recommended ${effectiveMeta.plural.toLowerCase()} based on your saved ${effectiveMeta.plural.toLowerCase()}.`
                    : `Recommended ${effectiveMeta.plural.toLowerCase()} based on your ${activeTypes.map((m) => m.plural).join(' · ')}.`
                  : `Based on your ${activeTypes.map((m) => m.plural).join(' · ')}.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              value={focusItemId}
              onChange={(e) => setFocusItemId(e.target.value)}
              aria-label="Base recommendations on"
              className="rounded-lg border ks-border ks-surface px-3 py-1.5 text-xs ks-text focus:border-blue-500 focus:outline-none max-w-[220px]"
            >
              <option value="auto">
                {effectiveMeta ? `All my ${effectiveMeta.plural}` : 'Whole Library'}
              </option>
              {rankedSeeds.map((s) => (
                <option key={s.id} value={s.id}>
                  More like: {s.title} ({getMediaTypeLabel(s.mediaType)})
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={loading}
              onClick={() => void fetchRecs()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border ks-border ks-surface ks-text hover:border-blue-500/70 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>
      )}

      {/* Format Filter (hidden when locked inside a category view) */}
      {!lockedType && (activeTypes.length > 0) && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setTargetType('all');
              setFocusItemId('auto');
            }}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              effectiveType === 'all'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-[#1c222d]'
            }`}
          >
            All Categories
          </button>
          {MEDIA_TYPES.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => {
                setTargetType(m.key);
                setFocusItemId('auto');
              }}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                effectiveType === m.key
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-[#1c222d]'
              }`}
            >
              {m.plural}
            </button>
          ))}
        </div>
      )}

      {error && (
        <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>
      )}

      {/* Results Grid */}
      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="flex gap-3.5 p-3 rounded-lg border ks-border ks-surface animate-pulse"
            >
              <div className="w-20 aspect-[3/4] rounded bg-slate-200 dark:bg-[#1f2633] shrink-0" />
              <div className="flex-1 space-y-2 py-1">
                <div className="h-4 w-2/3 rounded bg-slate-200 dark:bg-[#1f2633]" />
                <div className="h-3 w-1/2 rounded bg-slate-200 dark:bg-[#1f2633]" />
                <div className="h-3 w-full rounded bg-slate-200 dark:bg-[#1f2633]" />
              </div>
            </div>
          ))}
        </div>
      ) : recs.length === 0 ? (
        <div className="py-12 text-center rounded-lg border border-dashed ks-border space-y-2">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            No matching recommendations found for this filter yet.
          </p>
          <button
            type="button"
            onClick={() => {
              setTargetType('all');
              setFocusItemId('auto');
            }}
            className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
          >
            Show all recommendations
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {recs.map((rec, idx) => {
            const key = `${rec.sourceProvider}-${rec.mediaType}-${rec.title}-${idx}`;
            const existing = savedByTitle.get(normalizeTitle(rec.title));
            const justAdded = addedKeys.has(key);
            const isAdding = addingKey === key;

            return (
              <div
                key={key}
                className="flex gap-3.5 p-3 rounded-lg border ks-border ks-surface hover:border-blue-500/40 transition-colors"
              >
                <div className="w-20 aspect-[3/4] shrink-0 rounded-md overflow-hidden border ks-border">
                  <CoverImage
                    src={rec.coverUrl}
                    alt={rec.title}
                    mediaType={rec.mediaType}
                    className="w-full h-full"
                  />
                </div>
                <div className="min-w-0 flex-1 flex flex-col">
                  <h4 className="font-display text-sm font-semibold ks-text line-clamp-1">
                    {rec.title}
                  </h4>
                  <p className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    {getMediaTypeLabel(rec.mediaType)}
                    {' · '}
                    {rec.sourceProvider}
                    {rec.releaseYear ? ` · ${rec.releaseYear}` : ''}
                    {rec.progressTotal ? ` · ${rec.progressTotal} ${getUnitShort(rec.progressUnit)}` : ''}
                    {rec.externalScore !== null ? ` · ${rec.externalScore.toFixed(1)}/10` : ''}
                  </p>
                  <p className="text-[11px] font-medium text-blue-600 dark:text-blue-400 mt-1 line-clamp-1">
                    {rec.reason}
                  </p>
                  {rec.synopsis && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mt-1 leading-relaxed">
                      {rec.synopsis}
                    </p>
                  )}
                  <div className="mt-auto pt-2.5 flex flex-wrap items-center gap-2">
                    {existing ? (
                      <button
                        type="button"
                        onClick={() => onSelectLibraryItem(existing)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-emerald-500/40 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 cursor-pointer whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" />
                        In Library · Open
                      </button>
                    ) : justAdded ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                        <Check className="w-3.5 h-3.5" />
                        Added
                      </span>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={isAdding}
                          onClick={() => void handleAdd(rec, key)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md ks-accent-bg disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {isAdding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                          Add to Library
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onCustomizeAdd({
                              title: rec.title,
                              altTitle: rec.altTitle,
                              mediaType: rec.mediaType,
                              progressTotal: rec.progressTotal,
                              progressUnit: rec.progressUnit,
                              volumeTotal: rec.volumeTotal,
                              releaseYear: rec.releaseYear,
                              creator: rec.creator,
                              coverUrl: rec.coverUrl,
                              sourceUrl: rec.sourceUrl,
                              sourceProvider: rec.sourceProvider,
                              synopsis: rec.synopsis,
                              tags: rec.tags,
                              rating: rec.externalScore,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border ks-border text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1e2430] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                          Edit First
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
