import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Globe,
  Link2,
  Loader2,
  Plus,
  Search,
  Shuffle,
  SlidersHorizontal,
} from 'lucide-react';
import {
  getMediaTypeLabel,
  getStatusColorClass,
  getStatusLabel,
  getUnitShort,
  MEDIA_TYPES,
  type MediaItem,
  type MediaItemDraft,
  type MediaType,
  type MetadataSearchResult,
  type ShowcaseItem,
} from '../types/media';
import { CoverImage } from './CoverImage';
import { CategoryShowcaseCard, SlidingShowcase } from './SlidingShowcase';
import { WebnovelDirectoriesPanel } from './WebnovelDirectoriesPanel';
import { useShowcasePool } from '../lib/showcasePool';

type SearchMode = 'both' | 'library' | 'web' | 'scrape';

interface SearchSectionProps {
  items: MediaItem[];
  showcase?: {
    byType: Record<MediaType, ShowcaseItem[]>;
    mixedAll: ShowcaseItem[];
    pickByType: Record<MediaType, ShowcaseItem>;
    reshuffle: () => void;
    hasLiveCovers: boolean;
  };
  initialQuery?: string;
  initialMediaType?: MediaType | 'all';
  searchNonce?: number;
  onSelectLibraryItem: (item: MediaItem) => void;
  onQuickAdd: (res: MetadataSearchResult) => Promise<void>;
  onCustomizeAdd: (draft: Partial<MediaItemDraft>) => void;
}

const QUICK_SUGGESTIONS: { label: string; type: MediaType | 'all' }[] = [
  { label: 'Shadow Slave', type: 'webnovel' },
  { label: 'Martial World', type: 'webnovel' },
  { label: 'Solo Leveling', type: 'manhwa' },
  { label: 'Omniscient Reader', type: 'manhwa' },
  { label: 'Magic Emperor', type: 'manhua' },
  { label: 'Vagabond', type: 'manga' },
  { label: 'Frieren', type: 'anime' },
  { label: 'Elden Ring', type: 'game' },
  { label: 'Dune', type: 'novel' },
];

function normalizeTitle(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9\u3000-\u9fff\uac00-\ud7af]+/g, ' ').trim();
}

