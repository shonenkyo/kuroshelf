import {
  LIMITS,
  type CategoryColorKey,
  type MediaItem,
  type MediaItemDraft,
  type MediaStatus,
  type MediaType,
  type ProgressUnit,
} from '../types/media';

const VALID_TYPES = new Set<MediaType>(['anime', 'manga', 'manhwa', 'manhua', 'webcomic', 'webnovel', 'novel', 'game']);
const VALID_STATUSES = new Set<MediaStatus>(['consuming', 'planned', 'completed', 'on_hold', 'dropped']);
const VALID_UNITS = new Set<ProgressUnit>(['chapters', 'episodes', 'hours', 'volumes', 'pages']);
const VALID_COLORS = new Set<CategoryColorKey>(['blue', 'emerald', 'amber', 'rose', 'slate', 'indigo', 'cyan']);
const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

export function isSafeExternalUrl(raw: string): boolean {
  if (!raw) return true;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeExternalUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, LIMITS.URL_MAX);
  if (!trimmed) return '';
  return isSafeExternalUrl(trimmed) ? trimmed : '';
}

export function sanitizeCoverUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, LIMITS.URL_MAX);
  if (!trimmed) return '';
  if (
    !trimmed.includes('..') &&
    (trimmed.startsWith('/assets/') || trimmed.startsWith('/src/assets/images/'))
  ) {
    return trimmed;
  }
  return isSafeExternalUrl(trimmed) ? trimmed : '';
}

export function sanitizeTags(raw: unknown[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const entry of raw) {
    if (typeof entry !== 'string') continue;
    const cleaned = entry.trim().replace(/\s+/g, ' ').slice(0, LIMITS.TAG_MAX_LEN);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= LIMITS.TAGS_MAX_COUNT) break;
  }
  return out;
}

export function sanitizeCategoryIds(raw: unknown[], allowedIds?: Set<string>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const entry of raw) {
    if (typeof entry !== 'string') continue;
    const trimmed = entry.trim();
    if (!VALID_ID_RE.test(trimmed)) continue;
    if (allowedIds && !allowedIds.has(trimmed)) continue;
    if (seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
    if (out.length >= LIMITS.CATEGORY_IDS_MAX_COUNT) break;
  }
  return out;
}

function clampNumber(raw: unknown, min: number, max: number): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n)) return null;
  return Math.max(min, Math.min(max, Math.round(n * 10) / 10));
}

export function sanitizeMediaDraft(
  draft: Partial<MediaItemDraft>,
  allowedCategoryIds?: Set<string>
): MediaItemDraft {
  const mediaType: MediaType =
    draft.mediaType && VALID_TYPES.has(draft.mediaType) ? draft.mediaType : 'manhwa';
  const status: MediaStatus =
    draft.status && VALID_STATUSES.has(draft.status) ? draft.status : 'planned';
  const progressUnit: ProgressUnit =
    draft.progressUnit && VALID_UNITS.has(draft.progressUnit) ? draft.progressUnit : 'chapters';

  const title = (typeof draft.title === 'string' ? draft.title : '')
    .trim()
    .slice(0, LIMITS.TITLE_MAX);
  const altTitle = (typeof draft.altTitle === 'string' ? draft.altTitle : '')
    .trim()
    .slice(0, LIMITS.ALT_TITLE_MAX);
  const creator = (typeof draft.creator === 'string' ? draft.creator : '')
    .trim()
    .slice(0, LIMITS.CREATOR_MAX);
  const sourceProvider = (typeof draft.sourceProvider === 'string' ? draft.sourceProvider : 'Manual')
    .trim()
    .slice(0, LIMITS.SOURCE_PROVIDER_MAX) || 'Manual';
  const synopsis = (typeof draft.synopsis === 'string' ? draft.synopsis : '')
    .trim()
    .slice(0, LIMITS.SYNOPSIS_MAX);
  const notes = (typeof draft.notes === 'string' ? draft.notes : '')
    .trim()
    .slice(0, LIMITS.NOTES_MAX);

  const progressCurrent = clampNumber(draft.progressCurrent, 0, LIMITS.PROGRESS_MAX) ?? 0;
  const progressTotal = clampNumber(draft.progressTotal, 0, LIMITS.PROGRESS_MAX);
  const volumeCurrent = clampNumber(draft.volumeCurrent, 0, LIMITS.VOLUME_MAX);
  const volumeTotal = clampNumber(draft.volumeTotal, 0, LIMITS.VOLUME_MAX);
  const rating = clampNumber(draft.rating, 0, 10);
  const rawYear = clampNumber(draft.releaseYear, LIMITS.YEAR_MIN, LIMITS.YEAR_MAX);
  const releaseYear = rawYear !== null ? Math.round(rawYear) : null;

  return {
    title,
    altTitle,
    mediaType,
    status,
    progressCurrent,
    progressTotal,
    progressUnit,
    volumeCurrent,
    volumeTotal,
    rating,
    releaseYear,
    creator,
    coverUrl: sanitizeCoverUrl(draft.coverUrl),
    sourceUrl: sanitizeExternalUrl(draft.sourceUrl),
    sourceProvider,
    synopsis,
    notes,
    tags: sanitizeTags(Array.isArray(draft.tags) ? draft.tags : []),
    categoryIds: sanitizeCategoryIds(
      Array.isArray(draft.categoryIds) ? draft.categoryIds : [],
      allowedCategoryIds
    ),
    isFavorite: Boolean(draft.isFavorite),
  };
}

export function sanitizeCategoryInput(name: string, description: string, colorKey: CategoryColorKey) {
  return {
    name: name.trim().slice(0, LIMITS.CATEGORY_NAME_MAX),
    description: description.trim().slice(0, LIMITS.CATEGORY_DESC_MAX),
    colorKey: VALID_COLORS.has(colorKey) ? colorKey : 'blue',
  };
}

export function exportItemsToJson(items: MediaItem[]): string {
  const payload = items.map((item) => ({
    title: item.title,
    altTitle: item.altTitle,
    mediaType: item.mediaType,
    status: item.status,
    progressCurrent: item.progressCurrent,
    progressTotal: item.progressTotal,
    progressUnit: item.progressUnit,
    volumeCurrent: item.volumeCurrent,
    volumeTotal: item.volumeTotal,
    rating: item.rating,
    releaseYear: item.releaseYear,
    creator: item.creator,
    coverUrl: item.coverUrl,
    sourceUrl: item.sourceUrl,
    sourceProvider: item.sourceProvider,
    synopsis: item.synopsis,
    notes: item.notes,
    tags: item.tags,
    isFavorite: item.isFavorite,
  }));
  return JSON.stringify(payload, null, 2);
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  // Prevent CSV formula injection in Excel/Sheets
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportItemsToCsv(items: MediaItem[]): string {
  const headers = [
    'Title',
    'Alt Title',
    'Type',
    'Status',
    'Progress',
    'Total',
    'Unit',
    'Rating',
    'Year',
    'Creator',
    'Tags',
    'Favorite',
    'Source URL',
    'Notes',
  ];
  const rows = items.map((i) =>
    [
      i.title,
      i.altTitle,
      i.mediaType,
      i.status,
      i.progressCurrent,
      i.progressTotal ?? '',
      i.progressUnit,
      i.rating ?? '',
      i.releaseYear ?? '',
      i.creator,
      i.tags.join('; '),
      i.isFavorite ? 'Yes' : 'No',
      i.sourceUrl,
      i.notes,
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
