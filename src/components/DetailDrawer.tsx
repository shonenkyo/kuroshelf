import React, { useEffect, useState } from 'react';
import {
  ExternalLink,
  Loader2,
  Minus,
  Pencil,
  Play,
  Plus,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  buildPlatformSearchUrl,
  detectPlatformName,
  getActionVerb,
  getPlatformsForType,
} from '../lib/platforms';
import {
  getMediaTypeLabel,
  getProgressPercent,
  getStatusColorClass,
  getStatusLabel,
  getUnitShort,
  LIMITS,
  STATUS_OPTIONS,
  type Category,
  type MediaItem,
  type MediaStatus,
  type MetadataSearchResult,
  type RecommendationResult,
} from '../types/media';
import { CoverImage } from './CoverImage';

interface DetailDrawerProps {
  item: MediaItem;
  categories: Category[];
  excludeTitles?: string[];
  onQuickAddSimilar?: (res: MetadataSearchResult) => Promise<void>;
  onClose: () => void;
  onEdit: (item: MediaItem) => void;
  onDelete: (itemId: string) => Promise<void>;
  onQuickUpdate: (
    itemId: string,
    patch: Partial<Pick<MediaItem, 'progressCurrent' | 'volumeCurrent' | 'status' | 'isFavorite' | 'notes' | 'rating'>>
  ) => Promise<void>;
  onFilterByTag: (tag: string) => void;
  onFilterByCategory: (categoryId: string) => void;
}

