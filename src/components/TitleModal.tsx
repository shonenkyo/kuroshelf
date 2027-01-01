import React, { useState } from 'react';
import { Globe, Link2, Loader2, PencilLine, Plus, Search, X } from 'lucide-react';
import {
  createEmptyDraft,
  getDefaultUnit,
  getMediaTypeLabel,
  LIMITS,
  MEDIA_TYPES,
  PROGRESS_UNITS,
  STATUS_OPTIONS,
  type Category,
  type MediaItem,
  type MediaItemDraft,
  type MediaStatus,
  type MediaType,
  type MetadataSearchResult,
  type ProgressUnit,
} from '../types/media';
import { CoverImage } from './CoverImage';

type ModalTab = 'search' | 'scrape' | 'manual';

interface TitleModalProps {
  existingItem: MediaItem | null;
  categories: Category[];
  defaultMediaType?: MediaType;
  initialTab?: ModalTab;
  prefillDraft?: Partial<MediaItemDraft> | null;
  onClose: () => void;
  onSave: (draft: MediaItemDraft, existingId?: string) => Promise<void>;
}

export const TitleModal: React.FC<TitleModalProps> = ({
  existingItem,
  categories,
  defaultMediaType = 'manhwa',
  initialTab,
  prefillDraft,
  onClose,
  onSave,
}) => {
  const [tab, setTab] = useState<ModalTab>(
    existingItem || prefillDraft ? 'manual' : (initialTab ?? 'search')
  );

  // Manual form state
  const [draft, setDraft] = useState<MediaItemDraft>(() =>
    existingItem
      ? {
          title: existingItem.title,
          altTitle: existingItem.altTitle,
          mediaType: existingItem.mediaType,
          status: existingItem.status,
          progressCurrent: existingItem.progressCurrent,
          progressTotal: existingItem.progressTotal,
          progressUnit: existingItem.progressUnit,
          volumeCurrent: existingItem.volumeCurrent,
          volumeTotal: existingItem.volumeTotal,
          rating: existingItem.rating,
          releaseYear: existingItem.releaseYear,
          creator: existingItem.creator,
          coverUrl: existingItem.coverUrl,
          sourceUrl: existingItem.sourceUrl,
          sourceProvider: existingItem.sourceProvider,
          synopsis: existingItem.synopsis,
          notes: existingItem.notes,
          tags: [...existingItem.tags],
          categoryIds: [...existingItem.categoryIds],
          isFavorite: existingItem.isFavorite,
        }
      : {
          ...createEmptyDraft(prefillDraft?.mediaType ?? defaultMediaType),
          ...prefillDraft,
          tags: prefillDraft?.tags ? [...prefillDraft.tags] : [],
          categoryIds: prefillDraft?.categoryIds ? [...prefillDraft.categoryIds] : [],
        }
  );
  const [tagInput, setTagInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Web search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchType, setSearchType] = useState<MediaType | 'all'>('all');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [results, setResults] = useState<MetadataSearchResult[]>([]);
  const [hasSearched, setHasSearched] = useState(false);

  // URL scrape state
  const [scrapeUrl, setScrapeUrl] = useState('');
  const [scraping, setScraping] = useState(false);
  const [scrapeError, setScrapeError] = useState('');

  const applyMetadataResult = (res: MetadataSearchResult) => {
    setDraft((prev) => ({
      ...prev,
      title: res.title,
      altTitle: res.altTitle,
      mediaType: res.mediaType,
      progressTotal: res.progressTotal,
      progressUnit: res.progressUnit,
      volumeTotal: res.volumeTotal,
      releaseYear: res.releaseYear,
      creator: res.creator,
      coverUrl: res.coverUrl,
      sourceUrl: res.sourceUrl,
      sourceProvider: res.sourceProvider,
      synopsis: res.synopsis,
      tags: res.tags.slice(0, LIMITS.TAGS_MAX_COUNT),
      rating: prev.rating ?? res.externalScore,
    }));
    setFormError('');
    setTab('manual');
  };

  const handleWebSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchError('Enter at least 2 characters to search.');
      return;
    }
    setSearching(true);
    setSearchError('');
    setHasSearched(true);
    try {
      const params = new URLSearchParams({ q, type: searchType });
      const response = await fetch(`/api/metadata/search?${params.toString()}`);
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Metadata search failed.');
      }
      setResults(Array.isArray(data?.results) ? data.results : []);
    } catch (err) {
      setResults([]);
      setSearchError(err instanceof Error ? err.message : 'Unable to reach metadata sources.');
    } finally {
      setSearching(false);
    }
  };

  const handleScrapeUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = scrapeUrl.trim();
    if (!raw) {
      setScrapeError('Paste a webpage URL first.');
      return;
    }
    setScraping(true);
    setScrapeError('');
    try {
      const response = await fetch('/api/metadata/scrape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: raw }),
      });
      const data = await response.json();
      if (!response.ok || !data?.result) {
        throw new Error(data?.error || 'Could not extract metadata from that page.');
      }
      applyMetadataResult(data.result as MetadataSearchResult);
    } catch (err) {
      setScrapeError(err instanceof Error ? err.message : 'Failed to scrape URL.');
    } finally {
      setScraping(false);
    }
  };

  const addTag = () => {
    const cleaned = tagInput.trim().replace(/\s+/g, ' ').slice(0, LIMITS.TAG_MAX_LEN);
    if (!cleaned) return;
    if (draft.tags.length >= LIMITS.TAGS_MAX_COUNT) {
      setTagInput('');
      return;
    }
    if (!draft.tags.some((t) => t.toLowerCase() === cleaned.toLowerCase())) {
      setDraft((prev) => ({ ...prev, tags: [...prev.tags, cleaned] }));
    }
    setTagInput('');
  };

  const removeTag = (tag: string) => {
    setDraft((prev) => ({ ...prev, tags: prev.tags.filter((t) => t !== tag) }));
  };

  const toggleCategory = (catId: string) => {
    setDraft((prev) => {
      if (prev.categoryIds.includes(catId)) {
        return { ...prev, categoryIds: prev.categoryIds.filter((id) => id !== catId) };
      }
      if (prev.categoryIds.length >= LIMITS.CATEGORY_IDS_MAX_COUNT) return prev;
      return { ...prev, categoryIds: [...prev.categoryIds, catId] };
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.title.trim()) {
      setFormError('Title is required.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      await onSave(draft, existingItem?.id);
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save entry.');
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-xl border ks-border ks-surface overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-[#eceef2] dark:border-[#1e2430] px-6 py-4">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              {existingItem ? `Edit “${existingItem.title}”` : 'Add Title to Library'}
            </h2>
            {!existingItem && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Look up real metadata from AniList, Wuxiaworld, RanobeDB, MangaDex, Wikipedia, Steam, Open Library, or MyAnimeList, paste any URL, or enter manually.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1c222d] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        {!existingItem && (
          <div className="flex items-center gap-1 border-b border-[#eceef2] dark:border-[#1e2430] px-6 py-2 bg-[#f8f9fb] dark:bg-[#12161d]">
            {[
              { id: 'search' as ModalTab, label: 'Search Web', icon: Globe },
              { id: 'scrape' as ModalTab, label: 'Scrape URL', icon: Link2 },
              { id: 'manual' as ModalTab, label: 'Manual Entry', icon: PencilLine },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === id
                    ? 'bg-white dark:bg-[#1e2430] text-slate-900 dark:text-slate-100 border border-[#e2e5eb] dark:border-[#2c3647]'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {/* TAB 1: Web Search */}
          {tab === 'search' && (
            <div className="space-y-4">
              <form onSubmit={handleWebSearch} className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="e.g. Solo Leveling, Elden Ring, Reverend Insanity, Frieren..."
                    autoFocus
                    className="w-full rounded-lg border border-[#d4d9e2] dark:border-[#2a3342] bg-white dark:bg-[#0e1116] pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <select
                  value={searchType}
                  onChange={(e) => setSearchType(e.target.value as MediaType | 'all')}
                  aria-label="Filter media source type"
                  className="rounded-lg border border-[#d4d9e2] dark:border-[#2a3342] bg-white dark:bg-[#0e1116] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                >
                  <option value="all">All Sources</option>
                  {MEDIA_TYPES.map((m) => (
                    <option key={m.key} value={m.key}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={searching}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-lg ks-accent-bg disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {searching && <Loader2 className="w-4 h-4 animate-spin" />}
                  Search
                </button>
              </form>

              <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
                Live sources: AniList · Wuxiaworld · RanobeDB (Webnovels) · MangaDex (Webcomics) · Wikipedia · Steam · Open Library
              </p>

              {searchError && (
                <p className="text-xs text-rose-600 dark:text-rose-400">{searchError}</p>
              )}

              {searching ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  {[0, 1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="flex gap-3 p-3 rounded-lg border border-[#eceef2] dark:border-[#1e2430] animate-pulse"
                    >
                      <div className="w-14 h-20 rounded bg-slate-200 dark:bg-[#232b38] shrink-0" />
                      <div className="flex-1 space-y-2 py-1">
                        <div className="h-3.5 w-3/4 rounded bg-slate-200 dark:bg-[#232b38]" />
                        <div className="h-2.5 w-1/2 rounded bg-slate-200 dark:bg-[#232b38]" />
                        <div className="h-2.5 w-full rounded bg-slate-200 dark:bg-[#232b38]" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : results.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {results.map((item, idx) => (
                    <button
                      key={`${item.sourceProvider}-${item.title}-${idx}`}
                      type="button"
                      onClick={() => applyMetadataResult(item)}
                      className="flex gap-3 p-2.5 rounded-lg border border-[#e2e5eb] dark:border-[#232a36] bg-white dark:bg-[#12161d] hover:border-blue-500 text-left transition-colors cursor-pointer"
                    >
                      <div className="w-14 h-20 rounded overflow-hidden shrink-0 border border-[#e2e5eb] dark:border-[#262f3d]">
                        <CoverImage
                          src={item.coverUrl}
                          alt={item.title}
                          mediaType={item.mediaType}
                          className="w-full h-full"
                        />
                      </div>
                      <div className="min-w-0 flex-1 flex flex-col">
                        <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 line-clamp-1">
                          {item.title}
                        </h4>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          <span>{getMediaTypeLabel(item.mediaType)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.sourceProvider}</span>
                          {item.releaseYear && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-num">{item.releaseYear}</span>
                            </>
                          )}
                        </div>
                        {item.creator && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {item.creator}
                          </p>
                        )}
                        <div className="mt-auto flex items-center gap-2 text-[11px] font-mono-num text-blue-600 dark:text-blue-400">
                          {item.progressTotal ? <span>{item.progressTotal} {item.progressUnit}</span> : <span>Ongoing / Open</span>}
                          {item.externalScore !== null && (
                            <>
                              <span aria-hidden="true" className="text-slate-400">·</span>
                              <span className="text-amber-600 dark:text-amber-400">{item.externalScore.toFixed(1)}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              ) : hasSearched ? (
                <div className="py-12 text-center border border-dashed border-[#d4d9e2] dark:border-[#2a3342] rounded-lg">
                  <p className="text-sm text-slate-600 dark:text-slate-300">No matches found for “{searchQuery}”.</p>
                  <button
                    type="button"
                    onClick={() => setTab('manual')}
                    className="mt-3 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Enter this title manually instead
                  </button>
                </div>
              ) : (
                <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                  Search any title above to auto-fill cover art, synopsis, tags, release year, and chapter/episode totals.
                </div>
              )}
            </div>
          )}

          {/* TAB 2: URL Metadata Scraper */}
          {tab === 'scrape' && (
            <div className="space-y-4">
              <form onSubmit={handleScrapeUrl} className="space-y-3">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Paste webpage URL
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={scrapeUrl}
                    onChange={(e) => setScrapeUrl(e.target.value)}
                    placeholder="https://anilist.co/manga/... or https://store.steampowered.com/app/..."
                    autoFocus
                    className="flex-1 rounded-lg border border-[#d4d9e2] dark:border-[#2a3342] bg-white dark:bg-[#0e1116] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={scraping}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-lg ks-accent-bg disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {scraping && <Loader2 className="w-4 h-4 animate-spin" />}
                    Fetch Metadata
                  </button>
                </div>
              </form>

              {scrapeError && (
                <p className="text-xs text-rose-600 dark:text-rose-400">{scrapeError}</p>
              )}

              <div className="pt-4 border-t border-[#eceef2] dark:border-[#1e2430] space-y-2 text-xs text-slate-600 dark:text-slate-400">
                <p className="font-medium text-slate-800 dark:text-slate-200">Supported sites</p>
                <p>
                  Direct structured lookup for <strong>AniList</strong>, <strong>MyAnimeList</strong>, and <strong>Steam Store</strong> pages — plus general OpenGraph, Twitter Card, and JSON-LD extraction for Wikipedia, Open Library, Goodreads, NovelUpdates, Webtoons, and other public web pages.
                </p>
                <p>
                  Extracted fields open in the Manual Entry tab so you can review, tag, and adjust progress before saving.
                </p>
              </div>
            </div>
          )}

          {/* TAB 3: Manual Entry / Review */}
          {tab === 'manual' && (
            <form id="title-manual-form" onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-[112px_1fr] gap-4">
                <div className="space-y-2">
                  <div className="w-28 aspect-[3/4] rounded-lg overflow-hidden border border-[#e2e5eb] dark:border-[#262f3d]">
                    <CoverImage
                      src={draft.coverUrl}
                      alt={draft.title || 'Preview'}
                      mediaType={draft.mediaType}
                      className="w-full h-full"
                    />
                  </div>
                </div>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Title *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={LIMITS.TITLE_MAX}
                      value={draft.title}
                      onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                      placeholder="Primary title"
                      className="w-full rounded-lg border border-[#d4d9e2] dark:border-[#2a3342] bg-white dark:bg-[#0e1116] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Alternative Title
                      </label>
                      <input
                        type="text"
                        maxLength={LIMITS.ALT_TITLE_MAX}
                        value={draft.altTitle}
                        onChange={(e) => setDraft((p) => ({ ...p, altTitle: e.target.value }))}
                        placeholder="Original or romaji title"
                        className="w-full rounded-lg border border-[#d4d9e2] dark:border-[#2a3342] bg-white dark:bg-[#0e1116] px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Author / Studio / Dev
                      </label>
                      <input
                        type="text"
                        maxLength={LIMITS.CREATOR_MAX}
                        value={draft.creator}
                        onChange={(e) => setDraft((p) => ({ ...p, creator: e.target.value }))}
                        placeholder="Creator name"
                        className="w-full rounded-lg border border-[#d4d9e2] dark:border-[#2a3342] bg-white dark:bg-[#0e1116] px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Type, Status, Progress */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Format
                  </label>
                  <select
                    value={draft.mediaType}
                    onChange={(e) => {
                      const nextType = e.target.value as MediaType;
                      setDraft((p) => ({
                        ...p,
                        mediaType: nextType,
                        progressUnit: existingItem ? p.progressUnit : getDefaultUnit(nextType),
                      }));
                    }}
                    className="w-full rounded-lg border border-[#d4d9e2] dark:border-[#2a3342] bg-white dark:bg-[#0e1116] px-2.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                  >
                    {MEDIA_TYPES.map((m) => (
                      <option key={m.key} value={m.key}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Status
                  </label>
                  <select
                    value={draft.status}
                    onChange={(e) => setDraft((p) => ({ ...p, status: e.target.value as MediaStatus }))}
                    className="w-full rounded-lg border border-[#d4d9e2] dark:border-[#2a3342] bg-white dark:bg-[#0e1116] px-2.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s.key} value={s.key}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Rating (0–10)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={10}
                    step={0.1}
                    value={draft.rating ?? ''}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, rating: e.target.value === '' ? null : Number(e.target.value) }))
                    }
                    placeholder="—"
                    className="w-full rounded-lg border border-[#d4d9e2] dark:border-[#2a3342] bg-white dark:bg-[#0e1116] px-3 py-2 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Release Year
                  </label>
                  <input
                    type="number"
                    min={LIMITS.YEAR_MIN}
                    max={LIMITS.YEAR_MAX}
                    value={draft.releaseYear ?? ''}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        releaseYear: e.target.value === '' ? null : Number(e.target.value),
                      }))
                    }
                    placeholder="2026"
                    className="w-full rounded-lg border border-[#d4d9e2] dark:border-[#2a3342] bg-white dark:bg-[#0e1116] px-3 py-2 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Progress Numbers */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Current Progress
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={LIMITS.PROGRESS_MAX}
                    step={draft.progressUnit === 'hours' ? 0.5 : 1}
                    value={draft.progressCurrent}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, progressCurrent: Number(e.target.value) || 0 }))
                    }
                    className="w-full rounded-lg border border-[#d4d9e2] dark:border-[#2a3342] bg-white dark:bg-[#0e1116] px-3 py-2 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Total (optional)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={LIMITS.PROGRESS_MAX}
                    value={draft.progressTotal ?? ''}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        progressTotal: e.target.value === '' ? null : Number(e.target.value),
                      }))
                    }
                    placeholder="Ongoing"
                    className="w-full rounded-lg border border-[#d4d9e2] dark:border-[#2a3342] bg-white dark:bg-[#0e1116] px-3 py-2 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Unit
                  </label>
                  <select
                    value={draft.progressUnit}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, progressUnit: e.target.value as ProgressUnit }))
                    }
                    className="w-full rounded-lg border border-[#d4d9e2] dark:border-[#2a3342] bg-white dark:bg-[#0e1116] px-2.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                  >
                    {PROGRESS_UNITS.map((u) => (
                      <option key={u.key} value={u.key}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Cover & Source URLs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Cover Image URL
                  </label>
                  <input
                    type="text"
                    maxLength={LIMITS.URL_MAX}
                    value={draft.coverUrl}
                    onChange={(e) => setDraft((p) => ({ ...p, coverUrl: e.target.value }))}
                    placeholder="https://..."
                    className="w-full rounded-lg border border-[#d4d9e2] dark:border-[#2a3342] bg-white dark:bg-[#0e1116] px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Source Link URL
                  </label>
                  <input
                    type="text"
                    maxLength={LIMITS.URL_MAX}
                    value={draft.sourceUrl}
                    onChange={(e) => setDraft((p) => ({ ...p, sourceUrl: e.target.value }))}
                    placeholder="https://..."
                    className="w-full rounded-lg border border-[#d4d9e2] dark:border-[#2a3342] bg-white dark:bg-[#0e1116] px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Custom Collections */}
              {categories.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Collections
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {categories.map((cat) => {
                      const active = draft.categoryIds.includes(cat.id);
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => toggleCategory(cat.id)}
                          className={`px-3 py-1 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                            active
                              ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
                              : 'border-[#e2e5eb] dark:border-[#262f3d] text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-[#1c222d]'
                          }`}
                        >
                          {cat.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Custom Tags */}
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Custom Tags ({draft.tags.length}/{LIMITS.TAGS_MAX_COUNT})
                </label>
                <div className="flex gap-2 mb-2">
                  <input
                    type="text"
                    value={tagInput}
                    maxLength={LIMITS.TAG_MAX_LEN}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ',') {
                        e.preventDefault();
                        addTag();
                      }
                    }}
                    placeholder="Add tag (press Enter)"
                    className="flex-1 rounded-lg border border-[#d4d9e2] dark:border-[#2a3342] bg-white dark:bg-[#0e1116] px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={addTag}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#d4d9e2] dark:border-[#2a3342] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1c222d] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>
                {draft.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {draft.tags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => removeTag(tag)}
                        title="Click to remove tag"
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md bg-slate-100 dark:bg-[#1e2430] text-slate-700 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400 transition-colors cursor-pointer"
                      >
                        {tag}
                        <X className="w-3 h-3" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Synopsis & Notes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Synopsis
                  </label>
                  <textarea
                    rows={3}
                    maxLength={LIMITS.SYNOPSIS_MAX}
                    value={draft.synopsis}
                    onChange={(e) => setDraft((p) => ({ ...p, synopsis: e.target.value }))}
                    placeholder="Short plot summary or game overview"
                    className="w-full rounded-lg border border-[#d4d9e2] dark:border-[#2a3342] bg-white dark:bg-[#0e1116] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none resize-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Personal Notes
                  </label>
                  <textarea
                    rows={3}
                    maxLength={LIMITS.NOTES_MAX}
                    value={draft.notes}
                    onChange={(e) => setDraft((p) => ({ ...p, notes: e.target.value }))}
                    placeholder="Bookmarks, thoughts, translation notes..."
                    className="w-full rounded-lg border border-[#d4d9e2] dark:border-[#2a3342] bg-white dark:bg-[#0e1116] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none resize-none"
                  />
                </div>
              </div>

              {formError && <p className="text-xs text-rose-600 dark:text-rose-400">{formError}</p>}
            </form>
          )}
        </div>

        {/* Footer (visible on Manual tab) */}
        {tab === 'manual' && (
          <div className="flex items-center justify-end gap-2.5 border-t border-[#eceef2] dark:border-[#1e2430] px-6 py-3.5 bg-[#f8f9fb] dark:bg-[#12161d]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-[#d4d9e2] dark:border-[#2a3342] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1e2430] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="title-manual-form"
              disabled={saving}
              className="px-5 py-2 text-xs font-medium rounded-lg ks-accent-bg disabled:opacity-50 transition-colors cursor-pointer"
            >
              {saving ? 'Saving...' : existingItem ? 'Save Changes' : 'Add to Library'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
