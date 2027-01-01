import express from 'express';
import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const isProd = process.env.NODE_ENV === 'production';

type MediaType = 'anime' | 'manga' | 'manhwa' | 'manhua' | 'webcomic' | 'webnovel' | 'novel' | 'game';

interface NormalizedMetadata {
  title: string;
  altTitle: string;
  mediaType: MediaType;
  progressTotal: number | null;
  progressUnit: 'chapters' | 'episodes' | 'hours' | 'volumes' | 'pages';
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

const VALID_MEDIA_TYPES = new Set<MediaType>([
  'anime',
  'manga',
  'manhwa',
  'manhua',
  'webcomic',
  'webnovel',
  'novel',
  'game',
]);

const DEFAULT_HEADERS = {
  'User-Agent': 'KuroShelf/1.0 (Personal Media Library Metadata Lookup)',
  Accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
};

// Simple sliding-window rate limiter per IP (polite upstream access & DoS mitigation)
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(ip: string, maxReq = 45, windowMs = 60_000): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(ip);
  if (!entry || now > entry.resetAt) {
    if (rateBuckets.size > 2000) {
      for (const [k, v] of rateBuckets) {
        if (now > v.resetAt) rateBuckets.delete(k);
      }
    }
    rateBuckets.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxReq) return false;
  entry.count += 1;
  return true;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number.parseInt(num, 10);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : '';
    });
}

function cleanText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  const noTags = raw
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, '');
  const decoded = decodeHtmlEntities(noTags)
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return decoded.slice(0, maxLen);
}

function safeHttpUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

function sanitizeTags(rawTags: unknown[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of rawTags) {
    if (typeof t !== 'string') continue;
    const cleaned = cleanText(t, 32);
    if (!cleaned || cleaned.length < 2) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= 12) break;
  }
  return out;
}

function defaultUnitForType(type: MediaType): NormalizedMetadata['progressUnit'] {
  if (type === 'anime') return 'episodes';
  if (type === 'game') return 'hours';
  return 'chapters';
}

// Strict SSRF protection for user-supplied scrape URLs
function isPrivateIp(ip: string): boolean {
  let addr = ip.trim().toLowerCase();
  if (addr.startsWith('::ffff:')) {
    addr = addr.slice(7);
  }

  const version = net.isIP(addr);
  if (version === 4) {
    const parts = addr.split('.').map((p) => Number.parseInt(p, 10));
    if (parts.length !== 4 || parts.some((p) => Number.isNaN(p) || p < 0 || p > 255)) return true;
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // loopback
    if (a === 169 && b === 254) return true; // link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
    if (a >= 224) return true; // multicast & reserved
    return false;
  }

  if (version === 6) {
    if (addr === '::' || addr === '::1') return true;
    if (addr.startsWith('fe80:') || addr.startsWith('fe90:') || addr.startsWith('fea0:') || addr.startsWith('feb0:')) return true; // link-local
    if (addr.startsWith('fc') || addr.startsWith('fd')) return true; // unique local
    if (addr.startsWith('ff')) return true; // multicast
    return false;
  }

  return true;
}

async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid URL format.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only http and https URLs are supported.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URLs with embedded credentials are not allowed.');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host === 'metadata.google.internal' ||
    host === 'metadata'
  ) {
    throw new Error('Internal or local URLs are not allowed.');
  }

  if (net.isIP(host)) {
    if (isPrivateIp(host)) {
      throw new Error('Private or loopback IP addresses are not allowed.');
    }
    return parsed;
  }

  let lookups: { address: string }[];
  try {
    lookups = await dns.lookup(host, { all: true });
  } catch {
    throw new Error('Could not resolve hostname.');
  }

  if (!lookups.length) {
    throw new Error('Could not resolve hostname.');
  }

  for (const record of lookups) {
    if (isPrivateIp(record.address)) {
      throw new Error('Target host resolves to a restricted network address.');
    }
  }

  return parsed;
}

async function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function safeFetchHtml(targetUrl: string): Promise<{ html: string; finalUrl: string }> {
  let currentUrl = targetUrl;
  for (let hop = 0; hop <= 3; hop += 1) {
    const safeUrl = await assertSafePublicUrl(currentUrl);
    const res = await fetchWithTimeout(
      safeUrl.toString(),
      {
        headers: DEFAULT_HEADERS,
        redirect: 'manual',
      },
      8000
    );

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) throw new Error('Redirect response missing Location header.');
      currentUrl = new URL(location, safeUrl).toString();
      continue;
    }

    if (!res.ok) {
      throw new Error(`Website responded with status ${res.status}.`);
    }

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('text/html') && !contentType.includes('application/xhtml+xml')) {
      throw new Error('URL did not return an HTML webpage.');
    }

    const reader = res.body?.getReader();
    if (!reader) {
      const text = await res.text();
      return { html: text.slice(0, 1_500_000), finalUrl: safeUrl.toString() };
    }

    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    const MAX_BYTES = 1_500_000;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        totalBytes += value.byteLength;
        if (totalBytes > MAX_BYTES) {
          chunks.push(value.subarray(0, value.byteLength - (totalBytes - MAX_BYTES)));
          await reader.cancel();
          break;
        }
        chunks.push(value);
      }
    }

    const decoder = new TextDecoder('utf-8', { fatal: false });
    const merged = new Uint8Array(chunks.reduce((acc, c) => acc + c.byteLength, 0));
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.byteLength;
    }

    return { html: decoder.decode(merged), finalUrl: safeUrl.toString() };
  }
  throw new Error('Too many redirects.');
}

// ---- AniList GraphQL Provider (Anime, Manga, Manhwa, Manhua, Light/Web Novels) ----
const ANILIST_QUERY = `
query ($search: String, $type: MediaType, $countryOfOrigin: CountryCode, $format: MediaFormat, $perPage: Int) {
  Page(page: 1, perPage: $perPage) {
    media(search: $search, type: $type, countryOfOrigin: $countryOfOrigin, format: $format, sort: SEARCH_MATCH) {
      id
      siteUrl
      type
      format
      countryOfOrigin
      title { english romaji native }
      coverImage { large extraLarge }
      description(asHtml: false)
      chapters
      volumes
      episodes
      genres
      tags { name isMediaSpoiler }
      averageScore
      startDate { year }
      studios(isMain: true) { nodes { name } }
      staff(perPage: 2) { edges { role node { name { full } } } }
    }
  }
}
`;

const ANILIST_BY_ID_QUERY = `
query ($id: Int, $type: MediaType) {
  Media(id: $id, type: $type) {
    id
    siteUrl
    type
    format
    countryOfOrigin
    title { english romaji native }
    coverImage { large extraLarge }
    description(asHtml: false)
    chapters
    volumes
    episodes
    genres
    tags { name isMediaSpoiler }
    averageScore
    startDate { year }
    studios(isMain: true) { nodes { name } }
    staff(perPage: 2) { edges { role node { name { full } } } }
  }
}
`;

function mapAniListMedia(m: any): NormalizedMetadata {
  let mediaType: MediaType = 'manga';
  if (m.type === 'ANIME') {
    mediaType = 'anime';
  } else if (m.format === 'NOVEL') {
    mediaType = 'novel';
  } else if (m.countryOfOrigin === 'KR') {
    mediaType = 'manhwa';
  } else if (m.countryOfOrigin === 'CN' || m.countryOfOrigin === 'TW') {
    mediaType = 'manhua';
  } else {
    mediaType = 'manga';
  }

  const primaryTitle = cleanText(m.title?.english || m.title?.romaji || m.title?.native || 'Untitled', 200);
  const altTitleRaw =
    m.title?.english && m.title?.romaji && m.title.english !== m.title.romaji
      ? m.title.romaji
      : m.title?.native && m.title.native !== primaryTitle
        ? m.title.native
        : '';

  const studio = m.studios?.nodes?.[0]?.name || '';
  const authorEdge = m.staff?.edges?.find((e: any) =>
    typeof e?.role === 'string' && /story|original|author/i.test(e.role)
  ) || m.staff?.edges?.[0];
  const creator = cleanText(studio || authorEdge?.node?.name?.full || '', 120);

  const rawGenres = Array.isArray(m.genres) ? m.genres : [];
  const rawTags = Array.isArray(m.tags)
    ? m.tags.filter((t: any) => !t?.isMediaSpoiler).slice(0, 6).map((t: any) => t?.name)
    : [];

  return {
    title: primaryTitle,
    altTitle: cleanText(altTitleRaw, 200),
    mediaType,
    progressTotal:
      mediaType === 'anime'
        ? typeof m.episodes === 'number' && m.episodes > 0 ? m.episodes : null
        : typeof m.chapters === 'number' && m.chapters > 0 ? m.chapters : null,
    progressUnit: defaultUnitForType(mediaType),
    volumeTotal: typeof m.volumes === 'number' && m.volumes > 0 ? m.volumes : null,
    releaseYear: typeof m.startDate?.year === 'number' ? m.startDate.year : null,
    creator,
    coverUrl: safeHttpUrl(m.coverImage?.extraLarge || m.coverImage?.large || ''),
    sourceUrl: safeHttpUrl(m.siteUrl || ''),
    sourceProvider: 'AniList',
    synopsis: cleanText(m.description || '', 1800),
    tags: sanitizeTags([...rawGenres, ...rawTags]),
    externalScore: typeof m.averageScore === 'number' ? Math.round((m.averageScore / 10) * 10) / 10 : null,
  };
}

async function searchAniList(query: string, type: MediaType | 'all', limit = 8): Promise<NormalizedMetadata[]> {
  const variables: Record<string, unknown> = { search: query, perPage: limit };
  if (type === 'anime') {
    variables.type = 'ANIME';
  } else if (type === 'manga') {
    variables.type = 'MANGA';
    variables.countryOfOrigin = 'JP';
  } else if (type === 'manhwa') {
    variables.type = 'MANGA';
    variables.countryOfOrigin = 'KR';
  } else if (type === 'manhua') {
    variables.type = 'MANGA';
    variables.countryOfOrigin = 'CN';
  } else if (type === 'novel' || type === 'webnovel') {
    variables.type = 'MANGA';
    variables.format = 'NOVEL';
  } else if (type === 'webcomic') {
    variables.type = 'MANGA';
  }

  const res = await fetchWithTimeout(
    'https://graphql.anilist.co',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': DEFAULT_HEADERS['User-Agent'],
      },
      body: JSON.stringify({ query: ANILIST_QUERY, variables }),
    },
    7000
  );

  if (!res.ok) return [];
  const data = await res.json();
  const list = data?.data?.Page?.media;
  if (!Array.isArray(list)) return [];
  return list.map(mapAniListMedia);
}

async function fetchAniListById(id: number, type: 'ANIME' | 'MANGA'): Promise<NormalizedMetadata | null> {
  const res = await fetchWithTimeout(
    'https://graphql.anilist.co',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': DEFAULT_HEADERS['User-Agent'],
      },
      body: JSON.stringify({ query: ANILIST_BY_ID_QUERY, variables: { id, type } }),
    },
    7000
  );
  if (!res.ok) return null;
  const data = await res.json();
  return data?.data?.Media ? mapAniListMedia(data.data.Media) : null;
}

