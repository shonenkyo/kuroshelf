export type MediaType = 'anime' | 'manga' | 'manhwa' | 'manhua' | 'webcomic' | 'webnovel' | 'novel' | 'game';
export type MediaStatus = 'consuming' | 'planned' | 'completed' | 'on_hold' | 'dropped';
export type ProgressUnit = 'chapters' | 'episodes' | 'hours' | 'volumes' | 'pages';
export type CategoryColorKey = 'blue' | 'emerald' | 'amber' | 'rose' | 'slate' | 'indigo' | 'cyan';
export type ThemePreference = 'dark' | 'light';

export const LIMITS = {
  DISPLAY_NAME_MAX: 100,
  CATEGORY_NAME_MAX: 48,
  CATEGORY_DESC_MAX: 200,
  TITLE_MAX: 200,
  ALT_TITLE_MAX: 200,
  CREATOR_MAX: 120,
  URL_MAX: 500,
  SOURCE_PROVIDER_MAX: 60,
  SYNOPSIS_MAX: 2000,
  NOTES_MAX: 3000,
  TAG_MAX_LEN: 32,
  TAGS_MAX_COUNT: 15,
  CATEGORY_IDS_MAX_COUNT: 10,
  PROGRESS_MAX: 100000,
  VOLUME_MAX: 10000,
  YEAR_MIN: 1900,
  YEAR_MAX: 2100,
} as const;

export interface Category {
  id: string;
  name: string;
  description: string;
  colorKey: CategoryColorKey;
  sortOrder: number;
  createdAt: number | null;
  updatedAt: number | null;
}

export interface MediaItem {
  id: string;
  title: string;
  altTitle: string;
  mediaType: MediaType;
  status: MediaStatus;
  progressCurrent: number;
  progressTotal: number | null;
  progressUnit: ProgressUnit;
  volumeCurrent: number | null;
  volumeTotal: number | null;
  rating: number | null;
  releaseYear: number | null;
  creator: string;
  coverUrl: string;
  sourceUrl: string;
  sourceProvider: string;
  synopsis: string;
  notes: string;
  tags: string[];
  categoryIds: string[];
  isFavorite: boolean;
  createdAt: number | null;
  updatedAt: number | null;
}

export interface MediaItemDraft {
  title: string;
  altTitle: string;
  mediaType: MediaType;
  status: MediaStatus;
  progressCurrent: number;
  progressTotal: number | null;
  progressUnit: ProgressUnit;
  volumeCurrent: number | null;
  volumeTotal: number | null;
  rating: number | null;
  releaseYear: number | null;
  creator: string;
  coverUrl: string;
  sourceUrl: string;
  sourceProvider: string;
  synopsis: string;
  notes: string;
  tags: string[];
  categoryIds: string[];
  isFavorite: boolean;
}

export interface MetadataSearchResult {
  title: string;
  altTitle: string;
  mediaType: MediaType;
  progressTotal: number | null;
  progressUnit: ProgressUnit;
  volumeTotal: number | null;
  releaseYear: number | null;
  creator: string;
  coverUrl: string;
  sourceUrl: string;
  sourceProvider: string;
  synopsis: string;
  tags: string[];
  externalScore: number | null;
}

export interface RecommendationResult extends MetadataSearchResult {
  reason: string;
}

export interface ShowcaseItem {
  id: string;
  title: string;
  mediaType: MediaType;
  coverUrl: string;
  fallbackCoverUrl?: string;
  sourceProvider: string;
  releaseYear?: number | null;
  rating?: number | null;
  creator?: string;
  tags?: string[];
  isLocal?: boolean;
}

export const MEDIA_TYPES: { key: MediaType; label: string; plural: string; defaultUnit: ProgressUnit }[] = [
  { key: 'manhwa', label: 'Manhwa', plural: 'Manhwa', defaultUnit: 'chapters' },
  { key: 'manhua', label: 'Manhua', plural: 'Manhua', defaultUnit: 'chapters' },
  { key: 'manga', label: 'Manga', plural: 'Manga', defaultUnit: 'chapters' },
  { key: 'webcomic', label: 'Webcomic', plural: 'Webcomics', defaultUnit: 'chapters' },
  { key: 'anime', label: 'Anime', plural: 'Anime', defaultUnit: 'episodes' },
  { key: 'webnovel', label: 'Webnovel', plural: 'Webnovels', defaultUnit: 'chapters' },
  { key: 'novel', label: 'Novel', plural: 'Novels', defaultUnit: 'chapters' },
  { key: 'game', label: 'Game', plural: 'Games', defaultUnit: 'hours' },
];