export const SearchSection: React.FC<SearchSectionProps> = ({
  items,
  showcase: externalShowcase,
  initialQuery,
  initialMediaType,
  searchNonce,
  onSelectLibraryItem,
  onQuickAdd,
  onCustomizeAdd,
}) => {
  const localShowcase = useShowcasePool(items);
  const showcase = externalShowcase ?? localShowcase;

  const [mode, setMode] = useState<SearchMode>('both');
  const [queryText, setQueryText] = useState(initialQuery || '');
  const [mediaType, setMediaType] = useState<MediaType | 'all'>(initialMediaType || 'all');

  const [webLoading, setWebLoading] = useState(false);
  const [webError, setWebError] = useState('');
  const [webResults, setWebResults] = useState<MetadataSearchResult[]>([]);
  const [lastSearchedQuery, setLastSearchedQuery] = useState('');
  const [addingKey, setAddingKey] = useState<string | null>(null);

  // URL scraper state
  const [scrapeUrl, setScrapeUrl] = useState('');
  const [scraping, setScraping] = useState(false);
  const [scrapeError, setScrapeError] = useState('');
  const [scrapedResult, setScrapedResult] = useState<MetadataSearchResult | null>(null);

  // Fast lookup map for duplicate detection against saved library
  const savedByNormalizedTitle = useMemo(() => {
    const map = new Map<string, MediaItem>();
    for (const item of items) {
      const k1 = normalizeTitle(item.title);
      if (k1) map.set(k1, item);
      if (item.altTitle) {
        const k2 = normalizeTitle(item.altTitle);
        if (k2) map.set(k2, item);
      }
    }
    return map;
  }, [items]);

  const findExistingMatch = (res: MetadataSearchResult): MediaItem | undefined => {
    const k1 = normalizeTitle(res.title);
    if (k1 && savedByNormalizedTitle.has(k1)) return savedByNormalizedTitle.get(k1);
    if (res.altTitle) {
      const k2 = normalizeTitle(res.altTitle);
      if (k2 && savedByNormalizedTitle.has(k2)) return savedByNormalizedTitle.get(k2);
    }
    return undefined;
  };

  // Instant search across already-stored titles in the user's library
  const libraryMatches = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return items
      .filter((item) => {
        if (mediaType !== 'all' && item.mediaType !== mediaType) return false;
        if (!q) return false;
        const hay = `${item.title} ${item.altTitle} ${item.creator} ${item.tags.join(' ')} ${item.mediaType} ${item.notes}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 12);
  }, [items, queryText, mediaType]);

  const runWebSearch = async (qRaw: string, tFilter: MediaType | 'all') => {
    const q = qRaw.trim();
    if (q.length < 2) {
      setWebError('Enter at least 2 characters to search online sources.');
      return;
    }
    setWebLoading(true);
    setWebError('');
    setLastSearchedQuery(q);
    try {
      const params = new URLSearchParams({ q, type: tFilter });
      const res = await fetch(`/api/metadata/search?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not search online databases.');
      setWebResults(Array.isArray(data?.results) ? data.results : []);
    } catch (err) {
      setWebResults([]);
      setWebError(err instanceof Error ? err.message : 'Unable to reach metadata sources.');
    } finally {
      setWebLoading(false);
    }
  };

  useEffect(() => {
    if (!searchNonce) return;
    const nextType = initialMediaType || 'all';
    const nextQuery = (initialQuery || '').trim();
    setMode('both');
    setMediaType(nextType);
    if (nextQuery.length >= 2) {
      setQueryText(nextQuery);
      void runWebSearch(nextQuery, nextType);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchNonce]);

  const handleSubmitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'library') return;
    void runWebSearch(queryText, mediaType);
  };

  const handleScrape = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = scrapeUrl.trim();
    if (!raw) {
      setScrapeError('Paste a webpage URL first.');
      return;
    }
    setScraping(true);
    setScrapeError('');
    setScrapedResult(null);
    try {
      const res = await fetch('/api/metadata/scrape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: raw }),
      });
      const data = await res.json();
      if (!res.ok || !data?.result) {
        throw new Error(data?.error || 'No metadata could be extracted from that URL.');
      }
      setScrapedResult(data.result as MetadataSearchResult);
    } catch (err) {
      setScrapeError(err instanceof Error ? err.message : 'Failed to scrape URL.');
    } finally {
      setScraping(false);
    }
  };

  const handleQuickAddClick = async (result: MetadataSearchResult, key: string) => {
    setAddingKey(key);
    try {
      await onQuickAdd(result);
    } finally {
      setAddingKey(null);
    }
  };

  const renderWebCard = (res: MetadataSearchResult, key: string) => {
    const existing = findExistingMatch(res);
    const isAdding = addingKey === key;

    return (
      <div
        key={key}
        className="flex gap-3.5 rounded-lg border ks-border ks-surface p-3 transition-colors hover:border-[var(--ks-accent)]/60"
      >
        <div className="w-20 aspect-[3/4] shrink-0 rounded-md overflow-hidden border border-[#e2e5eb] dark:border-[#262f3d] bg-[#12161e]">
          <CoverImage
            src={res.coverUrl}
            alt={res.title}
            mediaType={res.mediaType}
            className="w-full h-full"
          />
        </div>
        <div className="min-w-0 flex-1 flex flex-col">
          <div className="flex items-start justify-between gap-2">
            <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug line-clamp-2">
              {res.title}
            </h4>
            {res.externalScore !== null && (
              <span className="font-mono-num text-xs font-medium text-amber-600 dark:text-amber-400 shrink-0">
                {res.externalScore.toFixed(1)}
              </span>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11.5px] text-slate-500 dark:text-slate-400">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              {getMediaTypeLabel(res.mediaType)}
            </span>
            <span aria-hidden="true">·</span>
            <span>{res.sourceProvider}</span>
            {res.releaseYear && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">{res.releaseYear}</span>
              </>
            )}
            {res.progressTotal && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">
                  {res.progressTotal} {getUnitShort(res.progressUnit)}
                </span>
              </>
            )}
          </div>
          {res.creator && (
            <p className="text-[11.5px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {res.creator}
            </p>
          )}
          {res.synopsis && (
            <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mt-1.5 leading-relaxed">
              {res.synopsis}
            </p>
          )}
          {res.tags.length > 0 && (
            <p className="text-[11px] text-slate-500 dark:text-slate-500 truncate mt-1.5">
              {res.tags.slice(0, 4).join(' · ')}
            </p>
          )}

          <div className="mt-auto pt-2.5 flex flex-wrap items-center gap-2">
            {existing ? (
              <button
                type="button"
                onClick={() => onSelectLibraryItem(existing)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-emerald-500/40 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Check className="w-3.5 h-3.5" />
                In Library · Open
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={isAdding}
                  onClick={() => void handleQuickAddClick(res, key)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md ks-accent-bg disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {isAdding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                  Add to Library
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onCustomizeAdd({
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
                      tags: res.tags,
                      rating: res.externalScore,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#d4d9e2] dark:border-[#2a3342] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1e2430] transition-colors cursor-pointer whitespace-nowrap"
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
  };

  const heroShowcaseItems = useMemo(() => {
    if (mediaType === 'all') return showcase.mixedAll;
    const catPool = showcase.byType[mediaType];
    return catPool && catPool.length > 0 ? catPool : showcase.mixedAll;
  }, [mediaType, showcase.byType, showcase.mixedAll]);

  const countsByType = useMemo(() => {
    const map: Partial<Record<MediaType, number>> = {};
    for (const item of items) {
      map[item.mediaType] = (map[item.mediaType] ?? 0) + 1;
    }
    return map;
  }, [items]);

  const handleSelectShowcaseItem = (entry: ShowcaseItem) => {
    // Always keep the displayed title and the searched query 1-to-1
    if (entry.isLocal) {
      setMediaType(entry.mediaType);
      setQueryText('');
      setWebResults([]);
      setLastSearchedQuery('');
      setWebError('');
      return;
    }

    const existing = savedByNormalizedTitle.get(normalizeTitle(entry.title));
    if (existing) {
      onSelectLibraryItem(existing);
      return;
    }

    setMode('both');
    setMediaType(entry.mediaType);
    setQueryText(entry.title);
    void runWebSearch(entry.title, entry.mediaType);
  };

  return (
    <div className="max-w-6xl space-y-6">
      {/* Intro + Right-Side Sliding Cover Showcase */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(360px,500px)] gap-5 items-stretch pb-5 border-b border-[#e2e5eb] dark:border-[#1e2430]">
        <div className="flex flex-col justify-between gap-4 min-w-0">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
              Search Existing & Online Titles
            </h2>
            <p className="text-xs sm:text-[13px] text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed max-w-xl">
              Search your library and public catalogs (AniList, MangaDex, Wuxiaworld, RanobeDB, MyAnimeList, Steam, Open Library, Wikipedia) including webcomics & webnovels, or scrape any URL.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#eef0f4] dark:bg-[#151a23] border border-[#e2e5eb] dark:border-[#222936] shrink-0">
              {[
                { id: 'both' as SearchMode, label: 'All' },
                { id: 'library' as SearchMode, label: 'My Library' },
                { id: 'web' as SearchMode, label: 'Online' },
                { id: 'scrape' as SearchMode, label: 'URL Scrape' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    mode === m.id
                      ? 'bg-white dark:bg-[#232b3a] text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={showcase.reshuffle}
              title="Randomize covers across search and all categories"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border ks-border ks-surface ks-muted hover:ks-text transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Shuffle Covers
            </button>
          </div>
        </div>

        {/* Right-side animated sliding cover deck */}
        <SlidingShowcase
          items={heroShowcaseItems}
          variant="hero"
          autoIntervalMs={3800}
          label={mediaType === 'all' ? 'Featured' : getMediaTypeLabel(mediaType)}
          onSelect={handleSelectShowcaseItem}
          onShuffle={showcase.reshuffle}
        />
      </div>

      {/* Search Bar or URL Scrape Bar */}
      {mode === 'scrape' ? (
        <div className="space-y-4">
          <form onSubmit={handleScrape} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Link2 className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="url"
                value={scrapeUrl}
                onChange={(e) => setScrapeUrl(e.target.value)}
                placeholder="Paste a link from Wuxiaworld, RanobeDB, AniList, MangaDex, MyAnimeList, Steam, Wikipedia..."
                autoFocus
                className="w-full rounded-lg border border-[#d4d9e2] dark:border-[#2a3342] bg-white dark:bg-[#151921] pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={scraping}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg ks-accent-bg disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {scraping ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe className="w-4 h-4" />}
              Fetch Metadata
            </button>
          </form>

          {scrapeError && (
            <p className="text-xs text-rose-600 dark:text-rose-400">{scrapeError}</p>
          )}

          {scrapedResult && (
            <div className="space-y-2">
              <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Extracted Result
              </h3>
              <div className="max-w-2xl">
                {renderWebCard(scrapedResult, `scrape-${scrapedResult.sourceUrl || scrapedResult.title}`)}
              </div>
            </div>
          )}

          {!scrapedResult && !scraping && (
            <div className="rounded-lg border border-dashed border-[#d4d9e2] dark:border-[#2a3342] p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              Direct API support for <strong>Wuxiaworld</strong>, <strong>RanobeDB</strong>, <strong>MangaDex</strong>, <strong>Wikipedia</strong>, <strong>AniList</strong>, <strong>MyAnimeList</strong>, and <strong>Steam</strong> URLs — plus OpenGraph & JSON-LD extraction for public webpages.
            </div>
          )}

          <WebnovelDirectoriesPanel
            compact
            onSearchInApp={(q) => {
              const targetQ = q || 'Shadow Slave';
              setMode('both');
              setMediaType('webnovel');
              setQueryText(targetQ);
              void runWebSearch(targetQ, 'webnovel');
            }}
          />
        </div>
      ) : (
        <div className="space-y-4">
          <form onSubmit={handleSubmitSearch} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder={
                  mode === 'library'
                    ? 'Search titles already saved in your library...'
                    : 'Search by title, creator, or tag (press Enter to search online)...'
                }
                autoFocus
                className="w-full rounded-lg border border-[#d4d9e2] dark:border-[#2a3342] bg-white dark:bg-[#151921] pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
              />
            </div>
            {mode !== 'library' && (
              <button
                type="submit"
                disabled={webLoading}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg ks-accent-bg disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {webLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe className="w-4 h-4" />}
                Search Online
              </button>
            )}
          </form>

          {/* Format filter buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setMediaType('all');
                if (mode !== 'library' && lastSearchedQuery && queryText.trim().length >= 2) {
                  void runWebSearch(queryText, 'all');
                }
              }}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                mediaType === 'all'
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-[#1c222d]'
              }`}
            >
              All Formats
            </button>
            {MEDIA_TYPES.map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => {
                  setMediaType(m.key);
                  if (mode !== 'library' && lastSearchedQuery && queryText.trim().length >= 2) {
                    void runWebSearch(queryText, m.key);
                  }
                }}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  mediaType === m.key
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-[#1c222d]'
                }`}
              >
                {m.plural}
              </button>
            ))}
          </div>

          {webError && mode !== 'library' && (
            <p className="text-xs text-rose-600 dark:text-rose-400">{webError}</p>
          )}

          {/* Browse by Category visual cards + Quick suggestions when idle */}
          {!queryText.trim() && webResults.length === 0 && !webLoading && (
            <div className="space-y-5">
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Browse by Category
                    </h3>
                    <p className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Each category displays randomized covers matching its format — click any card to explore.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={showcase.reshuffle}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border ks-border ks-surface ks-muted hover:ks-text transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Shuffle className="w-3 h-3" />
                    Randomize
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                  {MEDIA_TYPES.map((m, idx) => (
                    <CategoryShowcaseCard
                      key={m.key}
                      mediaType={m.key}
                      label={m.plural}
                      items={showcase.byType[m.key]}
                      count={countsByType[m.key]}
                      active={mediaType === m.key}
                      delaySeed={idx + 1}
                      onClick={(activeEntry) => {
                        const target = activeEntry ?? showcase.byType[m.key][0];
                        if (target && !target.isLocal) {
                          setMediaType(m.key);
                          setQueryText(target.title);
                          if (mode !== 'library') {
                            void runWebSearch(target.title, m.key);
                          }
                        } else {
                          // Offline curated card: filter cleanly to this category without mismatching titles
                          setMediaType(m.key);
                          setQueryText('');
                          setWebResults([]);
                          setLastSearchedQuery('');
                          setWebError('');
                        }
                      }}
                    />
                  ))}
                </div>
              </section>

              <div className="rounded-xl border border-[#e2e5eb] dark:border-[#222936] bg-white dark:bg-[#151921] p-5 space-y-3">
                <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Try looking up a title
                </p>
                <div className="flex flex-wrap gap-2">
                  {QUICK_SUGGESTIONS.map((s) => {
                    const thumb =
                      s.type === 'all' ? showcase.mixedAll[0] : showcase.pickByType[s.type];
                    return (
                      <button
                        key={s.label}
                        type="button"
                        onClick={() => {
                          setQueryText(s.label);
                          setMediaType(s.type);
                          if (mode !== 'library') {
                            void runWebSearch(s.label, s.type);
                          }
                        }}
                        className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1.5 text-xs rounded-lg border border-[#e2e5eb] dark:border-[#262f3d] text-slate-700 dark:text-slate-300 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                      >
                        {thumb && (
                          <div className="w-5 h-7 rounded-sm overflow-hidden shrink-0 border border-black/10 dark:border-white/10">
                            <CoverImage
                              src={thumb.coverUrl}
                              fallbackSrc={thumb.fallbackCoverUrl}
                              alt=""
                              mediaType={s.type === 'all' ? 'manhwa' : s.type}
                              className="w-full h-full"
                            />
                          </div>
                        )}
                        <span>{s.label}</span>
                        <span className="text-[11px] text-slate-400">
                          {s.type === 'all' ? 'Web Novel / Comic' : getMediaTypeLabel(s.type)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Section A: Matches already inside your Library */}
          {(mode === 'both' || mode === 'library') && queryText.trim().length > 0 && (
            <section className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  In Your Library
                  <span className="ml-2 font-mono-num text-xs font-normal text-slate-500">
                    {libraryMatches.length}
                  </span>
                </h3>
              </div>

              {libraryMatches.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-3 border-b border-[#eceef2] dark:border-[#1e2430]">
                  No saved titles match “{queryText}”.
                  {mode === 'both' && !lastSearchedQuery && ' Press Enter or click Search Online to look it up.'}
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pb-4 border-b border-[#eceef2] dark:border-[#1e2430]">
                  {libraryMatches.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectLibraryItem(item)}
                      className="flex gap-3 p-2.5 rounded-lg border border-[#e2e5eb] dark:border-[#222936] bg-white dark:bg-[#151921] hover:border-blue-500 text-left transition-colors cursor-pointer"
                    >
                      <div className="w-12 h-16 rounded overflow-hidden shrink-0 border border-[#e2e5eb] dark:border-[#262f3d]">
                        <CoverImage
                          src={item.coverUrl}
                          alt={item.title}
                          mediaType={item.mediaType}
                          className="w-full h-full"
                        />
                      </div>
                      <div className="min-w-0 flex-1 flex flex-col">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {item.title}
                        </p>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          <span>{getMediaTypeLabel(item.mediaType)}</span>
                          <span aria-hidden="true">·</span>
                          <span className={getStatusColorClass(item.status)}>
                            {getStatusLabel(item.status, item.mediaType)}
                          </span>
                        </div>
                        <p className="mt-auto font-mono-num text-[11px] text-slate-600 dark:text-slate-300">
                          {item.progressCurrent}
                          {item.progressTotal ? ` / ${item.progressTotal}` : ''} {getUnitShort(item.progressUnit)}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Section B: Online Catalog Results */}
          {(mode === 'both' || mode === 'web') && (
            <section className="space-y-3 pt-1">
              {(webLoading || lastSearchedQuery) && (
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Online Catalog Results
                    {!webLoading && (
                      <span className="ml-2 font-mono-num text-xs font-normal text-slate-500">
                        {webResults.length}
                      </span>
                    )}
                  </h3>
                  {lastSearchedQuery && (
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      AniList · Wuxiaworld · RanobeDB · MangaDex · Wikipedia · Steam · Open Library
                    </span>
                  )}
                </div>
              )}

              {webLoading ? (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  {[0, 1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="flex gap-3 p-3 rounded-lg border border-[#e2e5eb] dark:border-[#222936] bg-white dark:bg-[#151921] animate-pulse"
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
              ) : webResults.length > 0 ? (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  {webResults.map((res, idx) =>
                    renderWebCard(res, `${res.sourceProvider}-${res.title}-${idx}`)
                  )}
                </div>
              ) : webError ? null : lastSearchedQuery ? (
                <div className="py-10 text-center rounded-lg border border-dashed border-[#d4d9e2] dark:border-[#2a3342]">
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    No online results found for “{lastSearchedQuery}”.
                  </p>
                  <button
                    type="button"
                    onClick={() => onCustomizeAdd({ title: lastSearchedQuery, mediaType: mediaType === 'all' ? 'manhwa' : mediaType })}
                    className="mt-3 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Add it manually instead
                  </button>
                </div>
              ) : null}
            </section>
          )}

          {mediaType === 'webnovel' && mode !== 'library' && (
            <WebnovelDirectoriesPanel
              compact
              initialQuery={queryText}
              onSearchInApp={(q) => {
                const targetQ = q || queryText.trim() || 'Shadow Slave';
                setQueryText(targetQ);
                setMediaType('webnovel');
                void runWebSearch(targetQ, 'webnovel');
              }}
            />
          )}
        </div>
      )}
    </div>
  );
};