// ---- Jikan / MyAnimeList fallback & URL lookup ----
function mapJikanItem(item: any, isAnime: boolean): NormalizedMetadata {
  const rawType = String(item?.type || '').toLowerCase();
  let mediaType: MediaType = isAnime ? 'anime' : 'manga';
  if (!isAnime) {
    if (rawType.includes('manhwa')) mediaType = 'manhwa';
    else if (rawType.includes('manhua')) mediaType = 'manhua';
    else if (rawType.includes('novel')) mediaType = 'novel';
  }

  const creator = isAnime
    ? item?.studios?.[0]?.name || ''
    : item?.authors?.[0]?.name || '';

  const genres = Array.isArray(item?.genres) ? item.genres.map((g: any) => g?.name) : [];
  const themes = Array.isArray(item?.themes) ? item.themes.map((t: any) => t?.name) : [];

  return {
    title: cleanText(item?.title_english || item?.title || 'Untitled', 200),
    altTitle: cleanText(
      item?.title_english && item?.title && item.title_english !== item.title
        ? item.title
        : item?.title_japanese || '',
      200
    ),
    mediaType,
    progressTotal: isAnime
      ? typeof item?.episodes === 'number' && item.episodes > 0 ? item.episodes : null
      : typeof item?.chapters === 'number' && item.chapters > 0 ? item.chapters : null,
    progressUnit: defaultUnitForType(mediaType),
    volumeTotal: typeof item?.volumes === 'number' && item.volumes > 0 ? item.volumes : null,
    releaseYear:
      typeof item?.year === 'number'
        ? item.year
        : typeof item?.published?.prop?.from?.year === 'number'
          ? item.published.prop.from.year
          : null,
    creator: cleanText(creator, 120),
    coverUrl: safeHttpUrl(item?.images?.jpg?.large_image_url || item?.images?.jpg?.image_url || ''),
    sourceUrl: safeHttpUrl(item?.url || ''),
    sourceProvider: 'MyAnimeList',
    synopsis: cleanText(item?.synopsis || '', 1800),
    tags: sanitizeTags([...genres, ...themes]),
    externalScore: typeof item?.score === 'number' ? Math.round(item.score * 10) / 10 : null,
  };
}

async function searchJikan(query: string, type: MediaType | 'all', limit = 6): Promise<NormalizedMetadata[]> {
  const isAnime = type === 'anime';
  const endpoint = isAnime ? 'anime' : 'manga';
  const url = new URL(`https://api.jikan.moe/v4/${endpoint}`);
  url.searchParams.set('q', query);
  url.searchParams.set('limit', String(limit));
  if (type === 'manhwa') url.searchParams.set('type', 'manhwa');
  if (type === 'manhua') url.searchParams.set('type', 'manhua');
  if (type === 'novel') url.searchParams.set('type', 'lightnovel');
  if (type === 'manga') url.searchParams.set('type', 'manga');

  const res = await fetchWithTimeout(url.toString(), { headers: { Accept: 'application/json' } }, 6500);
  if (!res.ok) return [];
  const data = await res.json();
  if (!Array.isArray(data?.data)) return [];
  return data.data.map((it: any) => mapJikanItem(it, isAnime));
}

async function fetchJikanById(id: number, isAnime: boolean): Promise<NormalizedMetadata | null> {
  const endpoint = isAnime ? 'anime' : 'manga';
  const res = await fetchWithTimeout(
    `https://api.jikan.moe/v4/${endpoint}/${id}`,
    { headers: { Accept: 'application/json' } },
    6500
  );
  if (!res.ok) return null;
  const data = await res.json();
  return data?.data ? mapJikanItem(data.data, isAnime) : null;
}

// ---- Open Library Provider (Novels / Books) ----
async function searchOpenLibrary(query: string, limit = 6): Promise<NormalizedMetadata[]> {
  const url = new URL('https://openlibrary.org/search.json');
  url.searchParams.set('q', query);
  url.searchParams.set('limit', String(limit));
  url.searchParams.set(
    'fields',
    'key,title,subtitle,author_name,first_publish_year,cover_i,subject,number_of_pages_median'
  );

  const res = await fetchWithTimeout(url.toString(), { headers: { Accept: 'application/json' } }, 6500);
  if (!res.ok) return [];
  const data = await res.json();
  if (!Array.isArray(data?.docs)) return [];

  return data.docs.map((doc: any): NormalizedMetadata => {
    const coverId = doc?.cover_i;
    const coverUrl =
      typeof coverId === 'number'
        ? `https://covers.openlibrary.org/b/id/${coverId}-L.jpg`
        : '';
    const pages =
      typeof doc?.number_of_pages_median === 'number' && doc.number_of_pages_median > 0
        ? doc.number_of_pages_median
        : null;
    const sourceUrl =
      typeof doc?.key === 'string' ? `https://openlibrary.org${doc.key}` : '';

    return {
      title: cleanText(doc?.title || 'Untitled', 200),
      altTitle: cleanText(doc?.subtitle || '', 200),
      mediaType: 'novel',
      progressTotal: pages,
      progressUnit: pages ? 'pages' : 'chapters',
      volumeTotal: null,
      releaseYear: typeof doc?.first_publish_year === 'number' ? doc.first_publish_year : null,
      creator: cleanText(Array.isArray(doc?.author_name) ? doc.author_name.slice(0, 2).join(', ') : '', 120),
      coverUrl: safeHttpUrl(coverUrl),
      sourceUrl: safeHttpUrl(sourceUrl),
      sourceProvider: 'Open Library',
      synopsis: '',
      tags: sanitizeTags(Array.isArray(doc?.subject) ? doc.subject.slice(0, 8) : []),
      externalScore: null,
    };
  });
}

// ---- Steam Store Provider (Games) ----
async function fetchSteamAppDetails(appId: number): Promise<NormalizedMetadata | null> {
  const res = await fetchWithTimeout(
    `https://store.steampowered.com/api/appdetails?appids=${appId}&l=english`,
    { headers: { Accept: 'application/json' } },
    6000
  );
  if (!res.ok) return null;
  const json = await res.json();
  const payload = json?.[String(appId)];
  if (!payload?.success || !payload?.data) return null;
  const d = payload.data;

  const yearMatch = String(d?.release_date?.date || '').match(/\b(19|20)\d{2}\b/);
  const genres = Array.isArray(d?.genres) ? d.genres.map((g: any) => g?.description) : [];
  const categories = Array.isArray(d?.categories) ? d.categories.slice(0, 4).map((c: any) => c?.description) : [];

  return {
    title: cleanText(d?.name || 'Untitled', 200),
    altTitle: '',
    mediaType: 'game',
    progressTotal: null,
    progressUnit: 'hours',
    volumeTotal: null,
    releaseYear: yearMatch ? Number.parseInt(yearMatch[0], 10) : null,
    creator: cleanText(
      Array.isArray(d?.developers) ? d.developers.slice(0, 2).join(', ') : d?.publishers?.[0] || '',
      120
    ),
    coverUrl: safeHttpUrl(
      `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/library_600x900.jpg`
    ),
    sourceUrl: `https://store.steampowered.com/app/${appId}/`,
    sourceProvider: 'Steam',
    synopsis: cleanText(d?.short_description || d?.about_the_game || '', 1800),
    tags: sanitizeTags([...genres, ...categories]),
    externalScore:
      typeof d?.metacritic?.score === 'number'
        ? Math.round((d.metacritic.score / 10) * 10) / 10
        : null,
  };
}

