import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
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
  LogIn,
  LogOut,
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
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  clearLocalItems,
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
import { CategoryModal } from './CategoryModal';
import { DetailDrawer } from './DetailDrawer';
import { PWAInstallButton } from './PWAInstallButton';
import { UpdateSidebarControl, UpdateToast, useDesktopAutoUpdate } from './UpdateBanner';
import { SearchSection } from './SearchSection';
import { StatsView } from './StatsView';
import { TitleCard } from './TitleCard';
import { TitleModal } from './TitleModal';
import { TitleTableRow } from './TitleTableRow';
import { ReadWatchSection } from './ReadWatchSection';
import { RecommendationsSection } from './RecommendationsSection';
import { WebnovelDirectoriesPanel } from './WebnovelDirectoriesPanel';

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
  user: User | null;
  theme: ThemePreference;
  activeThemeName: string;
  activeThemeAccent: string;
  onToggleTheme: () => void;
  onOpenThemes: () => void;
  onSignIn: () => void;
  signingIn: boolean;
  onSignOut: () => void;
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
  user,
  theme,
  activeThemeName,
  activeThemeAccent,
  onToggleTheme,
  onOpenThemes,
  onSignIn,
  signingIn,
  onSignOut,
}) => {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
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
  const [pendingLocalItems, setPendingLocalItems] = useState<MediaItem[]>([]);
  const [migratingLocal, setMigratingLocal] = useState(false);

  const uid = user?.uid ?? null;

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((curr) => (curr === msg ? null : curr)), 2800);
  };

  // Load local library immediately when signed out, or subscribe to Firestore when signed in
  useEffect(() => {
    if (!uid) {
      setItems(loadLocalItems());
      setCategories(loadLocalCategories());
      setPendingLocalItems([]);
      setLoading(false);
      return;
    }

    setPendingLocalItems(loadLocalItems());
    setLoading(true);
    const itemsPath = `users/${uid}/items`;
    const catsPath = `users/${uid}/categories`;

    const itemsQuery = query(
      collection(db, 'users', uid, 'items'),
      where('ownerId', '==', uid),
      limit(500)
    );
    const catsQuery = query(
      collection(db, 'users', uid, 'categories'),
      where('ownerId', '==', uid),
      limit(50)
    );

    const unsubItems = onSnapshot(
      itemsQuery,
      (snap) => {
        const next: MediaItem[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId ?? uid),
            title: String(data.title ?? ''),
            altTitle: String(data.altTitle ?? ''),
            mediaType: data.mediaType ?? 'manhwa',
            status: data.status ?? 'planned',
            progressCurrent: Number(data.progressCurrent ?? 0),
            progressTotal: data.progressTotal ?? null,
            progressUnit: data.progressUnit ?? 'chapters',
            volumeCurrent: data.volumeCurrent ?? null,
            volumeTotal: data.volumeTotal ?? null,
            rating: data.rating ?? null,
            releaseYear: data.releaseYear ?? null,
            creator: String(data.creator ?? ''),
            coverUrl: String(data.coverUrl ?? ''),
            sourceUrl: String(data.sourceUrl ?? ''),
            sourceProvider: String(data.sourceProvider ?? 'Manual'),
            synopsis: String(data.synopsis ?? ''),
            notes: String(data.notes ?? ''),
            tags: Array.isArray(data.tags) ? data.tags : [],
            categoryIds: Array.isArray(data.categoryIds) ? data.categoryIds : [],
            isFavorite: Boolean(data.isFavorite),
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          };
        });
        setItems(next);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.LIST, itemsPath);
      }
    );

    const unsubCats = onSnapshot(
      catsQuery,
      (snap) => {
        const next: Category[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              ownerId: String(data.ownerId ?? uid),
              name: String(data.name ?? ''),
              description: String(data.description ?? ''),
              colorKey: data.colorKey ?? 'blue',
              sortOrder: Number(data.sortOrder ?? 0),
              createdAt: data.createdAt ?? null,
              updatedAt: data.updatedAt ?? null,
            };
          })
          .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
        setCategories(next);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, catsPath);
      }
    );

    return () => {
      unsubItems();
      unsubCats();
    };
  }, [uid]);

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
    if (!loading && navView.kind === 'type' && counts.byType[navView.type] === 0) {
      setNavView({ kind: 'all' });
    }
  }, [loading, navView, counts.byType]);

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
      const aTime = a.updatedAt?.toMillis() ?? 0;
      const bTime = b.updatedAt?.toMillis() ?? 0;
      return bTime - aTime;
    });

    return list;
  }, [items, navView, statusFilter, activeTag, searchText, sortBy]);

  // CRUD Actions (localStorage when signed out, Firestore when signed in)
  const handleSaveItem = async (draft: MediaItemDraft, existingId?: string) => {
    const allowedCatIds = new Set(categories.map((c) => c.id));
    const clean = sanitizeMediaDraft(draft, allowedCatIds);
    if (!clean.title) throw new Error('Title is required.');

    if (!uid) {
      const nowTs = Timestamp.fromMillis(Date.now());
      if (existingId) {
        const next = items.map((item) =>
          item.id === existingId ? { ...item, ...clean, updatedAt: nowTs } : item
        );
        setItems(next);
        saveLocalItems(next);
        flashNotice(`Updated “${clean.title}”`);
      } else {
        const created: MediaItem = {
          id: makeLocalId('item'),
          ownerId: 'local',
          ...clean,
          createdAt: nowTs,
          updatedAt: nowTs,
        };
        const next = [created, ...items];
        setItems(next);
        saveLocalItems(next);
        flashNotice(`Added “${clean.title}”`);
      }
      return;
    }

    if (existingId) {
      const path = `users/${uid}/items/${existingId}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'items', existingId), {
          ...clean,
          updatedAt: serverTimestamp(),
        });
        flashNotice(`Updated “${clean.title}”`);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    } else {
      const newRef = doc(collection(db, 'users', uid, 'items'));
      const path = `users/${uid}/items/${newRef.id}`;
      try {
        await setDoc(newRef, {
          ownerId: uid,
          ...clean,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        flashNotice(`Added “${clean.title}”`);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    }
  };

  const handleQuickUpdate = async (
    itemId: string,
    patch: Partial<Pick<MediaItem, 'progressCurrent' | 'volumeCurrent' | 'status' | 'isFavorite' | 'notes' | 'rating'>>
  ) => {
    if (!uid) {
      const nowTs = Timestamp.fromMillis(Date.now());
      const next = items.map((item) =>
        item.id === itemId ? { ...item, ...patch, updatedAt: nowTs } : item
      );
      setItems(next);
      saveLocalItems(next);
      return;
    }

    const path = `users/${uid}/items/${itemId}`;
    try {
      await updateDoc(doc(db, 'users', uid, 'items', itemId), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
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
    if (!uid) {
      const next = items.filter((item) => item.id !== itemId);
      setItems(next);
      saveLocalItems(next);
      flashNotice('Title removed from library');
      return;
    }

    const path = `users/${uid}/items/${itemId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'items', itemId));
      flashNotice('Title removed from library');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const handleSaveCategory = async (data: {
    name: string;
    description: string;
    colorKey: CategoryColorKey;
  }) => {
    const clean = sanitizeCategoryInput(data.name, data.description, data.colorKey);
    if (!clean.name) throw new Error('Collection name is required.');

    const editing = categoryModalState.editing;
    if (!uid) {
      const nowTs = Timestamp.fromMillis(Date.now());
      if (editing) {
        const next = categories
          .map((cat) => (cat.id === editing.id ? { ...cat, ...clean, updatedAt: nowTs } : cat))
          .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
        setCategories(next);
        saveLocalCategories(next);
        flashNotice(`Updated “${clean.name}”`);
      } else {
        const created: Category = {
          id: makeLocalId('cat'),
          ownerId: 'local',
          ...clean,
          sortOrder: categories.length,
          createdAt: nowTs,
          updatedAt: nowTs,
        };
        const next = [...categories, created].sort(
          (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)
        );
        setCategories(next);
        saveLocalCategories(next);
        flashNotice(`Created collection “${clean.name}”`);
      }
      return;
    }

    if (editing) {
      const path = `users/${uid}/categories/${editing.id}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'categories', editing.id), {
          ...clean,
          updatedAt: serverTimestamp(),
        });
        flashNotice(`Updated “${clean.name}”`);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    } else {
      const newRef = doc(collection(db, 'users', uid, 'categories'));
      const path = `users/${uid}/categories/${newRef.id}`;
      try {
        await setDoc(newRef, {
          ownerId: uid,
          ...clean,
          sortOrder: categories.length,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        flashNotice(`Created collection “${clean.name}”`);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    }
  };

  const handleDeleteCategory = async (categoryId: string) => {
    if (!uid) {
      const nowTs = Timestamp.fromMillis(Date.now());
      const nextCats = categories.filter((cat) => cat.id !== categoryId);
      const nextItems = items.map((item) =>
        item.categoryIds.includes(categoryId)
          ? {
              ...item,
              categoryIds: item.categoryIds.filter((id) => id !== categoryId),
              updatedAt: nowTs,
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
      return;
    }

    const path = `users/${uid}/categories/${categoryId}`;
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'users', uid, 'categories', categoryId));
      for (const item of items) {
        if (item.categoryIds.includes(categoryId)) {
          batch.update(doc(db, 'users', uid, 'items', item.id), {
            categoryIds: item.categoryIds.filter((id) => id !== categoryId),
            updatedAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();
      if (navView.kind === 'category' && navView.categoryId === categoryId) {
        setNavView({ kind: 'all' });
      }
      flashNotice('Collection deleted');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const handleMigrateLocalToCloud = async () => {
    if (!uid || pendingLocalItems.length === 0) return;
    setMigratingLocal(true);
    try {
      const existingTitles = new Set(items.map((i) => i.title.trim().toLowerCase()));
      const toUpload = pendingLocalItems
        .filter((i) => i.title.trim() && !existingTitles.has(i.title.trim().toLowerCase()))
        .slice(0, 50);

      if (toUpload.length > 0) {
        const batch = writeBatch(db);
        for (const row of toUpload) {
          const clean = sanitizeMediaDraft(row);
          if (!clean.title) continue;
          const ref = doc(collection(db, 'users', uid, 'items'));
          batch.set(ref, {
            ownerId: uid,
            ...clean,
            categoryIds: [],
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }
      clearLocalItems();
      setPendingLocalItems([]);
      flashNotice(
        toUpload.length > 0
          ? `Imported ${toUpload.length} local ${toUpload.length === 1 ? 'title' : 'titles'} to cloud`
          : 'Local library is already synced'
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}/items`);
    } finally {
      setMigratingLocal(false);
    }
  };

  const handleLoadSamples = async () => {
    setSeeding(true);
    try {
      if (!uid) {
        const nowTs = Timestamp.fromMillis(Date.now());
        const added: MediaItem[] = SAMPLE_LIBRARY_ITEMS.map((raw) => ({
          id: makeLocalId('item'),
          ownerId: 'local',
          ...sanitizeMediaDraft(raw),
          createdAt: nowTs,
          updatedAt: nowTs,
        }));
        const next = [...added, ...items];
        setItems(next);
        saveLocalItems(next);
        flashNotice('Loaded 6 sample titles');
        return;
      }

      const batch = writeBatch(db);
      for (const raw of SAMPLE_LIBRARY_ITEMS) {
        const clean = sanitizeMediaDraft(raw);
        const ref = doc(collection(db, 'users', uid, 'items'));
        batch.set(ref, {
          ownerId: uid,
          ...clean,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      flashNotice('Loaded 6 sample titles');
    } catch (error) {
      if (uid) {
        handleFirestoreError(error, OperationType.WRITE, `users/${uid}/items`);
      }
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
      const slice = parsed.slice(0, 50);

      if (!uid) {
        const nowTs = Timestamp.fromMillis(Date.now());
        const imported: MediaItem[] = [];
        for (const row of slice) {
          const clean = sanitizeMediaDraft(row as Partial<MediaItemDraft>);
          if (!clean.title) continue;
          imported.push({
            id: makeLocalId('item'),
            ownerId: 'local',
            ...clean,
            categoryIds: [],
            createdAt: nowTs,
            updatedAt: nowTs,
          });
        }
        if (imported.length === 0) {
          flashNotice('No valid titles found in file');
          return;
        }
        const next = [...imported, ...items];
        setItems(next);
        saveLocalItems(next);
        flashNotice(`Imported ${imported.length} titles${parsed.length > 50 ? ' (first 50)' : ''}`);
        return;
      }

      const batch = writeBatch(db);
      let importedCount = 0;
      for (const row of slice) {
        const clean = sanitizeMediaDraft(row as Partial<MediaItemDraft>);
        if (!clean.title) continue;
        const ref = doc(collection(db, 'users', uid, 'items'));
        batch.set(ref, {
          ownerId: uid,
          ...clean,
          categoryIds: [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        importedCount += 1;
      }
      if (importedCount === 0) {
        flashNotice('No valid titles found in file');
        return;
      }
      await batch.commit();
      flashNotice(`Imported ${importedCount} titles${parsed.length > 50 ? ' (first 50)' : ''}`);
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
                return (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => selectNav({ kind: 'type', type: m.key })}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-[#1d2431] text-slate-900 dark:text-slate-100 border border-[#dfe3ea] dark:border-[#2a3342]'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-[#181e28] hover:text-slate-900 dark:hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      {getFormatIcon(m.key)}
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
          {user ? (
            <div className="flex items-center gap-2 min-w-0">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Account'}
                  referrerPolicy="no-referrer"
                  className="h-7 w-7 rounded-full object-cover shrink-0 border border-[#d4d9e2] dark:border-[#2a3342]"
                />
              ) : (
                <div className="h-7 w-7 rounded-full bg-slate-300 dark:bg-[#232b38] flex items-center justify-center text-xs font-semibold shrink-0">
                  {(user.displayName || 'U').charAt(0).toUpperCase()}
                </div>
              )}
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate">
                {user.displayName || 'Collector'}
              </span>
            </div>
          ) : (
            <div className="min-w-0">
              <p className="text-xs font-medium ks-text truncate">Local Library</p>
              <p className="text-[10.5px] ks-muted truncate">Saved on this device</p>
            </div>
          )}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle color theme"
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-[#1c222d] transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
            {user ? (
              <button
                type="button"
                onClick={onSignOut}
                aria-label="Sign out"
                title="Sign out"
                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-200/70 dark:hover:bg-[#1c222d] transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                disabled={signingIn}
                aria-label="Log in"
                title="Sign in with Google for optional cloud sync"
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md ks-accent-bg hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-3 h-3" />
                {signingIn ? '…' : 'Log in'}
              </button>
            )}
          </div>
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
            {!user && (
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border ks-border ks-text hover:bg-black/5 dark:hover:bg-white/5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                Log in
              </button>
            )}
          </div>
        </header>

        {user && pendingLocalItems.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b ks-border ks-elevated px-4 lg:px-6 py-2 text-xs">
            <span className="ks-text">
              You have <strong>{pendingLocalItems.length}</strong> local {pendingLocalItems.length === 1 ? 'title' : 'titles'} saved on this device. Import them to your cloud account?
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={migratingLocal}
                onClick={() => void handleMigrateLocalToCloud()}
                className="px-3 py-1 text-xs font-medium rounded-md ks-accent-bg hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer whitespace-nowrap"
              >
                {migratingLocal ? 'Importing…' : 'Import to Cloud'}
              </button>
              <button
                type="button"
                onClick={() => {
                  clearLocalItems();
                  setPendingLocalItems([]);
                }}
                className="px-2 py-1 text-xs ks-muted hover:opacity-100 cursor-pointer whitespace-nowrap"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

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

          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="rounded-lg border border-[#e2e5eb] dark:border-[#222936] bg-white dark:bg-[#151921] overflow-hidden animate-pulse"
                >
                  <div className="aspect-[3/4] bg-slate-200 dark:bg-[#1f2633]" />
                  <div className="p-3 space-y-2">
                    <div className="h-3.5 w-3/4 rounded bg-slate-200 dark:bg-[#1f2633]" />
                    <div className="h-2.5 w-1/2 rounded bg-slate-200 dark:bg-[#1f2633]" />
                  </div>
                </div>
              ))}
            </div>
          ) : navView.kind === 'search' ? (
            <SearchSection
              items={items}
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
          ) : navView.kind === 'recs' ? (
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
          ) : navView.kind === 'readwatch' ? (
            <ReadWatchSection
              items={items}
              onSelectItem={(item) => setSelectedItemId(item.id)}
            />
          ) : navView.kind === 'stats' ? (
            <StatsView
              items={items}
              onSelectItem={(item) => setSelectedItemId(item.id)}
              onFilterTag={(tag) => {
                setActiveTag(tag);
                setNavView({ kind: 'all' });
              }}
            />
          ) : (
            <>
              {/* Always show Webnovel Directories inside the dedicated Webnovels section */}
              {navView.kind === 'type' && navView.type === 'webnovel' && (
                <WebnovelDirectoriesPanel
                  onSearchInApp={(q) => {
                    setSearchSeed({ query: q || 'Shadow Slave', type: 'webnovel', nonce: Date.now() });
                    setNavView({ kind: 'search' });
                  }}
                />
              )}

              {items.length === 0 ? (
            <div className="mx-auto max-w-xl py-16 text-center">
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
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer"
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

              {/* Dedicated Category Stats Strip */}
              {activeCategoryStats && (
                <div className="mb-5 flex flex-wrap items-center gap-x-8 gap-y-2 pb-4 border-b border-[#e2e5eb] dark:border-[#1e2430] text-xs">
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono-num text-base font-semibold text-slate-900 dark:text-slate-100">
                      {activeCategoryStats.total}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">Saved</span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono-num text-base font-semibold text-blue-600 dark:text-blue-400">
                      {activeCategoryStats.active}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">Active</span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono-num text-base font-semibold text-emerald-600 dark:text-emerald-400">
                      {activeCategoryStats.completed}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">Completed</span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono-num text-base font-semibold text-slate-900 dark:text-slate-100">
                      {Math.round(activeCategoryStats.totalProgress).toLocaleString()}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      {activeCategoryStats.unit} logged
                    </span>
                  </div>
                </div>
              )}

              {/* Grouped Category Shelves inside My Library (auto-created per added title type) */}
              {navView.kind === 'all' && layout === 'shelves' ? (
                <div className="space-y-9">
                  {MEDIA_TYPES.map((m) => {
                    const group = visibleItems.filter((i) => i.mediaType === m.key);
                    if (group.length === 0) return null;
                    const totalLogged = group.reduce((sum, i) => sum + i.progressCurrent, 0);
                    return (
                      <section key={m.key} className="space-y-3">
                        <div className="flex items-center justify-between gap-4 pb-2 border-b border-[#eceef2] dark:border-[#1e2430]">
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
              )}
            </>
              )}
            </>
          )}
        </main>
      </div>

      {/* Inspector Drawer */}
      {selectedItem && (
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
      )}

      {/* Add / Edit / Search / Scrape Modal */}
      {titleModalState.open && (
        <TitleModal
          existingItem={titleModalState.editing}
          categories={categories}
          defaultMediaType={titleModalState.defaultType ?? (navView.kind === 'type' ? navView.type : 'manhwa')}
          initialTab={titleModalState.initialTab}
          prefillDraft={titleModalState.prefillDraft}
          onClose={() => setTitleModalState({ open: false, editing: null, prefillDraft: null })}
          onSave={handleSaveItem}
        />
      )}

      {/* Category Modal */}
      {categoryModalState.open && (
        <CategoryModal
          existingCategory={categoryModalState.editing}
          onClose={() => setCategoryModalState({ open: false, editing: null })}
          onSave={handleSaveCategory}
          onDelete={handleDeleteCategory}
        />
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
