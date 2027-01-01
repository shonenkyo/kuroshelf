import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookMarked,
  BookOpen,
  Download,
  FolderPlus,
  Gamepad2,
  LayoutGrid,
  Library,
  List,
  Menu,
  Moon,
  Palette,
  Pencil,
  PlayCircle,
  Plus,
  Rows3,
  ScrollText,
  Search,
  Sparkles,
  Star,
  Sun,
  Tv,
  Upload,
  X,
} from 'lucide-react';
import {
  loadLocalCategories,
  loadLocalItems,
  makeLocalId,
  saveLocalCategories,
  saveLocalItems,
} from '../lib/localLibrary';
import { SAMPLE_LIBRARY_ITEMS } from '../lib/seedSamples';
import {
  exportItemsToCsv,
  exportItemsToJson,
  sanitizeCategoryInput,
  sanitizeMediaDraft,
  triggerFileDownload,
} from '../lib/validation';
import {
  CATEGORY_COLORS,
  getDefaultUnit,
  getProgressPercent,
  getUnitShort,
  LIMITS,
  MEDIA_TYPES,
  STATUS_OPTIONS,
  type Category,
  type CategoryColorKey,
  type MediaItem,
  type MediaItemDraft,
  type MediaStatus,
  type MediaType,
  type MetadataSearchResult,
  type ThemePreference,
} from '../types/media';
import { PWAInstallButton } from './PWAInstallButton';
import { UpdateSidebarControl, UpdateToast, useDesktopAutoUpdate } from './UpdateBanner';
import { TitleCard } from './TitleCard';
import { TitleTableRow } from './TitleTableRow';
import { CoverImage } from './CoverImage';
import { CategoryShowcaseCard, SlidingShowcase } from './SlidingShowcase';
import { useShowcasePool } from '../lib/showcasePool';

const CategoryModal = lazy(() => import('./CategoryModal').then((m) => ({ default: m.CategoryModal })));
const DetailDrawer = lazy(() => import('./DetailDrawer').then((m) => ({ default: m.DetailDrawer })));
const SearchSection = lazy(() => import('./SearchSection').then((m) => ({ default: m.SearchSection })));
const StatsView = lazy(() => import('./StatsView').then((m) => ({ default: m.StatsView })));
const TitleModal = lazy(() => import('./TitleModal').then((m) => ({ default: m.TitleModal })));
const ReadWatchSection = lazy(() => import('./ReadWatchSection').then((m) => ({ default: m.ReadWatchSection })));
const RecommendationsSection = lazy(() =>
  import('./RecommendationsSection').then((m) => ({ default: m.RecommendationsSection }))
);
const WebnovelDirectoriesPanel = lazy(() =>
  import('./WebnovelDirectoriesPanel').then((m) => ({ default: m.WebnovelDirectoriesPanel }))
);

type NavView =
  | { kind: 'all' }
  | { kind: 'search' }
  | { kind: 'recs' }
  | { kind: 'readwatch' }
  | { kind: 'active' }
  | { kind: 'favorites' }
  | { kind: 'stats' }
  | { kind: 'type'; type: MediaType }
  | { kind: 'category'; categoryId: string };

type SortKey = 'updated' | 'title' | 'rating' | 'progress' | 'year';

interface LibraryWorkspaceProps {
  theme: ThemePreference;
  activeThemeName: string;
  activeThemeAccent: string;
  onToggleTheme: () => void;
  onOpenThemes: () => void;
}

function getFormatIcon(type: MediaType) {
  const cls = 'w-4 h-4 shrink-0';
  switch (type) {
    case 'anime':
      return <Tv className={cls} />;
    case 'game':
      return <Gamepad2 className={cls} />;
    case 'novel':
      return <BookOpen className={cls} />;
    case 'manhua':
      return <ScrollText className={cls} />;
    case 'webcomic':
      return <ScrollText className={cls} />;
    case 'webnovel':
      return <BookMarked className={cls} />;
    default:
      return <Library className={cls} />;
  }
}