async function searchSteamGames(query: string, limit = 6): Promise<NormalizedMetadata[]> {
  const url = new URL('https://store.steampowered.com/api/storesearch/');
  url.searchParams.set('term', query);
  url.searchParams.set('l', 'english');
  url.searchParams.set('cc', 'US');

  const res = await fetchWithTimeout(url.toString(), { headers: { Accept: 'application/json' } }, 6500);
  if (!res.ok) return [];
  const data = await res.json();
  const items = Array.isArray(data?.items) ? data.items.slice(0, limit) : [];

  const enriched = await Promise.all(
    items.map(async (item: any, idx: number): Promise<NormalizedMetadata> => {
      const appId = Number(item?.id);
      if (idx < 4 && Number.isFinite(appId) && appId > 0) {
        try {
          const detail = await fetchSteamAppDetails(appId);
          if (detail) return detail;
        } catch {
          // Fall back to search hit
        }
      }
      return {
        title: cleanText(item?.name || 'Untitled', 200),
        altTitle: '',
        mediaType: 'game',
        progressTotal: null,
        progressUnit: 'hours',
        volumeTotal: null,
        releaseYear: null,
        creator: '',
        coverUrl: safeHttpUrl(
          Number.isFinite(appId) && appId > 0
            ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/library_600x900.jpg`
            : item?.tiny_image || ''
        ),
        sourceUrl:
          Number.isFinite(appId) && appId > 0
            ? `https://store.steampowered.com/app/${appId}/`
            : '',
        sourceProvider: 'Steam',
        synopsis: '',
        tags: [],
        externalScore:
          typeof item?.metascore === 'string' && /^\d+$/.test(item.metascore)
            ? Math.round((Number.parseInt(item.metascore, 10) / 10) * 10) / 10
            : null,
      };
    })
  );

  return enriched;
}

// ---- MangaDex Provider (Webcomics, Manga, Manhwa, Manhua, Web adaptations) ----
function pickMangaDexLocalized(record: unknown): string {
  if (!record || typeof record !== 'object') return '';
  const map = record as Record<string, unknown>;
  for (const key of ['en', 'en-ro', 'ja-ro', 'ko-ro', 'zh-ro']) {
    if (typeof map[key] === 'string' && map[key].trim()) return map[key].trim();
  }
  for (const val of Object.values(map)) {
    if (typeof val === 'string' && val.trim()) return val.trim();
  }
  return '';
}

function mapMangaDexItem(item: any): NormalizedMetadata | null {
  const id = typeof item?.id === 'string' ? item.id.trim() : '';
  const attrs = item?.attributes;
  if (!id || !attrs) return null;

  const title = cleanText(pickMangaDexLocalized(attrs.title) || 'Untitled', 200);
  const altList = Array.isArray(attrs.altTitles) ? attrs.altTitles : [];
  let altTitle = '';
  for (const entry of altList) {
    const candidate = cleanText(pickMangaDexLocalized(entry), 200);
    if (candidate && candidate.toLowerCase() !== title.toLowerCase()) {
      altTitle = candidate;
      break;
    }
  }

  const origLang = String(attrs.originalLanguage || '').toLowerCase();
  const rawTags: string[] = Array.isArray(attrs.tags)
    ? attrs.tags
        .map((t: any) => t?.attributes?.name?.en)
        .filter((s: unknown): s is string => typeof s === 'string' && s.trim().length > 0)
    : [];

  let mediaType: MediaType = 'webcomic';
  if (origLang === 'ko') mediaType = 'manhwa';
  else if (origLang === 'zh' || origLang === 'zh-hk') mediaType = 'manhua';
  else if (origLang === 'ja') mediaType = 'manga';
  else mediaType = 'webcomic';

  const rels = Array.isArray(item?.relationships) ? item.relationships : [];
  const coverRel = rels.find((r: any) => r?.type === 'cover_art' && typeof r?.attributes?.fileName === 'string');
  const coverFile = coverRel?.attributes?.fileName ? String(coverRel.attributes.fileName) : '';
  const coverUrl = coverFile
    ? safeHttpUrl(`https://uploads.mangadex.org/covers/${encodeURIComponent(id)}/${encodeURIComponent(coverFile)}.512.jpg`)
    : '';

  const creatorNames = rels
    .filter((r: any) => (r?.type === 'author' || r?.type === 'artist') && typeof r?.attributes?.name === 'string')
    .map((r: any) => r.attributes.name.trim())
    .filter((name: string, idx: number, arr: string[]) => name.length > 0 && arr.indexOf(name) === idx)
    .slice(0, 2);

  const lastChapterNum =
    typeof attrs.lastChapter === 'string' && /^\d+$/.test(attrs.lastChapter.trim())
      ? Number.parseInt(attrs.lastChapter.trim(), 10)
      : null;
  const lastVolumeNum =
    typeof attrs.lastVolume === 'string' && /^\d+$/.test(attrs.lastVolume.trim())
      ? Number.parseInt(attrs.lastVolume.trim(), 10)
      : null;
  const yearNum =
    typeof attrs.year === 'number' && attrs.year >= 1900 && attrs.year <= 2100 ? attrs.year : null;

  return {
    title,
    altTitle,
    mediaType,
    progressTotal: lastChapterNum && lastChapterNum > 0 ? lastChapterNum : null,
    progressUnit: 'chapters',
    volumeTotal: lastVolumeNum && lastVolumeNum > 0 ? lastVolumeNum : null,
    releaseYear: yearNum,
    creator: cleanText(creatorNames.join(', '), 120),
    coverUrl,
    sourceUrl: safeHttpUrl(`https://mangadex.org/title/${encodeURIComponent(id)}`),
    sourceProvider: 'MangaDex',
    synopsis: cleanText(pickMangaDexLocalized(attrs.description), 1800),
    tags: sanitizeTags(rawTags),
    externalScore: null,
  };
}

async function searchMangaDex(query: string, type: MediaType | 'all', limit = 6): Promise<NormalizedMetadata[]> {
  const url = new URL('https://api.mangadex.org/manga');
  url.searchParams.set('title', query);
  url.searchParams.set('limit', String(Math.min(Math.max(limit, 1), 10)));
  url.searchParams.append('includes[]', 'cover_art');
  url.searchParams.append('includes[]', 'author');
  url.searchParams.append('includes[]', 'artist');
  url.searchParams.append('contentRating[]', 'safe');
  url.searchParams.append('contentRating[]', 'suggestive');
  if (type === 'manhwa') url.searchParams.append('originalLanguage[]', 'ko');
  else if (type === 'manhua') {
    url.searchParams.append('originalLanguage[]', 'zh');
    url.searchParams.append('originalLanguage[]', 'zh-hk');
  } else if (type === 'manga') url.searchParams.append('originalLanguage[]', 'ja');

  const res = await fetchWithTimeout(
    url.toString(),
    { headers: { Accept: 'application/json', 'User-Agent': DEFAULT_HEADERS['User-Agent'] } },
    7000
  );
  if (!res.ok) return [];
  const data = await res.json();
  const list = Array.isArray(data?.data) ? data.data : [];
  const mapped = list
    .map(mapMangaDexItem)
    .filter((m: NormalizedMetadata | null): m is NormalizedMetadata => Boolean(m));

  if (type === 'webcomic') {
    const exactWeb = mapped.filter((m: NormalizedMetadata) => m.mediaType === 'webcomic');
    return exactWeb.length > 0 ? exactWeb : mapped;
  }
  return mapped;
}

async function fetchMangaDexById(uuid: string): Promise<NormalizedMetadata | null> {
  const url = new URL(`https://api.mangadex.org/manga/${encodeURIComponent(uuid)}`);
  url.searchParams.append('includes[]', 'cover_art');
  url.searchParams.append('includes[]', 'author');
  url.searchParams.append('includes[]', 'artist');

  const res = await fetchWithTimeout(
    url.toString(),
    { headers: { Accept: 'application/json', 'User-Agent': DEFAULT_HEADERS['User-Agent'] } },
    7000
  );
  if (!res.ok) return null;
  const data = await res.json();
  return data?.data ? mapMangaDexItem(data.data) : null;
}

// ---- Wikipedia Provider (Web Novels, Webcomics, Light Novels & General Media) ----
const WIKI_GENRE_KEYWORDS = [
  'Dark fantasy',
  'Progression fantasy',
  'High fantasy',
  'Urban fantasy',
  'Science fiction',
  'Sci-fi',
  'Fantasy',
  'LitRPG',
  'Isekai',
  'Xianxia',
  'Wuxia',
  'Cultivation',
  'Action',
  'Adventure',
  'Horror',
  'Mystery',
  'Thriller',
  'Romance',
  'Comedy',
  'Drama',
  'Supernatural',
  'Post-apocalyptic',
  'Dystopian',
  'Cyberpunk',
  'Historical',
  'Web novel',
  'Webcomic',
];

function inferMediaTypeFromWiki(description: string, extract: string): MediaType | null {
  const combined = `${description} ${extract.slice(0, 320)}`.toLowerCase();
  if (/\bwebcomic\b|\bwebtoon\b|\bdigital comic\b/.test(combined)) return 'webcomic';
  if (/\bmanhwa\b|\bsouth korean comic\b|\bkorean comic\b/.test(combined)) return 'manhwa';
  if (/\bmanhua\b|\bchinese comic\b/.test(combined)) return 'manhua';
  if (/\bweb novel\b|\bwebnovel\b|\bserialized on webnovel\b|\bserialized on royal road\b|\bsyose?tu\b/.test(combined)) return 'webnovel';
  if (/\blight novel\b|\bnovel\b|\bnovella\b|\bbook series\b|\bwritten by\b/.test(combined)) return 'novel';
  if (/\bmanga\b/.test(combined)) return 'manga';
  if (/\banime\b|\banimated television series\b/.test(combined)) return 'anime';
  if (/\bvideo game\b|\baction role-playing\b|\brole-playing game\b|\bmultiplayer online\b/.test(combined)) return 'game';
  return null;
}

function extractWikiCreator(description: string, extract: string): string {
  const fromDesc = description.match(/\bby\s+([^,.;(]+)/i)?.[1];
  if (fromDesc) return cleanText(fromDesc, 120);
  const fromExtract = extract.match(/(?:written|created|authored|developed)\s+by\s+([^.,;(]+)/i)?.[1];
  if (!fromExtract) return '';
  const penName = fromExtract.match(/pen name\s+([A-Za-z0-9_ -]+)/i)?.[1];
  return cleanText(penName || fromExtract, 120);
}

function extractWikiTags(description: string, extract: string): string[] {
  const hay = `${description} ${extract.slice(0, 420)}`.toLowerCase();
  const matched = WIKI_GENRE_KEYWORDS.filter((kw) => hay.includes(kw.toLowerCase()));
  return sanitizeTags(matched);
}

async function fetchWikipediaSummary(title: string, allowGeneric = false): Promise<NormalizedMetadata | null> {
  const slug = title.trim().replace(/\s+/g, '_');
  if (!slug) return null;

  const res = await fetchWithTimeout(
    `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(slug)}`,
    { headers: { Accept: 'application/json', 'User-Agent': DEFAULT_HEADERS['User-Agent'] } },
    6000
  );
  if (!res.ok) return null;
  const s = await res.json();
  if (!s || s.type === 'disambiguation' || !s.title) return null;

  const description = typeof s.description === 'string' ? s.description : '';
  const extract = typeof s.extract === 'string' ? s.extract : '';
  const inferred = inferMediaTypeFromWiki(description, extract);
  if (!inferred && !allowGeneric) return null;

  const mediaType: MediaType = inferred || inferMediaTypeFromContext(s?.content_urls?.desktop?.page || '', `${s.title} ${description} ${extract}`);
  const yearMatch = extract.match(/\b(19|20)\d{2}\b/);

  return {
    title: cleanText(s.title, 200),
    altTitle: '',
    mediaType,
    progressTotal: null,
    progressUnit: defaultUnitForType(mediaType),
    volumeTotal: null,
    releaseYear: yearMatch ? Number.parseInt(yearMatch[0], 10) : null,
    creator: extractWikiCreator(description, extract),
    coverUrl: safeHttpUrl(s?.thumbnail?.source || s?.originalimage?.source || ''),
    sourceUrl: safeHttpUrl(s?.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${encodeURIComponent(slug)}`),
    sourceProvider: 'Wikipedia',
    synopsis: cleanText(extract || description, 1800),
    tags: extractWikiTags(description, extract),
    externalScore: null,
  };
}

async function searchWikipediaMedia(
  query: string,
  filterType: MediaType | 'all',
  limit = 4
): Promise<NormalizedMetadata[]> {
  const url = new URL('https://en.wikipedia.org/w/api.php');
  url.searchParams.set('action', 'query');
  url.searchParams.set('list', 'search');
  url.searchParams.set('srsearch', query);
  url.searchParams.set('format', 'json');
  url.searchParams.set('srlimit', '6');
  url.searchParams.set('utf8', '1');

  const res = await fetchWithTimeout(
    url.toString(),
    { headers: { Accept: 'application/json', 'User-Agent': DEFAULT_HEADERS['User-Agent'] } },
    6500
  );
  if (!res.ok) return [];
  const data = await res.json();
  const hits: any[] = Array.isArray(data?.query?.search) ? data.query.search : [];
  if (!hits.length) return [];

  const qLower = query.toLowerCase();
  const mediaHintRegex =
    /web novel|webcomic|webtoon|light novel|novel|manhwa|manhua|manga|anime|comic|video game|role-playing|fantasy|sci-fi|fiction|serialized|book/i;

  const candidates = hits
    .filter((h) => {
      const t = String(h?.title || '');
      const snippet = String(h?.snippet || '');
      return mediaHintRegex.test(`${t} ${snippet}`) || t.toLowerCase().includes(qLower);
    })
    .slice(0, 5);

  const summaries = await Promise.all(
    candidates.map((h) => fetchWikipediaSummary(String(h.title), false).catch(() => null))
  );

  const valid = summaries.filter((s): s is NormalizedMetadata => Boolean(s));
  const filtered =
    filterType === 'all' ? valid : valid.filter((s) => s.mediaType === filterType);

  return filtered.slice(0, limit);
}

// ---- Wuxiaworld Provider (Webnovels: Xianxia, Xuanhuan, Korean & Chinese Translations) ----
function mapWuxiaworldItem(item: any): NormalizedMetadata | null {
  const slug = typeof item?.slug === 'string' ? item.slug.trim() : '';
  const name = typeof item?.name === 'string' ? item.name.trim() : '';
  if (!slug || !name) return null;

  const year =
    typeof item?.timeCreated === 'number' && item.timeCreated > 0
      ? new Date(item.timeCreated * 1000).getUTCFullYear()
      : null;
  const chapterCount =
    typeof item?.chapterCount === 'number' && item.chapterCount > 0 ? item.chapterCount : null;
  const score =
    typeof item?.reviewScore === 'number' && item.reviewScore > 0
      ? Math.min(10, Math.round(item.reviewScore * 100) / 10)
      : null;

  const rawGenres = Array.isArray(item?.genres) ? item.genres : [];
  const rawTags = Array.isArray(item?.tags) ? item.tags : [];

  return {
    title: cleanText(name, 200),
    altTitle: '',
    mediaType: 'webnovel',
    progressTotal: chapterCount,
    progressUnit: 'chapters',
    volumeTotal: null,
    releaseYear: year && year >= 1990 && year <= 2100 ? year : null,
    creator: '',
    coverUrl: safeHttpUrl(item?.coverUrl || ''),
    sourceUrl: safeHttpUrl(`https://www.wuxiaworld.com/novel/${encodeURIComponent(slug)}`),
    sourceProvider: 'Wuxiaworld',
    synopsis: cleanText(item?.synopsis || '', 1800),
    tags: sanitizeTags([...rawGenres, ...rawTags, 'Webnovel']),
    externalScore: score,
  };
}

async function searchWuxiaworld(query: string, limit = 6): Promise<NormalizedMetadata[]> {
  const url = new URL('https://www.wuxiaworld.com/api/novels/search');
  url.searchParams.set('query', query);
  url.searchParams.set('count', String(Math.min(Math.max(limit, 1), 10)));

  const res = await fetchWithTimeout(
    url.toString(),
    { headers: { Accept: 'application/json', 'User-Agent': DEFAULT_HEADERS['User-Agent'] } },
    6500
  );
  if (!res.ok) return [];
  const data = await res.json();
  const items = Array.isArray(data?.items) ? data.items : [];
  return items
    .map(mapWuxiaworldItem)
    .filter((m: NormalizedMetadata | null): m is NormalizedMetadata => Boolean(m));
}

async function fetchWuxiaworldBySlug(slug: string): Promise<NormalizedMetadata | null> {
  const matches = await searchWuxiaworld(slug, 6);
  const target = slug.toLowerCase();
  return matches.find((m) => m.sourceUrl.toLowerCase().endsWith(`/novel/${encodeURIComponent(target).toLowerCase()}`)) || matches[0] || null;
}

// ---- RanobeDB Provider (Light Novels & Web Novels Metadata Directory) ----
function parseRanobeYear(rawDate: unknown): number | null {
  if (typeof rawDate !== 'number' || rawDate < 19000000) return null;
  const yr = Math.floor(rawDate / 10000);
  return yr >= 1900 && yr <= 2100 ? yr : null;
}

function mapRanobeSeries(s: any, preferType: MediaType): NormalizedMetadata | null {
  const id = Number(s?.id);
  const title = cleanText(s?.title || s?.romaji_orig || s?.title_orig || '', 200);
  if (!Number.isFinite(id) || id <= 0 || !title) return null;

  const alt = cleanText(
    s?.romaji_orig && s.romaji_orig !== title ? s.romaji_orig : s?.title_orig || '',
    200
  );
  const imgFile = s?.book?.image?.filename || s?.image?.filename || '';
  const coverUrl =
    typeof imgFile === 'string' && imgFile.trim()
      ? safeHttpUrl(`https://images.ranobedb.org/${encodeURIComponent(imgFile.trim())}`)
      : '';
  const volCount =
    typeof s?.volumes?.count === 'number' && s.volumes.count > 0
      ? s.volumes.count
      : typeof s?.c_num_books === 'number' && s.c_num_books > 0
        ? s.c_num_books
        : null;
  const rawDesc =
    typeof s?.description === 'string' && s.description.trim()
      ? s.description
      : typeof s?.book_description?.description === 'string'
        ? s.book_description.description
        : '';
  const hasWebNovelLink = typeof s?.web_novel === 'string' && s.web_novel.startsWith('http');
  const mediaType: MediaType = preferType === 'webnovel' || hasWebNovelLink ? 'webnovel' : 'novel';

  return {
    title,
    altTitle: alt,
    mediaType,
    progressTotal: null,
    progressUnit: 'chapters',
    volumeTotal: volCount,
    releaseYear: parseRanobeYear(s?.c_start_date ?? s?.start_date),
    creator: '',
    coverUrl,
    sourceUrl: safeHttpUrl(`https://ranobedb.org/series/${id}`),
    sourceProvider: 'RanobeDB',
    synopsis: cleanText(rawDesc, 1800),
    tags: sanitizeTags([
      hasWebNovelLink ? 'Webnovel' : 'Light Novel',
      s?.olang === 'ja' ? 'Japanese' : s?.olang === 'ko' ? 'Korean' : s?.olang === 'zh' ? 'Chinese' : '',
    ]),
    externalScore: null,
  };
}

async function fetchRanobeDbById(id: number, preferType: MediaType = 'webnovel'): Promise<NormalizedMetadata | null> {
  const res = await fetchWithTimeout(
    `https://ranobedb.org/api/v0/series/${id}`,
    { headers: { Accept: 'application/json', 'User-Agent': DEFAULT_HEADERS['User-Agent'] } },
    6500
  );
  if (!res.ok) return null;
  const data = await res.json();
  return data?.series ? mapRanobeSeries(data.series, preferType) : null;
}

async function searchRanobeDb(
  query: string,
  limit = 5,
  preferType: MediaType = 'novel'
): Promise<NormalizedMetadata[]> {
  const url = new URL('https://ranobedb.org/api/v0/series');
  url.searchParams.set('q', query);
  url.searchParams.set('limit', String(Math.min(Math.max(limit, 1), 8)));

  const res = await fetchWithTimeout(
    url.toString(),
    { headers: { Accept: 'application/json', 'User-Agent': DEFAULT_HEADERS['User-Agent'] } },
    6500
  );
  if (!res.ok) return [];
  const data = await res.json();
  const list: any[] = Array.isArray(data?.series) ? data.series.slice(0, limit) : [];

  const enriched = await Promise.all(
    list.map(async (entry, idx) => {
      const id = Number(entry?.id);
      const base = mapRanobeSeries(entry, preferType);
      if (!base) return null;
      if (idx < 3 && Number.isFinite(id) && id > 0) {
        try {
          const detail = await fetchRanobeDbById(id, preferType);
          if (detail) {
            return {
              ...detail,
              coverUrl: detail.coverUrl || base.coverUrl,
              volumeTotal: detail.volumeTotal ?? base.volumeTotal,
            };
          }
        } catch {
          // Fall back to summary row
        }
      }
      return base;
    })
  );

  return enriched.filter((m): m is NormalizedMetadata => Boolean(m));
}

// ---- Generic HTML OpenGraph / Twitter / JSON-LD Metadata Scraper ----
function extractMetaContent(html: string, keys: string[]): string {
  const metaRegex = /<meta\s+[^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = metaRegex.exec(html)) !== null) {
    const tag = match[0];
    const attrKey =
      tag.match(/(?:property|name)\s*=\s*["']([^"']+)["']/i)?.[1]?.toLowerCase() || '';
    if (!keys.includes(attrKey)) continue;
    const content = tag.match(/content\s*=\s*["']([^"']*)["']/i)?.[1];
    if (content) return decodeHtmlEntities(content).trim();
  }
  return '';
}

function extractTitleTag(html: string): string {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return m ? cleanText(m[1], 200) : '';
}

function extractJsonLd(html: string): any[] {
  const out: any[] = [];
  const regex = /<script\s+[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(m[1].trim());
      if (Array.isArray(parsed)) out.push(...parsed);
      else if (parsed && Array.isArray(parsed['@graph'])) out.push(...parsed['@graph']);
      else if (parsed) out.push(parsed);
    } catch {
      // Ignore invalid JSON-LD blocks
    }
  }
  return out;
}

function inferMediaTypeFromContext(urlStr: string, text: string): MediaType {
  const combined = `${urlStr} ${text}`.toLowerCase();
  if (/store\.steampowered|igdb|rawg|gog\.com|epicgames|playstation|nintendo|xbox|video game|rpg|action game/.test(combined)) {
    return 'game';
  }
  if (/manhwa|korean comic/.test(combined)) return 'manhwa';
  if (/manhua|chinese comic|wuxia|xianxia|cultivation/.test(combined)) return 'manhua';
  if (/webcomic|webtoons\.com|tapas\.io\/series|mangadex\.org/.test(combined)) return 'webcomic';
  if (/webnovel\.com|royalroad\.com|novelupdates\.com|wuxiaworld\.com|scribblehub\.com|syosetu\.com|ranobedb\.org|honeyfeed\.fm|web novel|webnovel/.test(combined)) {
    return 'webnovel';
  }
  if (/light novel|openlibrary|goodreads|novel|isbn|hardcover/.test(combined)) {
    return 'novel';
  }
  if (/anime|crunchyroll|episode|ova|myanimelist\.net\/anime|anilist\.co\/anime/.test(combined)) {
    return 'anime';
  }
  return 'manga';
}

function resolveCoverUrl(raw: string, baseUrl: string): string {
  if (!raw) return '';
  try {
    const resolved = new URL(raw, baseUrl);
    if (resolved.protocol !== 'https:' && resolved.protocol !== 'http:') return '';
    return resolved.toString().slice(0, 500);
  } catch {
    return '';
  }
}

const scrapeBodySchema = z.object({
  url: z.string().trim().min(8).max(500),
});

// ---- Express App ----
const app = express();
app.disable('x-powered-by');
app.use((_req, res, next) => {
  // Allow Google / Firebase Auth popups to communicate back to the app window
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  next();
});
app.use(express.json({ limit: '64kb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Cached GitHub Release lookup for in-app update notifications
let cachedRelease: { slug: string; fetchedAt: number; payload: Record<string, unknown> } | null = null;

function extractGithubRepoSlug(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return '';
    const host = parsed.hostname.toLowerCase();
    if (host !== 'github.com' && host !== 'www.github.com') return '';
    const parts = parsed.pathname.replace(/\/+$/, '').replace(/\.git$/i, '').split('/').filter(Boolean);
    if (parts.length !== 2) return '';
    const slug = `${parts[0]}/${parts[1]}`;
    return /^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/.test(slug) ? slug : '';
  } catch {
    return '';
  }
}

app.get('/api/app/latest-release', async (_req, res) => {
  const slug = extractGithubRepoSlug(process.env.GITHUB_REPO || process.env.VITE_GITHUB_REPO_URL || '');
  if (!slug) {
    res.json({ configured: false });
    return;
  }
  const now = Date.now();
  if (cachedRelease && cachedRelease.slug === slug && now - cachedRelease.fetchedAt < 10 * 60_000) {
    res.json(cachedRelease.payload);
    return;
  }
  try {
    const r = await fetchWithTimeout(
      `https://api.github.com/repos/${slug}/releases/latest`,
      {
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': DEFAULT_HEADERS['User-Agent'],
        },
      },
      6000
    );
    if (!r.ok) {
      res.json({ configured: true, repo: slug, available: false });
      return;
    }
    const data = (await r.json()) as Record<string, unknown>;
    const tagName = typeof data.tag_name === 'string' ? data.tag_name : '';
    const version = tagName.replace(/^v/i, '');
    const releaseUrl = safeHttpUrl(typeof data.html_url === 'string' ? data.html_url : '');
    const assets = Array.isArray(data.assets) ? data.assets : [];
    const setupAsset = assets.find(
      (a: unknown) =>
        a &&
        typeof a === 'object' &&
        typeof (a as { name?: unknown }).name === 'string' &&
        /setup.*\.exe$/i.test((a as { name: string }).name)
    ) as { name?: string; browser_download_url?: string } | undefined;
    const portableAsset = assets.find(
      (a: unknown) =>
        a &&
        typeof a === 'object' &&
        typeof (a as { name?: unknown }).name === 'string' &&
        /portable.*\.exe$/i.test((a as { name: string }).name)
    ) as { name?: string; browser_download_url?: string } | undefined;

    const payload = {
      configured: true,
      repo: slug,
      available: Boolean(version),
      tagName,
      version,
      releaseUrl,
      setupUrl: safeHttpUrl(setupAsset?.browser_download_url || ''),
      setupName: setupAsset?.name || '',
      portableUrl: safeHttpUrl(portableAsset?.browser_download_url || ''),
      portableName: portableAsset?.name || '',
      publishedAt: typeof data.published_at === 'string' ? data.published_at : null,
    };
    cachedRelease = { slug, fetchedAt: now, payload };
    res.json(payload);
  } catch {
    res.json({ configured: true, repo: slug, available: false });
  }
});

app.get('/api/metadata/search', async (req, res) => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkRateLimit(ip)) {
    res.status(429).json({ error: 'Too many lookup requests. Please wait a moment.' });
    return;
  }

  const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const rawType = typeof req.query.type === 'string' ? req.query.type.trim().toLowerCase() : 'all';

  if (rawQuery.length < 2 || rawQuery.length > 120) {
    res.status(400).json({ error: 'Search query must be between 2 and 120 characters.' });
    return;
  }

  const filterType: MediaType | 'all' =
    rawType !== 'all' && VALID_MEDIA_TYPES.has(rawType as MediaType)
      ? (rawType as MediaType)
      : 'all';

  try {
    const dedupeResults = (list: NormalizedMetadata[]): NormalizedMetadata[] => {
      const seen = new Set<string>();
      const out: NormalizedMetadata[] = [];
      for (const item of list) {
        const normTitle = item.title.toLowerCase().replace(/[^a-z0-9\u3000-\u9fff\uac00-\ud7af]+/g, ' ').trim();
        const key = `${item.mediaType}::${normTitle}`;
        if (!normTitle || seen.has(key)) continue;
        seen.add(key);
        out.push(item);
      }
      return out;
    };

    let upstreamAttempts = 0;
    let upstreamFailures = 0;
    const track = async <T,>(promise: Promise<T[]>): Promise<T[]> => {
      upstreamAttempts += 1;
      try {
        return await promise;
      } catch (err) {
        upstreamFailures += 1;
        console.warn('Metadata provider error:', err instanceof Error ? err.message : err);
        return [];
      }
    };

    let results: NormalizedMetadata[] = [];

    if (filterType === 'game') {
      const [steam, wiki] = await Promise.all([
        track(searchSteamGames(rawQuery, 8)),
        track(searchWikipediaMedia(rawQuery, 'game', 3)),
      ]);
      results = dedupeResults([...steam, ...wiki]);
    } else if (filterType === 'webcomic') {
      const [dex, wiki, ani] = await Promise.all([
        track(searchMangaDex(rawQuery, 'webcomic', 8)),
        track(searchWikipediaMedia(rawQuery, 'webcomic', 3)),
        track(searchAniList(rawQuery, 'webcomic', 4)),
      ]);
      results = dedupeResults([...dex, ...wiki, ...ani]);
    } else if (filterType === 'webnovel') {
      const [wuxia, wikiWeb, ranobe, aniNovels, openLib] = await Promise.all([
        track(searchWuxiaworld(rawQuery, 6)),
        track(searchWikipediaMedia(rawQuery, 'webnovel', 4)),
        track(searchRanobeDb(rawQuery, 4, 'webnovel')),
        track(searchAniList(rawQuery, 'novel', 4)),
        track(searchOpenLibrary(rawQuery, 3)),
      ]);
      results = dedupeResults([...wuxia, ...wikiWeb, ...ranobe, ...aniNovels, ...openLib]);
    } else if (filterType === 'novel') {
      const [aniNovels, ranobe, wikiNovels, openLib] = await Promise.all([
        track(searchAniList(rawQuery, 'novel', 5)),
        track(searchRanobeDb(rawQuery, 4, 'novel')),
        track(searchWikipediaMedia(rawQuery, 'novel', 4)),
        track(searchOpenLibrary(rawQuery, 5)),
      ]);
      results = dedupeResults([...aniNovels, ...ranobe, ...wikiNovels, ...openLib]);
    } else if (filterType === 'all') {
      const [ani, wuxia, wiki, ranobe, dex, steam, books] = await Promise.all([
        track(searchAniList(rawQuery, 'all', 6)),
        track(searchWuxiaworld(rawQuery, 3)),
        track(searchWikipediaMedia(rawQuery, 'all', 4)),
        track(searchRanobeDb(rawQuery, 3, 'novel')),
        track(searchMangaDex(rawQuery, 'all', 4)),
        track(searchSteamGames(rawQuery, 3)),
        track(searchOpenLibrary(rawQuery, 3)),
      ]);
      // Prioritize AniList hits plus distinct webnovel/webcomic/book/game matches
      results = dedupeResults([...ani, ...wuxia, ...wiki, ...ranobe, ...dex, ...books, ...steam]);
    } else if (filterType === 'anime') {
      results = await track(searchAniList(rawQuery, 'anime', 8));
      if (results.length < 2) {
        const [jikan, wiki] = await Promise.all([
          track(searchJikan(rawQuery, 'anime', 5)),
          track(searchWikipediaMedia(rawQuery, 'anime', 3)),
        ]);
        results = dedupeResults([...results, ...jikan, ...wiki]);
      }
    } else {
      const [ani, dex] = await Promise.all([
        track(searchAniList(rawQuery, filterType, 6)),
        track(searchMangaDex(rawQuery, filterType, 5)),
      ]);
      results = dedupeResults([...ani, ...dex]);
      if (results.length < 4) {
        const jikan = await track(searchJikan(rawQuery, filterType, 5));
        results = dedupeResults([...results, ...jikan]);
      }
    }

    if (results.length === 0 && upstreamAttempts > 0 && upstreamFailures === upstreamAttempts) {
      res.status(502).json({
        error: 'Unable to reach online catalogs right now. Check your internet connection or restart the server with network access.',
      });
      return;
    }

    res.json({ results: results.slice(0, 16) });
  } catch (err) {
    console.error('Metadata search error:', err);
    res.status(502).json({ error: 'Unable to fetch metadata from external sources right now.' });
  }
});

const ANILIST_LINKS_QUERY = `
query ($search: String, $type: MediaType) {
  Media(search: $search, type: $type) {
    title { english romaji }
    externalLinks { site url type }
  }
}
`;

app.get('/api/metadata/links', async (req, res) => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkRateLimit(ip)) {
    res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
    return;
  }

  const rawTitle = typeof req.query.title === 'string' ? req.query.title.trim() : '';
  const rawType = typeof req.query.type === 'string' ? req.query.type.trim().toLowerCase() : 'manga';

  if (rawTitle.length < 2 || rawTitle.length > 200) {
    res.status(400).json({ error: 'Invalid title.' });
    return;
  }

  const mediaType: MediaType = VALID_MEDIA_TYPES.has(rawType as MediaType)
    ? (rawType as MediaType)
    : 'manga';
  const kind: 'watch' | 'read' | 'play' =
    mediaType === 'anime' ? 'watch' : mediaType === 'game' ? 'play' : 'read';

  type DirectLink = { site: string; url: string; kind: 'watch' | 'read' | 'play' };
  const collected: DirectLink[] = [];
  const seen = new Set<string>();
  const pushLink = (site: string, rawUrl: string) => {
    const safe = safeHttpUrl(rawUrl);
    const label = cleanText(site, 40);
    if (!safe || !label) return;
    const key = label.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    collected.push({ site: label, url: safe, kind });
  };

  try {
    if (mediaType === 'game') {
      const steamHits = await searchSteamGames(rawTitle, 2).catch(() => []);
      for (const hit of steamHits) {
        if (hit.title.toLowerCase().includes(rawTitle.toLowerCase().slice(0, 6)) && hit.sourceUrl) {
          pushLink('Steam', hit.sourceUrl);
        }
      }
    } else {
      const aniTask = (async () => {
        const aniType = mediaType === 'anime' ? 'ANIME' : 'MANGA';
        const r = await fetchWithTimeout(
          'https://graphql.anilist.co',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
              'User-Agent': DEFAULT_HEADERS['User-Agent'],
            },
            body: JSON.stringify({
              query: ANILIST_LINKS_QUERY,
              variables: { search: rawTitle, type: aniType },
            }),
          },
          6000
        );
        if (!r.ok) return;
        const json = await r.json();
        const media = json?.data?.Media;
        if (!media) return;
        const links = Array.isArray(media.externalLinks) ? media.externalLinks : [];
        const qNorm = rawTitle.toLowerCase().replace(/[^a-z0-9]+/g, '');
        const engNorm = String(media?.title?.english || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
        const romNorm = String(media?.title?.romaji || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
        const matches =
          (engNorm && (engNorm.includes(qNorm) || qNorm.includes(engNorm))) ||
          (romNorm && (romNorm.includes(qNorm) || qNorm.includes(romNorm)));
        if (!matches) return;
        for (const ext of links) {
          if (ext?.type === 'STREAMING' && typeof ext?.site === 'string' && typeof ext?.url === 'string') {
            pushLink(ext.site, ext.url);
          }
        }
      })().catch(() => {});

      const extraTasks: Promise<unknown>[] = [aniTask];

      if (mediaType === 'webnovel' || mediaType === 'novel') {
        extraTasks.push(
          searchWuxiaworld(rawTitle, 3)
            .then((hits) => {
              const qLow = rawTitle.toLowerCase();
              const exact = hits.find((h) => h.title.toLowerCase() === qLow || h.title.toLowerCase().includes(qLow));
              if (exact?.sourceUrl) pushLink('Wuxiaworld', exact.sourceUrl);
            })
            .catch(() => {})
        );
        extraTasks.push(
          (async () => {
            const hits = await searchRanobeDb(rawTitle, 2, mediaType);
            const first = hits[0];
            if (first?.title && first.title.toLowerCase().includes(rawTitle.toLowerCase().slice(0, 6))) {
              pushLink('RanobeDB', first.sourceUrl);
            }
          })().catch(() => {})
        );
      }

      if (['manga', 'manhwa', 'manhua', 'webcomic'].includes(mediaType)) {
        extraTasks.push(
          searchMangaDex(rawTitle, mediaType, 2)
            .then((hits) => {
              const qLow = rawTitle.toLowerCase();
              const exact = hits.find((h) => h.title.toLowerCase() === qLow || h.title.toLowerCase().includes(qLow));
              if (exact?.sourceUrl) pushLink('MangaDex', exact.sourceUrl);
            })
            .catch(() => {})
        );
      }

      await Promise.all(extraTasks);
    }

    res.json({ links: collected.slice(0, 10) });
  } catch {
    res.json({ links: [] });
  }
});