export const STATUS_OPTIONS: { key: MediaStatus; label: string; colorText: string }[] = [
  { key: 'consuming', label: 'Active', colorText: 'text-blue-600 dark:text-blue-400' },
  { key: 'planned', label: 'Planned', colorText: 'text-slate-600 dark:text-slate-400' },
  { key: 'completed', label: 'Completed', colorText: 'text-emerald-600 dark:text-emerald-400' },
  { key: 'on_hold', label: 'On Hold', colorText: 'text-amber-600 dark:text-amber-400' },
  { key: 'dropped', label: 'Dropped', colorText: 'text-rose-600 dark:text-rose-400' },
];

export const PROGRESS_UNITS: { key: ProgressUnit; label: string; short: string }[] = [
  { key: 'chapters', label: 'Chapters', short: 'ch' },
  { key: 'episodes', label: 'Episodes', short: 'ep' },
  { key: 'hours', label: 'Hours', short: 'hrs' },
  { key: 'pages', label: 'Pages', short: 'pg' },
  { key: 'volumes', label: 'Volumes', short: 'vol' },
];

export const CATEGORY_COLORS: { key: CategoryColorKey; label: string; dot: string; bar: string }[] = [
  { key: 'blue', label: 'Cobalt', dot: 'bg-blue-500', bar: 'bg-blue-500' },
  { key: 'emerald', label: 'Jade', dot: 'bg-emerald-500', bar: 'bg-emerald-500' },
  { key: 'amber', label: 'Amber', dot: 'bg-amber-500', bar: 'bg-amber-500' },
  { key: 'rose', label: 'Crimson', dot: 'bg-rose-500', bar: 'bg-rose-500' },
  { key: 'indigo', label: 'Indigo', dot: 'bg-indigo-500', bar: 'bg-indigo-500' },
  { key: 'cyan', label: 'Cyan', dot: 'bg-cyan-500', bar: 'bg-cyan-500' },
  { key: 'slate', label: 'Slate', dot: 'bg-slate-400', bar: 'bg-slate-500' },
];

export function getMediaTypeLabel(type: MediaType): string {
  return MEDIA_TYPES.find((m) => m.key === type)?.label ?? type;
}

export function getStatusLabel(status: MediaStatus, type?: MediaType): string {
  if (status === 'consuming' && type) {
    if (type === 'anime') return 'Watching';
    if (type === 'game') return 'Playing';
    return 'Reading';
  }
  return STATUS_OPTIONS.find((s) => s.key === status)?.label ?? status;
}

export function getStatusColorClass(status: MediaStatus): string {
  return STATUS_OPTIONS.find((s) => s.key === status)?.colorText ?? 'text-slate-500';
}

export function getUnitShort(unit: ProgressUnit): string {
  return PROGRESS_UNITS.find((u) => u.key === unit)?.short ?? unit;
}

export function getDefaultUnit(type: MediaType): ProgressUnit {
  return MEDIA_TYPES.find((m) => m.key === type)?.defaultUnit ?? 'chapters';
}

export function getProgressPercent(item: Pick<MediaItem, 'progressCurrent' | 'progressTotal' | 'status'>): number {
  if (item.status === 'completed') return 100;
  if (!item.progressTotal || item.progressTotal <= 0) return item.progressCurrent > 0 ? 15 : 0;
  return Math.min(100, Math.round((item.progressCurrent / item.progressTotal) * 100));
}

export function createEmptyDraft(defaultType: MediaType = 'manhwa'): MediaItemDraft {
  return {
    title: '',
    altTitle: '',
    mediaType: defaultType,
    status: 'planned',
    progressCurrent: 0,
    progressTotal: null,
    progressUnit: getDefaultUnit(defaultType),
    volumeCurrent: null,
    volumeTotal: null,
    rating: null,
    releaseYear: null,
    creator: '',
    coverUrl: '',
    sourceUrl: '',
    sourceProvider: 'Manual',
    synopsis: '',
    notes: '',
    tags: [],
    categoryIds: [],
    isFavorite: false,
  };
}