export const LibraryWorkspace: React.FC<LibraryWorkspaceProps> = ({
  theme,
  activeThemeName,
  activeThemeAccent,
  onToggleTheme,
  onOpenThemes,
}) => {
  const [items, setItems] = useState<MediaItem[]>(() => loadLocalItems());
  const [categories, setCategories] = useState<Category[]>(() => loadLocalCategories());
  const [seeding, setSeeding] = useState(false);

  const [navView, setNavView] = useState<NavView>({ kind: 'all' });
  const [statusFilter, setStatusFilter] = useState<MediaStatus | 'all'>('all');
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [searchText, setSearchText] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('updated');
  const [layout, setLayout] = useState<'shelves' | 'grid' | 'table'>('shelves');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [titleModalState, setTitleModalState] = useState<{
    open: boolean;
    editing: MediaItem | null;
    initialTab?: 'search' | 'scrape' | 'manual';
    defaultType?: MediaType;
    prefillDraft?: Partial<MediaItemDraft> | null;
  }>({ open: false, editing: null });
  const [categoryModalState, setCategoryModalState] = useState<{
    open: boolean;
    editing: Category | null;
  }>({ open: false, editing: null });

  const [notice, setNotice] = useState<string | null>(null);
  const [searchSeed, setSearchSeed] = useState<{ query: string; type: MediaType | 'all'; nonce: number } | null>(null);
  const [recsSeed, setRecsSeed] = useState<{ type: MediaType | 'all'; nonce: number } | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const desktopUpdate = useDesktopAutoUpdate();
  const showcase = useShowcasePool(items);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((curr) => (curr === msg ? null : curr)), 2400);
  };

  // Keyboard shortcut Ctrl+K or '/' to focus search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const selectedItem = useMemo(
    () => items.find((i) => i.id === selectedItemId) ?? null,
    [items, selectedItemId]
  );

  // Counts for sidebar navigation
  const counts = useMemo(() => {
    const byType: Record<MediaType, number> = {
      anime: 0,
      manga: 0,
      manhwa: 0,
      manhua: 0,
      webcomic: 0,
      webnovel: 0,
      novel: 0,
      game: 0,
    };
    const byCategory: Record<string, number> = {};
    const tagMap = new Map<string, number>();
    let active = 0;
    let completed = 0;
    let favorites = 0;

    for (const item of items) {
      byType[item.mediaType] = (byType[item.mediaType] ?? 0) + 1;
      if (item.status === 'consuming') active += 1;
      if (item.status === 'completed') completed += 1;
      if (item.isFavorite) favorites += 1;
      for (const cid of item.categoryIds) {
        byCategory[cid] = (byCategory[cid] ?? 0) + 1;
      }
      for (const t of item.tags) {
        tagMap.set(t, (tagMap.get(t) ?? 0) + 1);
      }
    }

    const topTags = [...tagMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 14);
    const populatedTypes = MEDIA_TYPES.filter((m) => byType[m.key] > 0);
    return { total: items.length, active, completed, favorites, byType, populatedTypes, byCategory, topTags };
  }, [items]);

  // If user removes the last item from a type category, return cleanly to My Library
  useEffect(() => {
    if (navView.kind === 'type' && counts.byType[navView.type] === 0) {
      setNavView({ kind: 'all' });
    }
  }, [navView, counts.byType]);

  // Filtered & sorted list
  const visibleItems = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const list = items.filter((item) => {
      if (navView.kind === 'active' && item.status !== 'consuming') return false;
      if (navView.kind === 'favorites' && !item.isFavorite) return false;
      if (navView.kind === 'type' && item.mediaType !== navView.type) return false;
      if (navView.kind === 'category' && !item.categoryIds.includes(navView.categoryId)) return false;

      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (activeTag && !item.tags.some((t) => t.toLowerCase() === activeTag.toLowerCase())) return false;

      if (q) {
        const hay = `${item.title} ${item.altTitle} ${item.creator} ${item.tags.join(' ')} ${item.mediaType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      if (sortBy === 'rating') return (b.rating ?? -1) - (a.rating ?? -1);
      if (sortBy === 'year') return (b.releaseYear ?? 0) - (a.releaseYear ?? 0);
      if (sortBy === 'progress') return getProgressPercent(b) - getProgressPercent(a);
      return (b.updatedAt ?? 0) - (a.updatedAt ?? 0);
    });

    return list;
  }, [items, navView, statusFilter, activeTag, searchText, sortBy]);

  // Local-only CRUD Actions
  const handleSaveItem = async (draft: MediaItemDraft, existingId?: string) => {
    const allowedCatIds = new Set(categories.map((c) => c.id));
    const clean = sanitizeMediaDraft(draft, allowedCatIds);
    if (!clean.title) throw new Error('Title is required.');

    const now = Date.now();
    if (existingId) {
      const next = items.map((item) =>
        item.id === existingId ? { ...item, ...clean, updatedAt: now } : item
      );
      setItems(next);
      saveLocalItems(next);
      flashNotice(`Updated “${clean.title}”`);
    } else {
      const created: MediaItem = {
        id: makeLocalId('item'),
        ...clean,
        createdAt: now,
        updatedAt: now,
      };
      const next = [created, ...items];
      setItems(next);
      saveLocalItems(next);
      flashNotice(`Added “${clean.title}”`);
    }
  };

  const handleQuickUpdate = async (
    itemId: string,
    patch: Partial<Pick<MediaItem, 'progressCurrent' | 'volumeCurrent' | 'status' | 'isFavorite' | 'notes' | 'rating'>>
  ) => {
    const now = Date.now();
    const next = items.map((item) =>
      item.id === itemId ? { ...item, ...patch, updatedAt: now } : item
    );
    setItems(next);
    saveLocalItems(next);
  };

  const handleStepProgress = (item: MediaItem, delta: number) => {
    const nextVal = Math.max(0, Math.min(LIMITS.PROGRESS_MAX, Math.round((item.progressCurrent + delta) * 10) / 10));
    const nextStatus =
      delta > 0 && item.progressTotal && nextVal >= item.progressTotal && item.status !== 'completed'
        ? 'completed'
        : item.status;
    void handleQuickUpdate(item.id, {
      progressCurrent: nextVal,
      status: nextStatus,
    });
  };

  const handleDeleteItem = async (itemId: string) => {
    const next = items.filter((item) => item.id !== itemId);
    setItems(next);
    saveLocalItems(next);
    flashNotice('Title removed from library');
  };

  const handleSaveCategory = async (data: {
    name: string;
    description: string;
    colorKey: CategoryColorKey;
  }) => {
    const clean = sanitizeCategoryInput(data.name, data.description, data.colorKey);
    if (!clean.name) throw new Error('Collection name is required.');

    const editing = categoryModalState.editing;
    const now = Date.now();
    if (editing) {
      const next = categories
        .map((cat) => (cat.id === editing.id ? { ...cat, ...clean, updatedAt: now } : cat))
        .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
      setCategories(next);
      saveLocalCategories(next);
      flashNotice(`Updated “${clean.name}”`);
    } else {
      const created: Category = {
        id: makeLocalId('cat'),
        ...clean,
        sortOrder: categories.length,
        createdAt: now,
        updatedAt: now,
      };
      const next = [...categories, created].sort(
        (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)
      );
      setCategories(next);
      saveLocalCategories(next);
      flashNotice(`Created collection “${clean.name}”`);
    }
  };

  const handleDeleteCategory = async (categoryId: string) => {
    const now = Date.now();
    const nextCats = categories.filter((cat) => cat.id !== categoryId);
    const nextItems = items.map((item) =>
      item.categoryIds.includes(categoryId)
        ? {
            ...item,
            categoryIds: item.categoryIds.filter((id) => id !== categoryId),
            updatedAt: now,
          }
        : item
    );
    setCategories(nextCats);
    saveLocalCategories(nextCats);
    setItems(nextItems);
    saveLocalItems(nextItems);
    if (navView.kind === 'category' && navView.categoryId === categoryId) {
      setNavView({ kind: 'all' });
    }
    flashNotice('Collection deleted');
  };

  const handleLoadSamples = async () => {
    setSeeding(true);
    try {
      const now = Date.now();
      const added: MediaItem[] = SAMPLE_LIBRARY_ITEMS.map((raw) => ({
        id: makeLocalId('item'),
        ...sanitizeMediaDraft(raw),
        createdAt: now,
        updatedAt: now,
      }));
      const next = [...added, ...items];
      setItems(next);
      saveLocalItems(next);
      flashNotice('Loaded 6 sample titles');
    } finally {
      setSeeding(false);
    }
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed)) {
        flashNotice('Import file must be a JSON array of titles');
        return;
      }
      const now = Date.now();
      const imported: MediaItem[] = [];
      for (const row of parsed.slice(0, 200)) {
        const clean = sanitizeMediaDraft(row as Partial<MediaItemDraft>);
        if (!clean.title) continue;
        imported.push({
          id: makeLocalId('item'),
          ...clean,
          categoryIds: [],
          createdAt: now,
          updatedAt: now,
        });
      }
      if (imported.length === 0) {
        flashNotice('No valid titles found in file');
        return;
      }
      const next = [...imported, ...items];
      setItems(next);
      saveLocalItems(next);
      flashNotice(`Imported ${imported.length} titles`);
    } catch {
      flashNotice('Could not parse JSON backup file');
    }
  };

  const handleQuickAddFromSearch = async (res: MetadataSearchResult) => {
    await handleSaveItem({
      title: res.title,
      altTitle: res.altTitle,
      mediaType: res.mediaType,
      status: 'planned',
      progressCurrent: 0,
      progressTotal: res.progressTotal,
      progressUnit: res.progressUnit || getDefaultUnit(res.mediaType),
      volumeCurrent: null,
      volumeTotal: res.volumeTotal,
      rating: res.externalScore,
      releaseYear: res.releaseYear,
      creator: res.creator,
      coverUrl: res.coverUrl,
      sourceUrl: res.sourceUrl,
      sourceProvider: res.sourceProvider,
      synopsis: res.synopsis,
      notes: '',
      tags: res.tags,
      categoryIds: [],
      isFavorite: false,
    });
  };

  const currentHeading = useMemo(() => {
    if (navView.kind === 'all') return 'My Library';
    if (navView.kind === 'search') return 'Search Titles';
    if (navView.kind === 'recs') return 'For You';
    if (navView.kind === 'readwatch') return 'Read & Watch';
    if (navView.kind === 'active') return 'In Progress';
    if (navView.kind === 'favorites') return 'Favorites';
    if (navView.kind === 'stats') return 'Library Stats';
    if (navView.kind === 'type') {
      return MEDIA_TYPES.find((m) => m.key === navView.type)?.plural ?? 'Titles';
    }
    return categories.find((c) => c.id === navView.categoryId)?.name ?? 'Collection';
  }, [navView, categories]);

  const activeCategoryStats = useMemo(() => {
    if (navView.kind !== 'type') return null;
    const typeItems = items.filter((i) => i.mediaType === navView.type);
    const active = typeItems.filter((i) => i.status === 'consuming').length;
    const completed = typeItems.filter((i) => i.status === 'completed').length;
    const planned = typeItems.filter((i) => i.status === 'planned').length;
    const totalProgress = typeItems.reduce((sum, i) => sum + i.progressCurrent, 0);
    const unit = getUnitShort(getDefaultUnit(navView.type));
    return { total: typeItems.length, active, completed, planned, totalProgress, unit };
  }, [items, navView]);

  const activeCategoryObj =
    navView.kind === 'category'
      ? categories.find((c) => c.id === navView.categoryId) ?? null
      : null;

  const isSpecialView =
    navView.kind === 'stats' ||
    navView.kind === 'search' ||
    navView.kind === 'recs' ||
    navView.kind === 'readwatch';

  const selectNav = (next: NavView) => {
    setNavView(next);
    setSidebarOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col ks-sidebar border-r ks-border">
      {/* Brand */}
      <div className="flex items-center justify-between px-4 py-4 border-b ks-border">
        <span className="font-display text-base font-bold tracking-tight ks-text whitespace-nowrap">
          KuroShelf
        </span>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 dark:hover:bg-[#1c222d] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Nav sections */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
        {/* Main Sections: Library & Search */}
        <div>
          <p className="px-2.5 mb-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-500">
            Workspace
          </p>
          <div className="space-y-0.5">
            {[
              { view: { kind: 'all' as const }, label: 'My Library', count: counts.total, icon: Library },
              { view: { kind: 'search' as const }, label: 'Search Titles', count: null, icon: Search },
              { view: { kind: 'recs' as const }, label: 'For You', count: null, icon: Sparkles },
              { view: { kind: 'readwatch' as const }, label: 'Read & Watch', count: null, icon: PlayCircle },
              { view: { kind: 'active' as const }, label: 'In Progress', count: counts.active, icon: Plus },
              { view: { kind: 'favorites' as const }, label: 'Favorites', count: counts.favorites, icon: Star },
              { view: { kind: 'stats' as const }, label: 'Stats', count: null, icon: BarChart3 },
            ].map(({ view, label, count, icon: Icon }) => {
              const active = navView.kind === view.kind;
              return (
                <button
                  key={view.kind}
                  type="button"
                  onClick={() => selectNav(view)}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-[#1d2431] text-slate-900 dark:text-slate-100 border border-[#dfe3ea] dark:border-[#2a3342]'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-[#181e28] hover:text-slate-900 dark:hover:text-slate-200 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-blue-600 dark:text-blue-400' : ''}`} />
                    <span className="truncate">{label}</span>
                  </span>
                  {count !== null && (
                    <span className="font-mono-num text-[11px] text-slate-500 dark:text-slate-500">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Auto-created Media Categories (only appear once you add a title of that type) */}
        {counts.populatedTypes.length > 0 && (
          <div>
            <p className="px-2.5 mb-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-500">
              Categories
            </p>
            <div className="space-y-0.5">
              {counts.populatedTypes.map((m) => {
                const active = navView.kind === 'type' && navView.type === m.key;
                const thumb = showcase.pickByType[m.key];
                return (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => selectNav({ kind: 'type', type: m.key })}
                    className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-[#1d2431] text-slate-900 dark:text-slate-100 border border-[#dfe3ea] dark:border-[#2a3342]'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-[#181e28] hover:text-slate-900 dark:hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      {thumb ? (
                        <span className="w-5 h-6 rounded-sm overflow-hidden shrink-0 border border-black/10 dark:border-white/15 bg-[#12161e]">
                          <CoverImage
                            src={thumb.coverUrl}
                            fallbackSrc={thumb.fallbackCoverUrl}
                            alt=""
                            mediaType={m.key}
                            className="w-full h-full"
                          />
                        </span>
                      ) : (
                        getFormatIcon(m.key)
                      )}
                      <span className="truncate">{m.plural}</span>
                    </span>
                    <span className="font-mono-num text-[11px] text-slate-500">
                      {counts.byType[m.key]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Custom Collections */}
        <div>
          <div className="flex items-center justify-between px-2.5 mb-1.5">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-500">
              Collections
            </span>
            <button
              type="button"
              onClick={() => setCategoryModalState({ open: true, editing: null })}
              aria-label="Create collection"
              className="p-0.5 rounded text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5" />
            </button>
          </div>
          {categories.length === 0 ? (
            <button
              type="button"
              onClick={() => setCategoryModalState({ open: true, editing: null })}
              className="w-full px-2.5 py-1.5 text-left text-xs text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
            >
              + New collection shelf
            </button>
          ) : (
            <div className="space-y-0.5">
              {categories.map((cat) => {
                const active = navView.kind === 'category' && navView.categoryId === cat.id;
                const dotClass = CATEGORY_COLORS.find((c) => c.key === cat.colorKey)?.dot ?? 'bg-blue-500';
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => selectNav({ kind: 'category', categoryId: cat.id })}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-[#1d2431] text-slate-900 dark:text-slate-100 border border-[#dfe3ea] dark:border-[#2a3342]'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-[#181e28] hover:text-slate-900 dark:hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <span className={`h-2 w-2 rounded-full shrink-0 ${dotClass}`} />
                      <span className="truncate">{cat.name}</span>
                    </span>
                    <span className="font-mono-num text-[11px] text-slate-500">
                      {counts.byCategory[cat.id] ?? 0}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Top Tags */}
        {counts.topTags.length > 0 && (
          <div>
            <p className="px-2.5 mb-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-500">
              Tags
            </p>
            <div className="flex flex-wrap gap-1 px-2">
              {counts.topTags.map(([tag, count]) => {
                const active = activeTag?.toLowerCase() === tag.toLowerCase();
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setActiveTag(active ? null : tag)}
                    className={`px-2 py-1 text-[11.5px] rounded-md transition-colors cursor-pointer ${
                      active
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-[#1b222e] hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {tag} <span className="font-mono-num opacity-65">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </nav>

      {/* Bottom Footer Actions */}
      <div className="p-3 border-t ks-border space-y-2">
        <button
          type="button"
          onClick={onOpenThemes}
          className="w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium rounded-lg border ks-border ks-text hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 truncate">
            <Palette className="w-3.5 h-3.5 ks-accent-text shrink-0" />
            <span className="truncate">Theme: {activeThemeName}</span>
          </span>
          <span
            className="h-2.5 w-2.5 rounded-full shrink-0 border border-black/10 dark:border-white/20"
            style={{ backgroundColor: activeThemeAccent }}
          />
        </button>
        <PWAInstallButton />
        <UpdateSidebarControl
          isDesktop={desktopUpdate.isDesktop}
          state={desktopUpdate.state}
          onCheck={() => void desktopUpdate.checkForUpdates()}
          onInstall={() => void desktopUpdate.installUpdate()}
        />
        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="min-w-0">
            <p className="text-xs font-medium ks-text truncate">Local Library</p>
            <p className="text-[10.5px] ks-muted truncate">Saved on this device</p>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle color theme"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-[#1c222d] transition-colors cursor-pointer shrink-0"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden ks-bg ks-text">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[248px] shrink-0 h-full">{sidebarContent}</aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden bg-black/50 backdrop-blur-[1px]"
          onClick={() => setSidebarOpen(false)}
        >
          <aside className="w-[260px] h-full" onClick={(e) => e.stopPropagation()}>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        {/* Top Toolbar */}
        <header className="flex items-center justify-between gap-4 border-b ks-border ks-surface px-4 lg:px-6 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1c222d] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-baseline gap-2.5 min-w-0">
              <h1 className="font-display text-lg font-bold tracking-tight truncate">
                {currentHeading}
              </h1>
              {!isSpecialView && (
                <span className="font-mono-num text-xs text-slate-500 dark:text-slate-400 shrink-0">
                  {visibleItems.length}
                </span>
              )}
              {activeCategoryObj && (
                <button
                  type="button"
                  onClick={() => setCategoryModalState({ open: true, editing: activeCategoryObj })}
                  aria-label="Edit collection"
                  className="p-1 rounded text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer shrink-0"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isSpecialView && (
              <div className="relative hidden sm:block w-56 md:w-64 lg:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Filter library... (/)"
                  className="w-full rounded-lg border border-[#d4d9e2] dark:border-[#283140] bg-[#f8f9fb] dark:bg-[#0e1116] pl-8 pr-7 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                />
                {searchText && (
                  <button
                    type="button"
                    onClick={() => setSearchText('')}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() =>
                setTitleModalState({
                  open: true,
                  editing: null,
                  initialTab: 'manual',
                  defaultType: navView.kind === 'type' ? navView.type : 'manhwa',
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg ks-accent-bg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {navView.kind === 'type'
                ? `Add ${MEDIA_TYPES.find((m) => m.key === navView.type)?.label ?? 'Title'}`
                : 'Add Title'}
            </button>
          </div>
        </header>

        {/* Secondary filter & backup toolbar */}
        {!isSpecialView && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b ks-border ks-sidebar px-4 lg:px-6 py-2">
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === 'all'
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-[#1c222d]'
                }`}
              >
                All
              </button>
              {STATUS_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setStatusFilter(opt.key)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    statusFilter === opt.key
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-[#1c222d]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
              {activeTag && (
                <button
                  type="button"
                  onClick={() => setActiveTag(null)}
                  className="ml-1 inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md bg-blue-600 text-white cursor-pointer whitespace-nowrap"
                >
                  Tag: {activeTag}
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                aria-label="Sort titles"
                className="rounded-md border border-[#d4d9e2] dark:border-[#283140] bg-white dark:bg-[#151921] px-2.5 py-1 text-xs text-slate-700 dark:text-slate-300 focus:border-blue-500 focus:outline-none"
              >
                <option value="updated">Recently Updated</option>
                <option value="title">Title A–Z</option>
                <option value="rating">Highest Rated</option>
                <option value="progress">Progress %</option>
                <option value="year">Release Year</option>
              </select>

              <div className="flex items-center rounded-md border border-[#d4d9e2] dark:border-[#283140] overflow-hidden">
                {navView.kind === 'all' && (
                  <button
                    type="button"
                    onClick={() => setLayout('shelves')}
                    aria-label="Category shelves view"
                    title="Category Shelves"
                    className={`p-1.5 transition-colors cursor-pointer ${
                      layout === 'shelves'
                        ? 'bg-slate-200 dark:bg-[#232b38] text-slate-900 dark:text-slate-100'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <Rows3 className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setLayout('grid')}
                  aria-label="Grid view"
                  title="Grid View"
                  className={`p-1.5 transition-colors cursor-pointer ${
                    layout === 'grid' || (layout === 'shelves' && navView.kind !== 'all')
                      ? 'bg-slate-200 dark:bg-[#232b38] text-slate-900 dark:text-slate-100'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setLayout('table')}
                  aria-label="Table view"
                  title="Table View"
                  className={`p-1.5 transition-colors cursor-pointer ${
                    layout === 'table'
                      ? 'bg-slate-200 dark:bg-[#232b38] text-slate-900 dark:text-slate-100'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                </button>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportJson}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Import JSON backup"
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-[#1c222d] rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                Import
              </button>
              {items.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      triggerFileDownload('kuroshelf-library.csv', exportItemsToCsv(items), 'text/csv;charset=utf-8');
                      flashNotice('Exported CSV backup');
                    }}
                    title="Export CSV"
                    className="hidden md:inline-flex items-center gap-1 px-2.5 py-1 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-[#1c222d] rounded-md transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerFileDownload('kuroshelf-library.json', exportItemsToJson(items), 'application/json');
                      flashNotice('Exported JSON backup');
                    }}
                    title="Export JSON"
                    className="hidden md:inline-flex items-center gap-1 px-2.5 py-1 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-[#1c222d] rounded-md transition-colors cursor-pointer whitespace-nowrap"
                  >
                    JSON
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* Main Scrollable Viewport */}
        <main className="flex-1 overflow-y-auto px-4 lg:px-6 py-5">
          {/* Mobile Search Input */}
          {!isSpecialView && (
            <div className="sm:hidden relative mb-4">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Filter library..."
                className="w-full rounded-lg border border-[#d4d9e2] dark:border-[#283140] bg-white dark:bg-[#151921] pl-8 pr-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>
          )}

          {navView.kind === 'search' ? (
            <Suspense fallback={<div className="py-16 text-center text-xs ks-muted">Loading search…</div>}>
              <SearchSection
                items={items}
                showcase={showcase}
                initialQuery={searchSeed?.query}
                initialMediaType={searchSeed?.type}
                searchNonce={searchSeed?.nonce}
                onSelectLibraryItem={(item) => setSelectedItemId(item.id)}
                onQuickAdd={handleQuickAddFromSearch}
                onCustomizeAdd={(prefill) =>
                  setTitleModalState({
                    open: true,
                    editing: null,
                    initialTab: 'manual',
                    prefillDraft: prefill,
                  })
                }
              />
            </Suspense>
          ) : navView.kind === 'recs' ? (
            <Suspense fallback={<div className="py-16 text-center text-xs ks-muted">Loading recommendations…</div>}>
              <RecommendationsSection
                items={items}
                initialTargetType={recsSeed?.type}
                targetNonce={recsSeed?.nonce}
                onQuickAdd={handleQuickAddFromSearch}
                onCustomizeAdd={(prefill) =>
                  setTitleModalState({
                    open: true,
                    editing: null,
                    initialTab: 'manual',
                    prefillDraft: prefill,
                  })
                }
                onOpenSearch={() => setNavView({ kind: 'search' })}
                onSelectLibraryItem={(item) => setSelectedItemId(item.id)}
              />
            </Suspense>
          ) : navView.kind === 'readwatch' ? (
            <Suspense fallback={<div className="py-16 text-center text-xs ks-muted">Loading Read &amp; Watch…</div>}>
              <ReadWatchSection
                items={items}
                onSelectItem={(item) => setSelectedItemId(item.id)}
              />
            </Suspense>
          ) : navView.kind === 'stats' ? (
            <Suspense fallback={<div className="py-16 text-center text-xs ks-muted">Loading stats…</div>}>
              <StatsView
                items={items}
                onSelectItem={(item) => setSelectedItemId(item.id)}
                onFilterTag={(tag) => {
                  setActiveTag(tag);
                  setNavView({ kind: 'all' });
                }}
              />
            </Suspense>
          ) : (
            <>
              {/* Always show Webnovel Directories inside the dedicated Webnovels section */}
              {navView.kind === 'type' && navView.type === 'webnovel' && (
                <Suspense fallback={null}>
                  <WebnovelDirectoriesPanel
                    onSearchInApp={(q) => {
                      setSearchSeed({ query: q || 'Shadow Slave', type: 'webnovel', nonce: Date.now() });
                      setNavView({ kind: 'search' });
                    }}
                  />
                </Suspense>
              )}

              {items.length === 0 ? (
            <div className="mx-auto max-w-5xl py-10 space-y-10">
              <div className="mx-auto max-w-xl text-center">
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
                  Your library is empty
                </h2>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Every title you store is organized into dedicated sections for Manhwa, Manhua, Manga, Webcomics, Webnovels, Anime, Novels, and Games. Search existing catalogs online, enter manually, or load sample titles to explore.
                </p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setNavView({ kind: 'search' })}
                    className="px-4 py-2 text-xs font-medium rounded-lg ks-accent-bg transition-colors cursor-pointer"
                  >
                    Open Search Section
                  </button>
                  <button
                    type="button"
                    onClick={() => setTitleModalState({ open: true, editing: null, initialTab: 'manual' })}
                    className="px-4 py-2 text-xs font-medium rounded-lg border border-[#d4d9e2] dark:border-[#2a3342] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1c222d] transition-colors cursor-pointer"
                  >
                    Manual Entry
                  </button>
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={handleLoadSamples}
                    className="px-4 py-2 text-xs font-medium rounded-lg border border-[#d4d9e2] dark:border-[#2a3342] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1c222d] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {seeding ? 'Loading...' : 'Load 6 Sample Titles'}
                  </button>
                </div>
              </div>

              {/* Random category showcase cards right on first launch */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold ks-text">
                    Explore Categories
                  </h3>
                  <button
                    type="button"
                    onClick={showcase.reshuffle}
                    className="text-xs font-medium ks-accent-text hover:underline cursor-pointer"
                  >
                    Shuffle covers
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                  {MEDIA_TYPES.map((m, idx) => (
                    <CategoryShowcaseCard
                      key={m.key}
                      mediaType={m.key}
                      label={m.plural}
                      items={showcase.byType[m.key]}
                      delaySeed={idx + 2}
                      onClick={(activeEntry) => {
                        const target = activeEntry ?? showcase.byType[m.key][0];
                        setSearchSeed({
                          query: target && !target.isLocal ? target.title : '',
                          type: m.key,
                          nonce: Date.now(),
                        });
                        setNavView({ kind: 'search' });
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>
          ) : visibleItems.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                No titles in this section match the current filters.
              </p>
              <div className="mt-3 flex items-center justify-center gap-4">
                <button
                  type="button"
                  onClick={() => {
                    setSearchText('');
                    setStatusFilter('all');
                    setActiveTag(null);
                  }}
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Clear filters
                </button>
                <button
                  type="button"
                  onClick={() => setNavView({ kind: 'search' })}
                  className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
                >
                  Search online instead
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Compact overview strip on My Library */}
              {navView.kind === 'all' && !searchText && statusFilter === 'all' && !activeTag && (
                <div className="mb-6 flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#e2e5eb] dark:border-[#1e2430] text-xs">
                  <div className="flex flex-wrap items-center gap-x-8 gap-y-2">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono-num text-base font-semibold text-slate-900 dark:text-slate-100">
                        {counts.total}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">Stored Titles</span>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono-num text-base font-semibold text-blue-600 dark:text-blue-400">
                        {counts.active}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">Active</span>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono-num text-base font-semibold text-emerald-600 dark:text-emerald-400">
                        {counts.completed}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">Completed</span>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono-num text-base font-semibold text-slate-900 dark:text-slate-100">
                        {categories.length}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">Collections</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setNavView({ kind: 'search' })}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
                  >
                    <Search className="w-3.5 h-3.5" />
                    Search & Add Existing Titles
                  </button>
                </div>
              )}

              {/* Dedicated Category Showcase Banner with Random Sliding Covers */}
              {activeCategoryStats && navView.kind === 'type' && (
                <div className="relative mb-6 rounded-xl border ks-border bg-[#10141c] overflow-hidden">
                  {showcase.pickByType[navView.type] && (
                    <div className="pointer-events-none absolute inset-0 overflow-hidden">
                      <CoverImage
                        src={showcase.pickByType[navView.type].coverUrl}
                        fallbackSrc={showcase.pickByType[navView.type].fallbackCoverUrl}
                        alt=""
                        mediaType={navView.type}
                        className="w-full h-full scale-125 opacity-25 blur-2xl"
                      />
                      <div className="absolute inset-0 bg-gradient-to-r from-[#0e1118]/95 via-[#0e1118]/80 to-[#0e1118]/55" />
                    </div>
                  )}

                  <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 sm:p-5">
                    <div className="space-y-2.5 min-w-0">
                      <div className="flex items-center gap-2.5">
                        <span className="p-1.5 rounded-lg bg-white/10 text-white/90 border border-white/10">
                          {getFormatIcon(navView.type)}
                        </span>
                        <div>
                          <h2 className="font-display text-lg font-bold text-white leading-tight">
                            {currentHeading}
                          </h2>
                          <p className="text-[11.5px] text-slate-300/80">
                            Random {currentHeading.toLowerCase()} cover showcase — click any cover to search
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5 text-xs pt-1">
                        <div className="flex items-baseline gap-1.5">
                          <span className="font-mono-num text-base font-semibold text-white">
                            {activeCategoryStats.total}
                          </span>
                          <span className="text-slate-300/75">Saved</span>
                        </div>
                        <div className="flex items-baseline gap-1.5">
                          <span className="font-mono-num text-base font-semibold text-blue-400">
                            {activeCategoryStats.active}
                          </span>
                          <span className="text-slate-300/75">Active</span>
                        </div>
                        <div className="flex items-baseline gap-1.5">
                          <span className="font-mono-num text-base font-semibold text-emerald-400">
                            {activeCategoryStats.completed}
                          </span>
                          <span className="text-slate-300/75">Completed</span>
                        </div>
                        <div className="flex items-baseline gap-1.5">
                          <span className="font-mono-num text-base font-semibold text-white">
                            {Math.round(activeCategoryStats.totalProgress).toLocaleString()}
                          </span>
                          <span className="text-slate-300/75">
                            {activeCategoryStats.unit} logged
                          </span>
                        </div>
                      </div>
                    </div>

                    <SlidingShowcase
                      items={showcase.byType[navView.type]}
                      variant="banner"
                      autoIntervalMs={4200}
                      onShuffle={showcase.reshuffle}
                      onSelect={(entry) => {
                        const existing = items.find(
                          (it) => it.title.toLowerCase() === entry.title.toLowerCase()
                        );
                        if (existing) {
                          setSelectedItemId(existing.id);
                          return;
                        }
                        if (!entry.isLocal) {
                          setSearchSeed({
                            query: entry.title,
                            type: navView.type,
                            nonce: Date.now(),
                          });
                          setNavView({ kind: 'search' });
                        }
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Grouped Category Shelves inside My Library (auto-created per added title type) */}
              {navView.kind === 'all' && layout === 'shelves' ? (
                <div className="space-y-9">
                  {MEDIA_TYPES.map((m, idx) => {
                    const group = visibleItems.filter((i) => i.mediaType === m.key);
                    if (group.length === 0) return null;
                    const totalLogged = group.reduce((sum, i) => sum + i.progressCurrent, 0);
                    return (
                      <section key={m.key} className="space-y-3">
                        <div className="flex items-center justify-between gap-4 pb-2.5 border-b border-[#eceef2] dark:border-[#1e2430]">
                          <div className="flex items-center gap-3 min-w-0">
                            <button
                              type="button"
                              onClick={() => selectNav({ kind: 'type', type: m.key })}
                              title={`Open ${m.plural}`}
                              className="w-10 aspect-[3/4] rounded-md overflow-hidden border ks-border shrink-0 cursor-pointer hover:border-[var(--ks-accent)] transition-colors shadow-xs"
                            >
                              <SlidingShowcase
                                items={showcase.byType[m.key]}
                                variant="card"
                                autoIntervalMs={4400 + ((idx * 617) % 2200)}
                                className="w-full h-full"
                              />
                            </button>
                            <div className="flex items-baseline gap-2.5 min-w-0">
                              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                                {m.plural}
                              </h2>
                              <span className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
                                {group.length}
                              </span>
                              {totalLogged > 0 && (
                                <span className="hidden sm:inline text-xs text-slate-400 dark:text-slate-500">
                                  · {Math.round(totalLogged).toLocaleString()} {getUnitShort(m.defaultUnit)} logged
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setTitleModalState({
                                  open: true,
                                  editing: null,
                                  initialTab: 'manual',
                                  defaultType: m.key,
                                })
                              }
                              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              Add
                            </button>
                            <button
                              type="button"
                              onClick={() => selectNav({ kind: 'type', type: m.key })}
                              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
                            >
                              Open section
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4">
                          {group.slice(0, 6).map((item) => (
                            <TitleCard
                              key={item.id}
                              item={item}
                              onSelect={(it) => setSelectedItemId(it.id)}
                              onStepProgress={handleStepProgress}
                              onToggleFavorite={(it) =>
                                void handleQuickUpdate(it.id, { isFavorite: !it.isFavorite })
                              }
                            />
                          ))}
                        </div>
                      </section>
                    );
                  })}
                </div>
              ) : layout === 'table' ? (
                <div className="overflow-x-auto rounded-lg border border-[#e2e5eb] dark:border-[#222936] bg-white dark:bg-[#151921]">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#e2e5eb] dark:border-[#222936] text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-[#f8f9fb] dark:bg-[#12161d]">
                        <th className="py-2.5 pl-4 pr-3">Title</th>
                        <th className="px-3 py-2.5">Format</th>
                        <th className="px-3 py-2.5">Status</th>
                        <th className="px-3 py-2.5">Progress</th>
                        <th className="px-3 py-2.5 text-right">Rating</th>
                        <th className="px-3 py-2.5 text-right">Year</th>
                        <th className="py-2.5 pl-2 pr-4 text-right">Fav</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleItems.map((item) => (
                        <TitleTableRow
                          key={item.id}
                          item={item}
                          onSelect={(it) => setSelectedItemId(it.id)}
                          onStepProgress={handleStepProgress}
                          onToggleFavorite={(it) => void handleQuickUpdate(it.id, { isFavorite: !it.isFavorite })}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4">
                  {visibleItems.map((item) => (
                    <TitleCard
                      key={item.id}
                      item={item}
                      onSelect={(it) => setSelectedItemId(it.id)}
                      onStepProgress={handleStepProgress}
                      onToggleFavorite={(it) => void handleQuickUpdate(it.id, { isFavorite: !it.isFavorite })}
                    />
                  ))}
                </div>
              )}

              {/* Category-wise Recommendations inside each category section */}
              {navView.kind === 'type' && (
                <Suspense fallback={null}>
                  <RecommendationsSection
                    items={items}
                    lockedType={navView.type}
                    onSeeAll={(t) => {
                      setRecsSeed({ type: t, nonce: Date.now() });
                      setNavView({ kind: 'recs' });
                    }}
                    onQuickAdd={handleQuickAddFromSearch}
                    onCustomizeAdd={(prefill) =>
                      setTitleModalState({
                        open: true,
                        editing: null,
                        initialTab: 'manual',
                        prefillDraft: prefill,
                      })
                    }
                    onOpenSearch={() => setNavView({ kind: 'search' })}
                    onSelectLibraryItem={(item) => setSelectedItemId(item.id)}
                  />
                </Suspense>
              )}
            </>
              )}
            </>
          )}
        </main>
      </div>

      {/* Inspector Drawer */}
      {selectedItem && (
        <Suspense fallback={null}>
          <DetailDrawer
            item={selectedItem}
            categories={categories}
            excludeTitles={items.flatMap((i) => (i.altTitle ? [i.title, i.altTitle] : [i.title]))}
            onQuickAddSimilar={handleQuickAddFromSearch}
            onClose={() => setSelectedItemId(null)}
            onEdit={(item) => setTitleModalState({ open: true, editing: item, initialTab: 'manual' })}
            onDelete={handleDeleteItem}
            onQuickUpdate={handleQuickUpdate}
            onFilterByTag={(tag) => setActiveTag(tag)}
            onFilterByCategory={(catId) => setNavView({ kind: 'category', categoryId: catId })}
          />
        </Suspense>
      )}

      {/* Add / Edit / Search / Scrape Modal */}
      {titleModalState.open && (
        <Suspense fallback={null}>
          <TitleModal
            existingItem={titleModalState.editing}
            categories={categories}
            defaultMediaType={titleModalState.defaultType ?? (navView.kind === 'type' ? navView.type : 'manhwa')}
            initialTab={titleModalState.initialTab}
            prefillDraft={titleModalState.prefillDraft}
            onClose={() => setTitleModalState({ open: false, editing: null, prefillDraft: null })}
            onSave={handleSaveItem}
          />
        </Suspense>
      )}

      {/* Category Modal */}
      {categoryModalState.open && (
        <Suspense fallback={null}>
          <CategoryModal
            existingCategory={categoryModalState.editing}
            onClose={() => setCategoryModalState({ open: false, editing: null })}
            onSave={handleSaveCategory}
            onDelete={handleDeleteCategory}
          />
        </Suspense>
      )}

      {/* Quiet Toast Feedback */}
      {notice && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 rounded-lg border border-[#d4d9e2] dark:border-[#2a3342] bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 px-3.5 py-2 text-xs font-medium shadow-lg"
        >
          {notice}
        </div>
      )}

      {/* Desktop Auto-Update Progress / Restart Notification */}
      <UpdateToast
        isDesktop={desktopUpdate.isDesktop}
        state={desktopUpdate.state}
        onInstall={() => void desktopUpdate.installUpdate()}
      />
    </div>
  );
};