const ANILIST_RECS_QUERY = `
query ($search: String, $type: MediaType) {
  Media(search: $search, type: $type) {
    title { english romaji }
    recommendations(sort: RATING_DESC, perPage: 6) {
      nodes {
        rating
        mediaRecommendation {
          id
          siteUrl
          type
          format
          countryOfOrigin
          title { english romaji native }
          coverImage { large extraLarge }
          description(asHtml: false)
          chapters
          volumes
          episodes
          genres
          tags { name isMediaSpoiler }
          averageScore
          startDate { year }
          studios(isMain: true) { nodes { name } }
          staff(perPage: 2) { edges { role node { name { full } } } }
        }
      }
    }
  }
}
`;

const ANILIST_GENRE_QUERY = `
query ($type: MediaType, $genres: [String], $countryOfOrigin: CountryCode, $format: MediaFormat, $perPage: Int) {
  Page(page: 1, perPage: $perPage) {
    media(type: $type, genre_in: $genres, countryOfOrigin: $countryOfOrigin, format: $format, sort: POPULARITY_DESC) {
      id
      siteUrl
      type
      format
      countryOfOrigin
      title { english romaji native }
      coverImage { large extraLarge }
      description(asHtml: false)
      chapters
      volumes
      episodes
      genres
      tags { name isMediaSpoiler }
      averageScore
      startDate { year }
      studios(isMain: true) { nodes { name } }
      staff(perPage: 2) { edges { role node { name { full } } } }
    }
  }
}
`;