export const DetailDrawer: React.FC<DetailDrawerProps> = ({
  item,
  categories,
  excludeTitles = [],
  onQuickAddSimilar,
  onClose,
  onEdit,
  onDelete,
  onQuickUpdate,
  onFilterByTag,
  onFilterByCategory,
}) => {
  const [notesDraft, setNotesDraft] = useState(item.notes);
  const [progressInput, setProgressInput] = useState(String(item.progressCurrent));
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesSaved, setNotesSaved] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [directLinks, setDirectLinks] = useState<{ site: string; url: string; kind: 'watch' | 'read' | 'play' }[]>([]);
  const [linksLoading, setLinksLoading] = useState(false);
  const [similarRecs, setSimilarRecs] = useState<RecommendationResult[]>([]);
  const [similarAdded, setSimilarAdded] = useState<Set<string>>(new Set());

  useEffect(() => {
    setNotesDraft(item.notes);
    setProgressInput(String(item.progressCurrent));
    setConfirmDelete(false);
    setNotesSaved(false);
  }, [item.id, item.notes, item.progressCurrent]);

  useEffect(() => {
    let cancelled = false;
    setDirectLinks([]);
    setLinksLoading(true);
    const params = new URLSearchParams({ title: item.title, type: item.mediaType });
    fetch(`/api/metadata/links?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : { links: [] }))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.links)) {
          setDirectLinks(data.links);
        }
      })
      .catch(() => {
        if (!cancelled) setDirectLinks([]);
      })
      .finally(() => {
        if (!cancelled) setLinksLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [item.id, item.title, item.mediaType]);

  useEffect(() => {
    if (!onQuickAddSimilar) return;
    let cancelled = false;
    setSimilarRecs([]);
    setSimilarAdded(new Set());
    fetch('/api/metadata/recommendations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        seeds: [{ title: item.title, mediaType: item.mediaType, tags: item.tags.slice(0, 8), rating: item.rating }],
        excludeTitles: excludeTitles.slice(0, 200),
        targetType: item.mediaType,
        limit: 4,
      }),
    })
      .then((r) => (r.ok ? r.json() : { recommendations: [] }))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.recommendations)) {
          setSimilarRecs(data.recommendations);
        }
      })
      .catch(() => {
        if (!cancelled) setSimilarRecs([]);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id, item.title, item.mediaType]);

  const pct = getProgressPercent(item);
  const unit = getUnitShort(item.progressUnit);
  const assignedCategories = categories.filter((c) => item.categoryIds.includes(c.id));
  const actionVerb = getActionVerb(item.mediaType);
  const savedPlatform = item.sourceUrl ? detectPlatformName(item.sourceUrl) : null;
  const fallbackPlatforms = getPlatformsForType(item.mediaType);

  const commitProgress = async (next: number) => {
    const clamped = Math.max(0, Math.min(LIMITS.PROGRESS_MAX, Math.round(next * 10) / 10));
    const autoStatus: MediaStatus | undefined =
      item.progressTotal && clamped >= item.progressTotal && item.status !== 'completed'
        ? 'completed'
        : undefined;
    await onQuickUpdate(item.id, {
      progressCurrent: clamped,
      ...(autoStatus ? { status: autoStatus } : {}),
    });
  };

  const handleSaveNotes = async () => {
    if (notesDraft.trim() === item.notes.trim()) return;
    setSavingNotes(true);
    try {
      await onQuickUpdate(item.id, { notes: notesDraft.trim().slice(0, LIMITS.NOTES_MAX) });
      setNotesSaved(true);
      setTimeout(() => setNotesSaved(false), 1800);
    } finally {
      setSavingNotes(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await onDelete(item.id);
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-black/50 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <aside
        className="relative flex h-full w-full max-w-lg flex-col border-l ks-border ks-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between gap-3 border-b border-[#eceef2] dark:border-[#1e2430] px-5 py-3.5">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {getMediaTypeLabel(item.mediaType)}
            {item.sourceProvider ? ` · ${item.sourceProvider}` : ''}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onQuickUpdate(item.id, { isFavorite: !item.isFavorite })}
              aria-label={item.isFavorite ? 'Remove favorite' : 'Favorite'}
              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                item.isFavorite
                  ? 'text-amber-500 bg-amber-50 dark:bg-amber-500/10'
                  : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-[#1c222d]'
              }`}
            >
              <Star className={`w-4 h-4 ${item.isFavorite ? 'fill-current' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => onEdit(item)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#d4d9e2] dark:border-[#2a3342] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1c222d] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close inspector"
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1c222d] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {/* Header info */}
          <div className="flex gap-4">
            <div className="w-28 aspect-[3/4] shrink-0 rounded-lg overflow-hidden border border-[#e2e5eb] dark:border-[#262f3d]">
              <CoverImage
                src={item.coverUrl}
                alt={item.title}
                mediaType={item.mediaType}
                className="w-full h-full"
              />
            </div>
            <div className="min-w-0 flex-1 flex flex-col">
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100 leading-tight">
                {item.title}
              </h2>
              {item.altTitle && (
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                  {item.altTitle}
                </p>
              )}
              <div className="mt-3 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                <div className="flex items-center gap-1.5">
                  <span className={`font-semibold ${getStatusColorClass(item.status)}`}>
                    {getStatusLabel(item.status, item.mediaType)}
                  </span>
                  {item.releaseYear && (
                    <>
                      <span aria-hidden="true" className="text-slate-400">·</span>
                      <span className="font-mono-num">{item.releaseYear}</span>
                    </>
                  )}
                  {item.rating !== null && (
                    <>
                      <span aria-hidden="true" className="text-slate-400">·</span>
                      <span className="font-mono-num font-medium text-amber-600 dark:text-amber-400">
                        {item.rating.toFixed(1)} / 10
                      </span>
                    </>
                  )}
                </div>
                {item.creator && (
                  <p className="text-slate-500 dark:text-slate-400">{item.creator}</p>
                )}
              </div>

              {item.sourceUrl && (
                <a
                  href={item.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-auto pt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline w-fit"
                >
                  <Play className="w-3 h-3" />
                  {savedPlatform ? `${actionVerb} / Open on ${savedPlatform}` : `${actionVerb} / Open Saved Link`}
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>

          {/* Progress & Status Control */}
          <div className="pt-4 border-t border-[#eceef2] dark:border-[#1e2430] space-y-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Status</span>
              <div className="flex flex-wrap gap-1">
                {STATUS_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => onQuickUpdate(item.id, { status: opt.key })}
                    className={`px-2.5 py-1 text-[11.5px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      item.status === opt.key
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1e2430]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Progress ({item.progressUnit})
                </span>
                <span className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
                  {pct}%
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => commitProgress(item.progressCurrent - 1)}
                  disabled={item.progressCurrent <= 0}
                  aria-label="Decrease progress"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#d4d9e2] dark:border-[#2a3342] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1c222d] disabled:opacity-40 cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <div className="flex-1 flex items-center gap-2 rounded-lg border border-[#d4d9e2] dark:border-[#2a3342] bg-[#f8f9fb] dark:bg-[#0e1116] px-3 py-1.5">
                  <input
                    type="number"
                    min={0}
                    max={LIMITS.PROGRESS_MAX}
                    step={item.progressUnit === 'hours' ? 0.5 : 1}
                    value={progressInput}
                    onChange={(e) => setProgressInput(e.target.value)}
                    onBlur={() => {
                      const val = Number(progressInput);
                      if (Number.isFinite(val) && val !== item.progressCurrent) {
                        commitProgress(val);
                      } else {
                        setProgressInput(String(item.progressCurrent));
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        const val = Number(progressInput);
                        if (Number.isFinite(val)) commitProgress(val);
                      }
                    }}
                    className="w-full bg-transparent font-mono-num text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none"
                  />
                  <span className="font-mono-num text-xs text-slate-500 dark:text-slate-400 shrink-0">
                    / {item.progressTotal ?? '∞'} {unit}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => commitProgress(item.progressCurrent + 1)}
                  aria-label="Increase progress"
                  className="flex h-9 w-9 items-center justify-center rounded-lg ks-accent-bg transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <div className="mt-2.5 h-1.5 w-full rounded-full ks-elevated overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-200"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: item.status === 'completed' ? '#10b981' : 'var(--ks-accent)',
                  }}
                />
              </div>
            </div>

            {item.volumeTotal !== null && (
              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                <span>Volumes</span>
                <span className="font-mono-num">
                  {item.volumeCurrent ?? 0} / {item.volumeTotal} vol
                </span>
              </div>
            )}
          </div>

          {/* Where to Watch / Read / Play */}
          <div className="pt-4 border-t border-[#eceef2] dark:border-[#1e2430] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Where to {actionVerb}
              </h3>
              {linksLoading && (
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Checking...
                </span>
              )}
            </div>

            {directLinks.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Direct official links
                </p>
                <div className="flex flex-wrap gap-2">
                  {directLinks.map((lnk) => (
                    <a
                      key={`${lnk.site}-${lnk.url}`}
                      href={lnk.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg ks-accent-bg transition-opacity hover:opacity-90 whitespace-nowrap"
                    >
                      <Play className="w-3 h-3" />
                      {lnk.site}
                      <ExternalLink className="w-3 h-3 opacity-80" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {directLinks.length > 0 ? 'More platforms' : `Find “${item.title}” on`}
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {fallbackPlatforms.slice(0, 6).map((p) => (
                  <a
                    key={p.id}
                    href={buildPlatformSearchUrl(p, item.title)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 rounded-lg border ks-border px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300 hover:border-blue-500/70 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                  >
                    <span className="truncate font-medium">{p.name}</span>
                    <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          </div>

          {/* Synopsis */}
          {item.synopsis && (
            <div className="pt-4 border-t border-[#eceef2] dark:border-[#1e2430]">
              <h3 className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                Synopsis
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                {item.synopsis}
              </p>
            </div>
          )}

          {/* Collections & Tags */}
          {(assignedCategories.length > 0 || item.tags.length > 0) && (
            <div className="pt-4 border-t border-[#eceef2] dark:border-[#1e2430] space-y-3">
              {assignedCategories.length > 0 && (
                <div>
                  <h3 className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Collections
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                    {assignedCategories.map((cat, i) => (
                      <React.Fragment key={cat.id}>
                        {i > 0 && <span aria-hidden="true" className="text-slate-400">·</span>}
                        <button
                          type="button"
                          onClick={() => {
                            onFilterByCategory(cat.id);
                            onClose();
                          }}
                          className="text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          {cat.name}
                        </button>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              )}

              {item.tags.length > 0 && (
                <div>
                  <h3 className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Tags
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                    {item.tags.map((tag, i) => (
                      <React.Fragment key={tag}>
                        {i > 0 && <span aria-hidden="true" className="text-slate-400">·</span>}
                        <button
                          type="button"
                          onClick={() => {
                            onFilterByTag(tag);
                            onClose();
                          }}
                          className="hover:text-blue-600 dark:hover:text-blue-400 hover:underline cursor-pointer"
                        >
                          {tag}
                        </button>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Personal Notes */}
          <div className="pt-4 border-t border-[#eceef2] dark:border-[#1e2430]">
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Personal Notes
              </label>
              <div className="flex items-center gap-2">
                {notesSaved && (
                  <span className="text-[11px] text-emerald-600 dark:text-emerald-400">Saved</span>
                )}
                <button
                  type="button"
                  disabled={savingNotes || notesDraft.trim() === item.notes.trim()}
                  onClick={handleSaveNotes}
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline disabled:opacity-40 cursor-pointer disabled:cursor-default"
                >
                  {savingNotes ? 'Saving...' : 'Save note'}
                </button>
              </div>
            </div>
            <textarea
              value={notesDraft}
              onChange={(e) => setNotesDraft(e.target.value)}
              onBlur={handleSaveNotes}
              maxLength={LIMITS.NOTES_MAX}
              rows={4}
              placeholder="Write thoughts, favorite arcs, chapter bookmarks, or where you left off..."
              className="w-full rounded-lg border border-[#d4d9e2] dark:border-[#2a3342] bg-[#f8f9fb] dark:bg-[#0e1116] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none resize-none"
            />
          </div>

          {/* Similar Titles based on this entry */}
          {onQuickAddSimilar && similarRecs.length > 0 && (
            <div className="pt-4 border-t border-[#eceef2] dark:border-[#1e2430] space-y-2.5">
              <h3 className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Similar Titles You Might Like
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {similarRecs.map((rec, i) => {
                  const key = `${rec.mediaType}-${rec.title}-${i}`;
                  const isAdded = similarAdded.has(key);
                  return (
                    <div
                      key={key}
                      className="flex gap-2.5 p-2 rounded-lg border ks-border ks-elevated/40"
                    >
                      <div className="w-10 aspect-[3/4] rounded overflow-hidden shrink-0 border ks-border">
                        <CoverImage
                          src={rec.coverUrl}
                          alt={rec.title}
                          mediaType={rec.mediaType}
                          className="w-full h-full"
                        />
                      </div>
                      <div className="min-w-0 flex-1 flex flex-col">
                        <p className="text-xs font-semibold ks-text line-clamp-1">
                          {rec.title}
                        </p>
                        <p className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">
                          {getMediaTypeLabel(rec.mediaType)}
                          {rec.releaseYear ? ` · ${rec.releaseYear}` : ''}
                        </p>
                        <button
                          type="button"
                          disabled={isAdded}
                          onClick={() => {
                            void onQuickAddSimilar(rec).then(() => {
                              setSimilarAdded((prev) => new Set(prev).add(key));
                            });
                          }}
                          className="mt-auto pt-1 text-left text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline disabled:text-emerald-600 dark:disabled:text-emerald-400 disabled:no-underline cursor-pointer"
                        >
                          {isAdded ? 'Added to library' : '+ Add'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer delete */}
        <div className="border-t border-[#eceef2] dark:border-[#1e2430] px-5 py-3 flex items-center justify-between">
          {confirmDelete ? (
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-600 dark:text-slate-300">Remove permanently?</span>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-700 transition-colors cursor-pointer"
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-2.5 py-1.5 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Remove from library
            </button>
          )}
          <span className="text-[11px] text-slate-400">
            {item.updatedAt ? `Updated ${new Date(item.updatedAt).toLocaleDateString()}` : ''}
          </span>
        </div>
      </aside>
    </div>
  );
};
