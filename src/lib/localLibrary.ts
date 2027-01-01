import type { Category, MediaItem } from '../types/media';

const LOCAL_ITEMS_KEY = 'kuroshelf:local:items:v1';
const LOCAL_CATEGORIES_KEY = 'kuroshelf:local:categories:v1';

interface RawSavedRecord {
  createdAt?: unknown;
  updatedAt?: unknown;
  createdAtMs?: unknown;
  updatedAtMs?: unknown;
}

export function makeLocalId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function readTimestampMs(primary: unknown, legacy: unknown): number | null {
  if (typeof primary === 'number' && Number.isFinite(primary) && primary > 0) {
    return primary;
  }
  if (typeof legacy === 'number' && Number.isFinite(legacy) && legacy > 0) {
    return legacy;
  }
  return null;
}

export function loadLocalItems(): MediaItem[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_ITEMS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((row) => row && typeof row === 'object' && typeof row.id === 'string')
      .map((row: Partial<MediaItem> & RawSavedRecord) => ({
        id: String(row.id),
        title: String(row.title ?? ''),
        altTitle: String(row.altTitle ?? ''),
        mediaType: row.mediaType ?? 'manhwa',
        status: row.status ?? 'planned',
        progressCurrent: Number(row.progressCurrent ?? 0),
        progressTotal: row.progressTotal ?? null,
        progressUnit: row.progressUnit ?? 'chapters',
        volumeCurrent: row.volumeCurrent ?? null,
        volumeTotal: row.volumeTotal ?? null,
        rating: row.rating ?? null,
        releaseYear: row.releaseYear ?? null,
        creator: String(row.creator ?? ''),
        coverUrl: String(row.coverUrl ?? ''),
        sourceUrl: String(row.sourceUrl ?? ''),
        sourceProvider: String(row.sourceProvider ?? 'Manual'),
        synopsis: String(row.synopsis ?? ''),
        notes: String(row.notes ?? ''),
        tags: Array.isArray(row.tags) ? row.tags : [],
        categoryIds: Array.isArray(row.categoryIds) ? row.categoryIds : [],
        isFavorite: Boolean(row.isFavorite),
        createdAt: readTimestampMs(row.createdAt, row.createdAtMs),
        updatedAt: readTimestampMs(row.updatedAt, row.updatedAtMs),
      }));
  } catch {
    return [];
  }
}

export function saveLocalItems(items: MediaItem[]): void {
  try {
    window.localStorage.setItem(LOCAL_ITEMS_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadLocalCategories(): Category[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_CATEGORIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((row) => row && typeof row === 'object' && typeof row.id === 'string')
      .map((row: Partial<Category> & RawSavedRecord) => ({
        id: String(row.id),
        name: String(row.name ?? ''),
        description: String(row.description ?? ''),
        colorKey: row.colorKey ?? 'blue',
        sortOrder: Number(row.sortOrder ?? 0),
        createdAt: readTimestampMs(row.createdAt, row.createdAtMs),
        updatedAt: readTimestampMs(row.updatedAt, row.updatedAtMs),
      }))
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  } catch {
    return [];
  }
}

export function saveLocalCategories(categories: Category[]): void {
  try {
    window.localStorage.setItem(LOCAL_CATEGORIES_KEY, JSON.stringify(categories));
  } catch {
    // Ignore storage quota errors gracefully
  }
}