const VALID_ANILIST_GENRES = new Map<string, string>([
  ['action', 'Action'],
  ['adventure', 'Adventure'],
  ['comedy', 'Comedy'],
  ['drama', 'Drama'],
  ['ecchi', 'Ecchi'],
  ['fantasy', 'Fantasy'],
  ['horror', 'Horror'],
  ['mahou shoujo', 'Mahou Shoujo'],
  ['mecha', 'Mecha'],
  ['music', 'Music'],
  ['mystery', 'Mystery'],
  ['psychological', 'Psychological'],
  ['romance', 'Romance'],
  ['sci-fi', 'Sci-Fi'],
  ['science fiction', 'Sci-Fi'],
  ['slice of life', 'Slice of Life'],
  ['sports', 'Sports'],
  ['supernatural', 'Supernatural'],
  ['thriller', 'Thriller'],
  ['dark fantasy', 'Fantasy'],
  ['progression fantasy', 'Fantasy'],
  ['xianxia', 'Action'],
  ['wuxia', 'Action'],
  ['cultivation', 'Fantasy'],
  ['litrpg', 'Fantasy'],
  ['isekai', 'Fantasy'],
  ['rpg', 'Fantasy'],
]);

const recBodySchema = z.object({
  seeds: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(200),
        mediaType: z.enum(['anime', 'manga', 'manhwa', 'manhua', 'webcomic', 'webnovel', 'novel', 'game']),
        tags: z.array(z.string().trim().max(40)).max(15).optional().default([]),
        rating: z.number().min(0).max(10).nullable().optional(),
      })
    )
    .min(1)
    .max(8),
  excludeTitles: z.array(z.string().trim().max(200)).max(250).optional().default([]),
  targetType: z
    .enum(['all', 'anime', 'manga', 'manhwa', 'manhua', 'webcomic', 'webnovel', 'novel', 'game'])
    .optional()
    .default('all'),
  limit: z.number().int().min(1).max(24).optional().default(16),
});

function normalizeTitleKey(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9\u3000-\u9fff\uac00-\ud7af]+/g, ' ').trim();
}

function recVerbForType(t: MediaType): string {
  if (t === 'anime') return 'watched';
  if (t === 'game') return 'played';
  return 'read';
}

function formatTypeLabel(t: MediaType): string {
  switch (t) {
    case 'manhwa':
      return 'Manhwa';
    case 'manhua':
      return 'Manhua';
    case 'manga':
      return 'Manga';
    case 'webcomic':
      return 'Webcomic';
    case 'webnovel':
      return 'Webnovel';
    case 'novel':
      return 'Novel';
    case 'anime':
      return 'Anime';
    case 'game':
      return 'Game';
  }
}

app.post('/api/metadata/recommendations', async (req, res) => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkRateLimit(ip, 30)) {
    res.status(429).json({ error: 'Too many recommendation requests. Please wait a moment.' });
    return;
  }

  const parsed = recBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid recommendation request.' });
    return;
  }

  const { seeds, excludeTitles, targetType, limit } = parsed.data;
  const excludeSet = new Set<string>();
  for (const t of excludeTitles) {
    const k = normalizeTitleKey(t);
    if (k) excludeSet.add(k);
  }
  for (const s of seeds) {
    const k = normalizeTitleKey(s.title);
    if (k) excludeSet.add(k);
  }

  type RecItem = NormalizedMetadata & { reason: string };
  const collected: RecItem[] = [];
  const seenKeys = new Set<string>();

  const pushRec = (item: NormalizedMetadata, reason: string) => {
    const normTitle = normalizeTitleKey(item.title);
    if (!normTitle || excludeSet.has(normTitle)) return;
    if (targetType !== 'all' && item.mediaType !== targetType) return;
    const key = `${item.mediaType}::${normTitle}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    collected.push({ ...item, reason });
  };

  // Compute user's top AniList-compatible genres from all seed tags
  const genreCounts = new Map<string, number>();
  const rawTagCounts = new Map<string, number>();
  for (const s of seeds) {
    for (const rawTag of s.tags || []) {
      const low = rawTag.toLowerCase();
      rawTagCounts.set(rawTag, (rawTagCounts.get(rawTag) ?? 0) + 1);
      const mapped = VALID_ANILIST_GENRES.get(low);
      if (mapped) genreCounts.set(mapped, (genreCounts.get(mapped) ?? 0) + 1);
    }
  }
  const topGenres = [...genreCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([g]) => g);
  const topRawTags = [...rawTagCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([t]) => t);

  try {
    // 1. Direct AniList "Because you read/watched X" recommendations for top 4 non-game seeds
    const aniSeeds = seeds.filter((s) => s.mediaType !== 'game').slice(0, 4);
    const aniRecTasks = aniSeeds.map(async (seed) => {
      const aniType = seed.mediaType === 'anime' ? 'ANIME' : 'MANGA';
      const r = await fetchWithTimeout(
        'https://graphql.anilist.co',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'User-Agent': DEFAULT_HEADERS['User-Agent'],
          },
          body: JSON.stringify({
            query: ANILIST_RECS_QUERY,
            variables: { search: seed.title, type: aniType },
          }),
        },
        6500
      );
      if (!r.ok) return [] as RecItem[];
      const json = await r.json();
      const media = json?.data?.Media;
      if (!media) return [] as RecItem[];
      const nodes = Array.isArray(media?.recommendations?.nodes) ? media.recommendations.nodes : [];
      const out: RecItem[] = [];
      for (const n of nodes) {
        const rec = n?.mediaRecommendation;
        if (!rec) continue;
        const mapped = mapAniListMedia(rec);
        const recType = formatTypeLabel(mapped.mediaType);
        const seedType = formatTypeLabel(seed.mediaType);
        out.push({
          ...mapped,
          reason:
            mapped.mediaType === seed.mediaType
              ? `${recType} · Because you ${recVerbForType(seed.mediaType)} ${seed.title}`
              : `${recType} · Because you ${recVerbForType(seed.mediaType)} ${seed.title} (${seedType})`,
        });
      }
      return out;
    });

    // 2. Webnovel discovery via Wuxiaworld & RanobeDB when user reads webnovels/novels or targets webnovel
    const wantsWebnovel =
      targetType === 'webnovel' ||
      (targetType === 'all' && seeds.some((s) => s.mediaType === 'webnovel' || s.mediaType === 'manhua'));
    const wuxiaTask: Promise<RecItem[]> = wantsWebnovel
      ? (async () => {
          const term =
            topRawTags.find((t) => /dark fantasy|cultivation|xianxia|xuanhuan|fantasy|action|mystery|romance|horror/i.test(t)) ||
            'Fantasy';
          const wuxiaHits = await searchWuxiaworld(term, 8).catch(() => []);
          const fallbackHits =
            wuxiaHits.length < 4 && term.toLowerCase() !== 'fantasy'
              ? await searchWuxiaworld('Fantasy', 6).catch(() => [])
              : [];
          return [...wuxiaHits, ...fallbackHits].map((h) => ({
            ...h,
            reason: 'Recommended Webnovel',
          }));
        })().catch(() => [])
      : Promise.resolve([]);

    // 2b. Game discovery via Steam when user plays games or targets game
    const wantsGame = targetType === 'game' || (targetType === 'all' && seeds.some((s) => s.mediaType === 'game'));
    const steamTask: Promise<RecItem[]> = wantsGame
      ? (async () => {
          const rawTerm =
            topRawTags.find((t) => /souls|roguelike|metroidvania|sci-fi|horror|strategy|adventure|fantasy|action/i.test(t)) ||
            'dark fantasy';
          const hits = await searchSteamGames(rawTerm, 8);
          return hits
            .filter((h) => !/\b(maker|soundtrack|ost|dlc|tool|engine|artbook|demo)\b/i.test(h.title))
            .map((h) => ({
              ...h,
              reason: 'Recommended Game',
            }));
        })().catch(() => [])
      : Promise.resolve([]);

    // 4. Genre popularity fallback from AniList (covers niche titles like Shadow Slave)
    const genreTask: Promise<RecItem[]> =
      topGenres.length > 0 && targetType !== 'game'
        ? (async () => {
            const variables: Record<string, unknown> = {
              genres: topGenres,
              perPage: 10,
              type: targetType === 'anime' ? 'ANIME' : 'MANGA',
            };
            if (targetType === 'manhwa') variables.countryOfOrigin = 'KR';
            else if (targetType === 'manhua') variables.countryOfOrigin = 'CN';
            else if (targetType === 'manga') variables.countryOfOrigin = 'JP';
            else if (targetType === 'webcomic') variables.countryOfOrigin = 'KR';
            else if (targetType === 'novel' || targetType === 'webnovel') variables.format = 'NOVEL';

            const r = await fetchWithTimeout(
              'https://graphql.anilist.co',
              {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Accept: 'application/json',
                  'User-Agent': DEFAULT_HEADERS['User-Agent'],
                },
                body: JSON.stringify({ query: ANILIST_GENRE_QUERY, variables }),
              },
              6500
            );
            if (!r.ok) return [] as RecItem[];
            const json = await r.json();
            const list = Array.isArray(json?.data?.Page?.media) ? json.data.Page.media : [];
            return list.map((m: any) => {
              const mapped = mapAniListMedia(m);
              const finalType: MediaType =
                targetType === 'webnovel' || targetType === 'webcomic'
                  ? targetType
                  : mapped.mediaType;
              return {
                ...mapped,
                mediaType: finalType,
                reason: `Recommended ${formatTypeLabel(finalType)}`,
              };
            });
          })().catch(() => [])
        : Promise.resolve([]);

    const [aniGroups, wuxiaRecs, steamRecs, genreRecs] = await Promise.all([
      Promise.all(aniRecTasks.map((p) => p.catch(() => [] as RecItem[]))),
      wuxiaTask,
      steamTask,
      genreTask,
    ]);

    // Interleave direct recommendations across seeds for balanced variety
    const maxLen = Math.max(0, ...aniGroups.map((g) => g.length));
    for (let i = 0; i < maxLen; i += 1) {
      for (const group of aniGroups) {
        if (group[i]) pushRec(group[i], group[i].reason);
      }
    }

    for (const item of wuxiaRecs) pushRec(item, item.reason);
    for (const item of steamRecs) pushRec(item, item.reason);
    for (const item of genreRecs) pushRec(item, item.reason);

    const topTypes = [...new Set(seeds.map((s) => formatTypeLabel(s.mediaType)))];

    res.json({
      recommendations: collected.slice(0, limit),
      topTypes,
    });
  } catch (err) {
    console.error('Recommendations error:', err);
    res.status(502).json({ error: 'Unable to load recommendations right now.' });
  }
});

// ---- Live Random Cover Showcase Endpoint (all 8 media categories) ----
interface ShowcaseEntry {
  id: string;
  title: string;
  mediaType: MediaType;
  coverUrl: string;
  fallbackCoverUrl?: string;
  sourceProvider: string;
  releaseYear: number | null;
  rating: number | null;
  creator: string;
  tags: string[];
}

const ANILIST_POPULAR_QUERY = `
query ($type: MediaType, $countryOfOrigin: CountryCode, $format: MediaFormat, $perPage: Int, $page: Int) {
  Page(page: $page, perPage: $perPage) {
    media(type: $type, countryOfOrigin: $countryOfOrigin, format: $format, isAdult: false, sort: [TRENDING_DESC, POPULARITY_DESC]) {
      id
      siteUrl
      type
      format
      countryOfOrigin
      title { english romaji native }
      coverImage { large extraLarge }
      description(asHtml: false)
      chapters
      volumes
      episodes
      genres
      tags { name isMediaSpoiler }
      averageScore
      startDate { year }
      studios(isMain: true) { nodes { name } }
      staff(perPage: 2) { edges { role node { name { full } } } }
    }
  }
}
`;

function shuffleEntries<T>(list: T[]): T[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

async function fetchAniListShowcase(
  mediaType: MediaType,
  perPage = 14
): Promise<ShowcaseEntry[]> {
  const variables: Record<string, unknown> = {
    perPage,
    page: Math.floor(Math.random() * 2) + 1,
  };
  if (mediaType === 'anime') {
    variables.type = 'ANIME';
  } else if (mediaType === 'manga') {
    variables.type = 'MANGA';
    variables.countryOfOrigin = 'JP';
  } else if (mediaType === 'manhwa') {
    variables.type = 'MANGA';
    variables.countryOfOrigin = 'KR';
  } else if (mediaType === 'manhua') {
    variables.type = 'MANGA';
    variables.countryOfOrigin = 'CN';
  } else if (mediaType === 'novel' || mediaType === 'webnovel') {
    variables.type = 'MANGA';
    variables.format = 'NOVEL';
  } else {
    variables.type = 'MANGA';
  }

  const r = await fetchWithTimeout(
    'https://graphql.anilist.co',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': DEFAULT_HEADERS['User-Agent'],
      },
      body: JSON.stringify({ query: ANILIST_POPULAR_QUERY, variables }),
    },
    6500
  );
  if (!r.ok) return [];
  const data = await r.json();
  const list = Array.isArray(data?.data?.Page?.media) ? data.data.Page.media : [];
  return list
    .map((m: any) => {
      const mapped = mapAniListMedia(m);
      if (!mapped.coverUrl) return null;
      return {
        id: `anilist-${mediaType}-${m?.id ?? mapped.title}`,
        title: mapped.title,
        mediaType,
        coverUrl: mapped.coverUrl,
        sourceProvider: 'AniList',
        releaseYear: mapped.releaseYear,
        rating: mapped.externalScore,
        creator: mapped.creator,
        tags: mapped.tags.slice(0, 4),
      } satisfies ShowcaseEntry;
    })
    .filter((entry: ShowcaseEntry | null): entry is ShowcaseEntry => Boolean(entry));
}

async function fetchSteamShowcase(): Promise<ShowcaseEntry[]> {
  const seen = new Set<number>();
  const out: ShowcaseEntry[] = [];

  const pushGame = (
    appId: number,
    rawTitle: string,
    headerFallback?: string,
    rating: number | null = null,
    provider = 'Steam'
  ) => {
    if (!Number.isFinite(appId) || appId <= 0 || seen.has(appId)) return;
    const title = cleanText(rawTitle || '', 120);
    if (
      !title ||
      /\b(steam deck|steam frame|steam controller|steam machine|valve index|bundle|soundtrack|dlc|season pass|expansion pass|pack|edition upgrade|demo|playtest|dedicated server)\b/i.test(
        title
      )
    ) {
      return;
    }
    seen.add(appId);
    const portraitUrl = safeHttpUrl(
      `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/library_600x900.jpg`
    );
    const fallbackUrl = safeHttpUrl(
      headerFallback || `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/header.jpg`
    );
    if (!portraitUrl && !fallbackUrl) return;
    out.push({
      id: `steam-${appId}`,
      title,
      mediaType: 'game',
      coverUrl: portraitUrl || fallbackUrl,
      fallbackCoverUrl: fallbackUrl || undefined,
      sourceProvider: provider,
      releaseYear: null,
      rating,
      creator: '',
      tags: ['Game'],
    });
  };

  const cheapSharkPage = Math.floor(Math.random() * 3);
  const [steamRes, cheapRes] = await Promise.allSettled([
    fetchWithTimeout(
      'https://store.steampowered.com/api/featuredcategories/?cc=US&l=english',
      { headers: { Accept: 'application/json' } },
      10_000
    ),
    fetchWithTimeout(
      `https://www.cheapshark.com/api/1.0/deals?pageSize=24&pageNumber=${cheapSharkPage}&sortBy=Metacritic&metacritic=80`,
      { headers: { Accept: 'application/json', 'User-Agent': DEFAULT_HEADERS['User-Agent'] } },
      10_000
    ),
  ]);

  if (steamRes.status === 'fulfilled' && steamRes.value.ok) {
    try {
      const data = await steamRes.value.json();
      const buckets = [
        ...(Array.isArray(data?.specials?.items) ? data.specials.items : []),
        ...(Array.isArray(data?.top_sellers?.items) ? data.top_sellers.items : []),
      ];
      for (const item of buckets) {
        if (item?.type !== undefined && Number(item.type) !== 0) continue;
        pushGame(
          Number(item?.id),
          item?.name || '',
          item?.large_capsule_image || item?.header_image,
          null,
          'Steam'
        );
      }
    } catch {
      // Ignore malformed Steam payload; CheapShark fills below
    }
  }

  if (cheapRes.status === 'fulfilled' && cheapRes.value.ok) {
    try {
      const deals = await cheapRes.value.json();
      if (Array.isArray(deals)) {
        for (const d of deals) {
          const appId = Number(d?.steamAppID);
          const metaNum = Number(d?.metacriticScore);
          const rating =
            Number.isFinite(metaNum) && metaNum > 0
              ? Math.round((metaNum / 10) * 10) / 10
              : null;
          pushGame(appId, d?.title || '', d?.thumb, rating, 'Steam');
        }
      }
    } catch {
      // Ignore malformed CheapShark payload
    }
  }

  return shuffleEntries(out).slice(0, 24);
}

async function fetchWebcomicShowcase(): Promise<ShowcaseEntry[]> {
  // Use AniList KR page 2–4 so webcomics have distinct titles from manhwa AND fast, reliable s4.anilist.co covers
  const variables = {
    type: 'MANGA',
    countryOfOrigin: 'KR',
    perPage: 16,
    page: Math.floor(Math.random() * 3) + 2,
  };
  const r = await fetchWithTimeout(
    'https://graphql.anilist.co',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': DEFAULT_HEADERS['User-Agent'],
      },
      body: JSON.stringify({ query: ANILIST_POPULAR_QUERY, variables }),
    },
    8000
  );
  if (r.ok) {
    const data = await r.json();
    const list = Array.isArray(data?.data?.Page?.media) ? data.data.Page.media : [];
    const mapped = list
      .map((m: any) => {
        const entry = mapAniListMedia(m);
        if (!entry.coverUrl) return null;
        return {
          id: `anilist-webcomic-${m?.id ?? entry.title}`,
          title: entry.title,
          mediaType: 'webcomic' as MediaType,
          coverUrl: entry.coverUrl,
          sourceProvider: 'AniList',
          releaseYear: entry.releaseYear,
          rating: entry.externalScore,
          creator: entry.creator,
          tags: entry.tags.slice(0, 4),
        } satisfies ShowcaseEntry;
      })
      .filter((entry: ShowcaseEntry | null): entry is ShowcaseEntry => Boolean(entry));
    if (mapped.length > 0) return mapped;
  }

  // Secondary fallback via MangaDex
  const url = new URL('https://api.mangadex.org/manga');
  url.searchParams.set('limit', '14');
  url.searchParams.append('includes[]', 'cover_art');
  url.searchParams.append('includes[]', 'author');
  url.searchParams.append('contentRating[]', 'safe');
  url.searchParams.append('originalLanguage[]', 'ko');
  url.searchParams.set('order[followedCount]', 'desc');
  const md = await fetchWithTimeout(
    url.toString(),
    { headers: { Accept: 'application/json', 'User-Agent': DEFAULT_HEADERS['User-Agent'] } },
    6500
  );
  if (!md.ok) return [];
  const data = await md.json();
  const list = Array.isArray(data?.data) ? data.data : [];
  return list
    .map((item: any) => {
      const m = mapMangaDexItem(item);
      if (!m || !m.coverUrl) return null;
      return {
        id: `mangadex-webcomic-${item?.id ?? m.title}`,
        title: m.title,
        mediaType: 'webcomic' as MediaType,
        coverUrl: m.coverUrl,
        sourceProvider: 'MangaDex',
        releaseYear: m.releaseYear,
        rating: m.externalScore,
        creator: m.creator,
        tags: m.tags.slice(0, 4),
      } satisfies ShowcaseEntry;
    })
    .filter((entry: ShowcaseEntry | null): entry is ShowcaseEntry => Boolean(entry));
}

async function fetchOpenLibraryNovelShowcase(): Promise<ShowcaseEntry[]> {
  const subjects = ['fantasy', 'science_fiction', 'mystery_and_detective_stories'];
  const picked = subjects[Math.floor(Math.random() * subjects.length)];
  const r = await fetchWithTimeout(
    `https://openlibrary.org/subjects/${picked}.json?limit=14`,
    { headers: { Accept: 'application/json', 'User-Agent': DEFAULT_HEADERS['User-Agent'] } },
    6500
  );
  if (!r.ok) return [];
  const data = await r.json();
  const works = Array.isArray(data?.works) ? data.works : [];
  return works
    .map((w: any) => {
      const coverId = Number(w?.cover_id);
      if (!Number.isFinite(coverId) || coverId <= 0) return null;
      const title = cleanText(w?.title || '', 120);
      if (!title) return null;
      const author = cleanText(w?.authors?.[0]?.name || '', 80);
      return {
        id: `openlib-${w?.key ?? title}`,
        title,
        mediaType: 'novel' as MediaType,
        coverUrl: `https://covers.openlibrary.org/b/id/${coverId}-L.jpg`,
        sourceProvider: 'Open Library',
        releaseYear: typeof w?.first_publish_year === 'number' ? w.first_publish_year : null,
        rating: null,
        creator: author,
        tags: Array.isArray(w?.subject) ? sanitizeTags(w.subject).slice(0, 3) : ['Novel'],
      } satisfies ShowcaseEntry;
    })
    .filter((entry: ShowcaseEntry | null): entry is ShowcaseEntry => Boolean(entry));
}

const SHOWCASE_CACHE_TTL_MS = 15 * 60_000;
let showcaseCache: { fetchedAt: number; byType: Record<MediaType, ShowcaseEntry[]> } | null = null;
let showcaseInflight: Promise<Record<MediaType, ShowcaseEntry[]>> | null = null;

async function buildShowcasePool(): Promise<Record<MediaType, ShowcaseEntry[]>> {
  const [anime, manhwa, manhua, manga, webcomic, wuxiaWebnovel, aniWebnovel, novel, game] =
    await Promise.all([
      fetchAniListShowcase('anime', 16).catch(() => []),
      fetchAniListShowcase('manhwa', 16).catch(() => []),
      fetchAniListShowcase('manhua', 16).catch(() => []),
      fetchAniListShowcase('manga', 16).catch(() => []),
      fetchWebcomicShowcase().catch(() => []),
      searchWuxiaworld('fantasy', 10)
        .then((list) =>
          list
            .filter((item) => Boolean(item.coverUrl))
            .map((item, idx) => ({
              id: `wuxia-${idx}-${item.title}`,
              title: item.title,
              mediaType: 'webnovel' as MediaType,
              coverUrl: item.coverUrl,
              sourceProvider: 'Wuxiaworld',
              releaseYear: item.releaseYear,
              rating: item.externalScore,
              creator: item.creator,
              tags: item.tags.slice(0, 4),
            }))
        )
        .catch(() => []),
      fetchAniListShowcase('webnovel', 12).catch(() => []),
      fetchOpenLibraryNovelShowcase().catch(() => []),
      fetchSteamShowcase().catch(() => []),
    ]);

  const seenWebnovel = new Set<string>();
  const webnovel: ShowcaseEntry[] = [];
  for (const item of [...wuxiaWebnovel, ...aniWebnovel]) {
    const key = normalizeTitleKey(item.title);
    if (!key || seenWebnovel.has(key)) continue;
    seenWebnovel.add(key);
    webnovel.push(item);
  }

  return {
    anime,
    manhwa,
    manhua,
    manga,
    webcomic: webcomic.length > 0 ? webcomic : manhwa.slice(0, 8).map((x) => ({ ...x, mediaType: 'webcomic' as MediaType })),
    webnovel,
    novel: novel.length > 0 ? novel : aniWebnovel.slice(0, 8).map((x) => ({ ...x, mediaType: 'novel' as MediaType })),
    game,
  };
}

app.get('/api/metadata/showcase', async (req, res) => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkRateLimit(ip, 60)) {
    res.status(429).json({ error: 'Too many showcase requests. Please wait a moment.' });
    return;
  }

  const rawType = typeof req.query.type === 'string' ? req.query.type.trim().toLowerCase() : 'all';
  const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
  const filterType: MediaType | 'all' =
    rawType !== 'all' && VALID_MEDIA_TYPES.has(rawType as MediaType)
      ? (rawType as MediaType)
      : 'all';

  try {
    const now = Date.now();
    let pool: Record<MediaType, ShowcaseEntry[]>;
    if (!forceRefresh && showcaseCache && now - showcaseCache.fetchedAt < SHOWCASE_CACHE_TTL_MS) {
      pool = { ...showcaseCache.byType };
      // Never leave games or any category stuck empty if an earlier fetch had a transient timeout
      if (pool.game.length === 0) {
        const refilledGames = await fetchSteamShowcase().catch(() => []);
        if (refilledGames.length > 0) {
          pool.game = refilledGames;
          showcaseCache = { fetchedAt: showcaseCache.fetchedAt, byType: pool };
        }
      }
    } else {
      if (!showcaseInflight) {
        showcaseInflight = buildShowcasePool()
          .then((result) => {
            const populatedCount = Object.values(result).filter((arr) => arr.length > 0).length;
            if (populatedCount > 0) {
              showcaseCache = { fetchedAt: Date.now(), byType: result };
            }
            return result;
          })
          .finally(() => {
            showcaseInflight = null;
          });
      }
      pool = await showcaseInflight;
    }

    const randomizedByType = Object.fromEntries(
      (Object.keys(pool) as MediaType[]).map((t) => [t, shuffleEntries(pool[t])])
    ) as Record<MediaType, ShowcaseEntry[]>;

    const items =
      filterType === 'all'
        ? shuffleEntries(Object.values(randomizedByType).flat())
        : randomizedByType[filterType];

    res.json({
      items: items.slice(0, 48),
      byType: randomizedByType,
    });
  } catch (err) {
    console.error('Showcase error:', err);
    res.json({
      items: [],
      byType: {
        anime: [],
        manga: [],
        manhwa: [],
        manhua: [],
        webcomic: [],
        webnovel: [],
        novel: [],
        game: [],
      },
    });
  }
});

app.post('/api/metadata/scrape', async (req, res) => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkRateLimit(ip, 25)) {
    res.status(429).json({ error: 'Too many scrape requests. Please wait a moment.' });
    return;
  }

  const parsedBody = scrapeBodySchema.safeParse(req.body);
  if (!parsedBody.success) {
    res.status(400).json({ error: 'Please provide a valid webpage URL.' });
    return;
  }

  const rawUrl = parsedBody.data.url;
  let safeUrl: URL;
  try {
    safeUrl = await assertSafePublicUrl(rawUrl);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid URL.' });
    return;
  }

  const href = safeUrl.toString();

  // Direct rich API adapters for popular library URLs
  try {
    const steamMatch = href.match(/store\.steampowered\.com\/app\/(\d+)/i);
    if (steamMatch) {
      const appId = Number.parseInt(steamMatch[1], 10);
      const detail = await fetchSteamAppDetails(appId);
      if (detail) {
        res.json({ result: detail });
        return;
      }
    }

    const aniMatch = href.match(/anilist\.co\/(anime|manga)\/(\d+)/i);
    if (aniMatch) {
      const aniType = aniMatch[1].toUpperCase() === 'ANIME' ? 'ANIME' : 'MANGA';
      const aniId = Number.parseInt(aniMatch[2], 10);
      const detail = await fetchAniListById(aniId, aniType);
      if (detail) {
        res.json({ result: detail });
        return;
      }
    }

    const malMatch = href.match(/myanimelist\.net\/(anime|manga)\/(\d+)/i);
    if (malMatch) {
      const isAnime = malMatch[1].toLowerCase() === 'anime';
      const malId = Number.parseInt(malMatch[2], 10);
      const detail = await fetchJikanById(malId, isAnime);
      if (detail) {
        res.json({ result: detail });
        return;
      }
    }

    const dexMatch = href.match(/mangadex\.org\/title\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i);
    if (dexMatch) {
      const detail = await fetchMangaDexById(dexMatch[1]);
      if (detail) {
        res.json({ result: detail });
        return;
      }
    }

    const wikiMatch = href.match(/^https?:\/\/en\.wikipedia\.org\/wiki\/([^#?]+)/i);
    if (wikiMatch) {
      const pageTitle = decodeURIComponent(wikiMatch[1]);
      const detail = await fetchWikipediaSummary(pageTitle, true);
      if (detail) {
        res.json({ result: detail });
        return;
      }
    }

    const wuxiaMatch = href.match(/wuxiaworld\.com\/novel\/([^/?#]+)/i);
    if (wuxiaMatch) {
      const detail = await fetchWuxiaworldBySlug(decodeURIComponent(wuxiaMatch[1]));
      if (detail) {
        res.json({ result: detail });
        return;
      }
    }

    const ranobeMatch = href.match(/ranobedb\.org\/series\/(\d+)/i);
    if (ranobeMatch) {
      const id = Number.parseInt(ranobeMatch[1], 10);
      const detail = await fetchRanobeDbById(id, 'webnovel');
      if (detail) {
        res.json({ result: detail });
        return;
      }
    }
  } catch {
    // Fall through to generic OpenGraph HTML scraper
  }

  // Generic OpenGraph / Twitter Card / JSON-LD HTML scraper
  try {
    const { html, finalUrl } = await safeFetchHtml(href);
    const jsonLdBlocks = extractJsonLd(html);
    const primaryLd =
      jsonLdBlocks.find((b) =>
        ['Book', 'ComicSeries', 'TVSeries', 'VideoGame', 'CreativeWork', 'Movie'].some((t) =>
          String(b?.['@type'] || '').includes(t)
        )
      ) || jsonLdBlocks[0];

    const ogTitle = extractMetaContent(html, ['og:title', 'twitter:title']);
    const ogDesc = extractMetaContent(html, ['og:description', 'twitter:description', 'description']);
    const ogImage = extractMetaContent(html, ['og:image', 'twitter:image', 'twitter:image:src']);
    const ogAuthor = extractMetaContent(html, ['author', 'book:author', 'article:author']);
    const keywordsMeta = extractMetaContent(html, ['keywords']);

    const ldName = typeof primaryLd?.name === 'string' ? primaryLd.name : '';
    const ldDesc = typeof primaryLd?.description === 'string' ? primaryLd.description : '';
    const ldImage =
      typeof primaryLd?.image === 'string'
        ? primaryLd.image
        : typeof primaryLd?.image?.url === 'string'
          ? primaryLd.image.url
          : '';
    const ldAuthor =
      typeof primaryLd?.author === 'string'
        ? primaryLd.author
        : typeof primaryLd?.author?.name === 'string'
          ? primaryLd.author.name
          : Array.isArray(primaryLd?.author) && typeof primaryLd.author[0]?.name === 'string'
            ? primaryLd.author[0].name
            : '';
    const ldDate = String(primaryLd?.datePublished || primaryLd?.startDate || '');
    const yearMatch = ldDate.match(/\b(19|20)\d{2}\b/);
    const ldGenres = Array.isArray(primaryLd?.genre)
      ? primaryLd.genre
      : typeof primaryLd?.genre === 'string'
        ? primaryLd.genre.split(',')
        : [];
    const ldScore = Number(primaryLd?.aggregateRating?.ratingValue);
    const ldBest = Number(primaryLd?.aggregateRating?.bestRating) || 10;

    const rawTitle = ldName || ogTitle || extractTitleTag(html);
    const title = cleanText(
      rawTitle.replace(/\s*[-|•·–—]\s*(MyAnimeList|AniList|Steam|Wikipedia|Goodreads|Open Library|Webtoons|MangaDex).*$/i, ''),
      200
    );

    if (!title) {
      res.status(422).json({ error: 'No readable title metadata found on that page.' });
      return;
    }

    const synopsis = cleanText(ldDesc || ogDesc || '', 1800);
    const inferredType = inferMediaTypeFromContext(finalUrl, `${title} ${synopsis} ${String(primaryLd?.['@type'] || '')}`);
    const hostname = new URL(finalUrl).hostname.replace(/^www\./, '');
    const rawKeywords = keywordsMeta ? keywordsMeta.split(',').slice(0, 6) : [];

    const result: NormalizedMetadata = {
      title,
      altTitle: '',
      mediaType: inferredType,
      progressTotal: null,
      progressUnit: defaultUnitForType(inferredType),
      volumeTotal: null,
      releaseYear: yearMatch ? Number.parseInt(yearMatch[0], 10) : null,
      creator: cleanText(ldAuthor || ogAuthor || '', 120),
      coverUrl: resolveCoverUrl(ldImage || ogImage, finalUrl),
      sourceUrl: safeHttpUrl(finalUrl),
      sourceProvider: hostname.slice(0, 60),
      synopsis,
      tags: sanitizeTags([...ldGenres, ...rawKeywords]),
      externalScore:
        Number.isFinite(ldScore) && ldScore > 0 && ldBest > 0
          ? Math.min(10, Math.round((ldScore / ldBest) * 100) / 10)
          : null,
    };

    res.json({ result });
  } catch (err) {
    res.status(422).json({
      error: err instanceof Error ? err.message : 'Failed to extract metadata from that URL.',
    });
  }
});

async function startServer() {
  if (!isProd) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    // Prevent Vite 8's client module from opening an unused HMR WebSocket to port 24678
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) {
          next();
          return;
        }
        const patched = result.code
          .replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket disabled in middleware mode */'
          )
          .replace(
            'else throw new SendBeforeConnectError("send was called before connect");',
            'else return;'
          );
        res.setHeader('Content-Type', 'application/javascript');
        res.setHeader('Cache-Control', 'no-cache');
        res.send(patched);
      } catch {
        next();
      }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = process.env.DIST_DIR
      ? path.resolve(process.env.DIST_DIR)
      : path.resolve(__dirname);
    app.use((req, res, next) => {
      if (req.path === '/server.mjs' || req.path.endsWith('.map')) {
        res.status(404).end();
        return;
      }
      next();
    });
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`KuroShelf server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
