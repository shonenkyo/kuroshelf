import { useCallback, useEffect, useMemo, useState } from 'react';
import { MEDIA_TYPES, type MediaItem, type MediaType, type ShowcaseItem } from '../types/media';

// ES-imported local covers (work 100% offline, in dev, prod, Electron, and PWA)
import animeScifi from '../assets/images/cover_anime_scifi_1798793331671.jpg';
import animeTorii from '../assets/images/cover_anime_torii.jpg';
import gameRpg from '../assets/images/cover_game_rpg_1798793332836.jpg';
import gameCyberpunk from '../assets/images/cover_game_cyberpunk.jpg';
import mangaSamurai from '../assets/images/cover_manga_samurai.jpg';
import mangaAlley from '../assets/images/cover_manga_alley.jpg';
import manhuaXianxia from '../assets/images/cover_manhua_xianxia_1798793332645.jpg';
import manhuaImperial from '../assets/images/cover_manhua_imperial.jpg';
import manhwaFantasy from '../assets/images/cover_manhwa_fantasy_1798793331740.jpg';
import manhwaGate from '../assets/images/cover_manhwa_gate.jpg';
import novelLibrary from '../assets/images/cover_novel_library_1798793332721.jpg';
import novelLighthouse from '../assets/images/cover_novel_lighthouse.jpg';
import webcomicRooftop from '../assets/images/cover_webcomic_rooftop.jpg';
import webcomicAcademy from '../assets/images/cover_webcomic_academy.jpg';
import webnovelCitadel from '../assets/images/cover_webnovel_citadel.jpg';
import webnovelSpire from '../assets/images/cover_webnovel_spire.jpg';

export const LOCAL_SHOWCASE_BY_TYPE: Record<MediaType, ShowcaseItem[]> = {
  anime: [
    {
      id: 'local-anime-coastal',
      title: 'Coastal Line at Blue Hour',
      mediaType: 'anime',
      coverUrl: animeScifi,
      sourceProvider: 'Curated',
      tags: ['Slice of Life', 'Atmospheric'],
      isLocal: true,
    },
    {
      id: 'local-anime-torii',
      title: 'Starlit Torii Ascent',
      mediaType: 'anime',
      coverUrl: animeTorii,
      sourceProvider: 'Curated',
      tags: ['Supernatural', 'Drama'],
      isLocal: true,
    },
  ],
  game: [
    {
      id: 'local-game-rpg',
      title: 'Ashen Nave',
      mediaType: 'game',
      coverUrl: gameRpg,
      sourceProvider: 'Curated',
      tags: ['Action RPG', 'Soulslike'],
      isLocal: true,
    },
    {
      id: 'local-game-cyberpunk',
      title: 'Neon Rain Courier',
      mediaType: 'game',
      coverUrl: gameCyberpunk,
      sourceProvider: 'Curated',
      tags: ['Cyberpunk', 'Sci-Fi'],
      isLocal: true,
    },
  ],
  manhwa: [
    {
      id: 'local-manhwa-gate',
      title: 'Rift Over Seoul',
      mediaType: 'manhwa',
      coverUrl: manhwaGate,
      sourceProvider: 'Curated',
      tags: ['Hunters', 'Action'],
      isLocal: true,
    },
    {
      id: 'local-manhwa-obsidian',
      title: 'Obsidian Gate Chronicles',
      mediaType: 'manhwa',
      coverUrl: manhwaFantasy,
      sourceProvider: 'Curated',
      tags: ['Dark Fantasy', 'Swordplay'],
      isLocal: true,
    },
  ],
  manhua: [
    {
      id: 'local-manhua-xianxia',
      title: 'Cloud Pavilion Records',
      mediaType: 'manhua',
      coverUrl: manhuaXianxia,
      sourceProvider: 'Curated',
      tags: ['Xianxia', 'Cultivation'],
      isLocal: true,
    },
    {
      id: 'local-manhua-imperial',
      title: 'Jade Dragon Cliffside',
      mediaType: 'manhua',
      coverUrl: manhuaImperial,
      sourceProvider: 'Curated',
      tags: ['Historical', 'Martial Arts'],
      isLocal: true,
    },
  ],
  manga: [
    {
      id: 'local-manga-samurai',
      title: 'Snowbound Blade',
      mediaType: 'manga',
      coverUrl: mangaSamurai,
      sourceProvider: 'Curated',
      tags: ['Samurai', 'Seinen'],
      isLocal: true,
    },
    {
      id: 'local-manga-alley',
      title: 'Rainy Lantern Alley',
      mediaType: 'manga',
      coverUrl: mangaAlley,
      sourceProvider: 'Curated',
      tags: ['Noir', 'Slice of Life'],
      isLocal: true,
    },
  ],
  webcomic: [
    {
      id: 'local-webcomic-rooftop',
      title: 'Sunset Terrace Lines',
      mediaType: 'webcomic',
      coverUrl: webcomicRooftop,
      sourceProvider: 'Curated',
      tags: ['Romance', 'Modern'],
      isLocal: true,
    },
    {
      id: 'local-webcomic-academy',
      title: 'Hall of Floating Steps',
      mediaType: 'webcomic',
      coverUrl: webcomicAcademy,
      sourceProvider: 'Curated',
      tags: ['Magic', 'Academy'],
      isLocal: true,
    },
  ],
  webnovel: [
    {
      id: 'local-webnovel-citadel',
      title: 'Shattered Eclipse Citadel',
      mediaType: 'webnovel',
      coverUrl: webnovelCitadel,
      sourceProvider: 'Curated',
      tags: ['Dark Fantasy', 'Progression'],
      isLocal: true,
    },
    {
      id: 'local-webnovel-spire',
      title: 'Astrolabe Spire',
      mediaType: 'webnovel',
      coverUrl: webnovelSpire,
      sourceProvider: 'Curated',
      tags: ['High Fantasy', 'Mystery'],
      isLocal: true,
    },
  ],
  novel: [
    {
      id: 'local-novel-ledger',
      title: 'Winter Ledger',
      mediaType: 'novel',
      coverUrl: novelLibrary,
      sourceProvider: 'Curated',
      tags: ['Literary', 'Mystery'],
      isLocal: true,
    },
    {
      id: 'local-novel-lighthouse',
      title: 'Beacon on Dark Cliffs',
      mediaType: 'novel',
      coverUrl: novelLighthouse,
      sourceProvider: 'Curated',
      tags: ['Gothic', 'Coastal'],
      isLocal: true,
    },
  ],
};

export function shuffleArray<T>(list: T[]): T[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getRandomLocalFallback(type: MediaType): string {
  const pool = LOCAL_SHOWCASE_BY_TYPE[type];
  if (!pool || pool.length === 0) return animeScifi;
  return pool[Math.floor(Math.random() * pool.length)].coverUrl;
}

function emptyRemoteMap(): Record<MediaType, ShowcaseItem[]> {
  return {
    anime: [],
    manga: [],
    manhwa: [],
    manhua: [],
    webcomic: [],
    webnovel: [],
    novel: [],
    game: [],
  };
}

// Shared module-level cache so switching tabs is instantaneous
let cachedRemote: { fetchedAt: number; byType: Record<MediaType, ShowcaseItem[]> } | null = null;
let inflightRemote: Promise<Record<MediaType, ShowcaseItem[]>> | null = null;
const REMOTE_CACHE_TTL_MS = 10 * 60_000;

async function fetchRemoteShowcase(forceRefresh = false): Promise<Record<MediaType, ShowcaseItem[]>> {
  const now = Date.now();
  if (!forceRefresh && cachedRemote && now - cachedRemote.fetchedAt < REMOTE_CACHE_TTL_MS) {
    return cachedRemote.byType;
  }
  if (!inflightRemote || forceRefresh) {
    const url = forceRefresh ? '/api/metadata/showcase?refresh=1' : '/api/metadata/showcase';
    inflightRemote = fetch(url)
      .then(async (res) => {
        if (!res.ok) return emptyRemoteMap();
        const data = await res.json();
        const raw = data?.byType;
        if (!raw || typeof raw !== 'object') return emptyRemoteMap();
        const normalized = emptyRemoteMap();
        for (const m of MEDIA_TYPES) {
          const list = Array.isArray(raw[m.key]) ? raw[m.key] : [];
          normalized[m.key] = list.filter(
            (x: any): x is ShowcaseItem =>
              x &&
              typeof x === 'object' &&
              typeof x.title === 'string' &&
              typeof x.coverUrl === 'string' &&
              x.coverUrl.length > 0
          );
        }
        const total = Object.values(normalized).reduce((sum, arr) => sum + arr.length, 0);
        if (total > 0) {
          cachedRemote = { fetchedAt: Date.now(), byType: normalized };
        }
        return normalized;
      })
      .catch(() => emptyRemoteMap())
      .finally(() => {
        inflightRemote = null;
      });
  }
  return inflightRemote;
}

function dedupeByTitleAndUrl(list: ShowcaseItem[]): ShowcaseItem[] {
  const seen = new Set<string>();
  const out: ShowcaseItem[] = [];
  for (const item of list) {
    const key = `${item.mediaType}::${item.title.toLowerCase().trim()}::${item.coverUrl}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

export function interleaveRandomly(byType: Record<MediaType, ShowcaseItem[]>, limit = 24): ShowcaseItem[] {
  const buckets = shuffleArray(MEDIA_TYPES.map((m) => shuffleArray(byType[m.key] ?? [])));
  const out: ShowcaseItem[] = [];
  let round = 0;
  let added = true;
  while (added && out.length < limit) {
    added = false;
    for (const bucket of buckets) {
      if (bucket[round]) {
        out.push(bucket[round]);
        added = true;
        if (out.length >= limit) break;
      }
    }
    round += 1;
  }
  return out;
}

export function useShowcasePool(libraryItems: MediaItem[]) {
  const [remoteByType, setRemoteByType] = useState<Record<MediaType, ShowcaseItem[]>>(() =>
    cachedRemote ? cachedRemote.byType : emptyRemoteMap()
  );
  const [shuffleSeed, setShuffleSeed] = useState<number>(() => Math.random());

  useEffect(() => {
    let active = true;
    void fetchRemoteShowcase().then((next) => {
      if (active) setRemoteByType(next);
    });
    return () => {
      active = false;
    };
  }, []);

  const reshuffle = useCallback(() => {
    setShuffleSeed((prev) => prev + Math.random() + 1);
    // Also refresh live pool in the background when user explicitly shuffles
    void fetchRemoteShowcase(true).then((next) => {
      const hasAny = Object.values(next).some((arr) => arr.length > 0);
      if (hasAny) setRemoteByType(next);
    });
  }, []);

  const byType = useMemo(() => {
    // Reference shuffleSeed so reshuffle re-rolls every category randomly
    void shuffleSeed;
    const out = emptyRemoteMap();
    for (const m of MEDIA_TYPES) {
      const t = m.key;
      const localItems = LOCAL_SHOWCASE_BY_TYPE[t] ?? [];
      const fallbackUrl = localItems[0]?.coverUrl;

      const userItems: ShowcaseItem[] = libraryItems
        .filter((it) => it.mediaType === t && Boolean(it.coverUrl))
        .map((it) => ({
          id: `lib-${it.id}`,
          title: it.title,
          mediaType: it.mediaType,
          coverUrl: it.coverUrl,
          fallbackCoverUrl: fallbackUrl,
          sourceProvider: 'In Library',
          releaseYear: it.releaseYear,
          rating: it.rating,
          creator: it.creator,
          tags: it.tags.slice(0, 3),
        }));

      const liveItems: ShowcaseItem[] = (remoteByType[t] ?? []).map((it) => ({
        ...it,
        fallbackCoverUrl: it.fallbackCoverUrl || fallbackUrl,
      }));

      // Prefer real live + user titles so every featured cover matches a real searchable title;
      // fall back to local curated art only when offline or before live data loads.
      const realPool = dedupeByTitleAndUrl([...liveItems, ...userItems]);
      out[t] = realPool.length > 0 ? shuffleArray(realPool) : shuffleArray(localItems);
    }
    return out;
  }, [libraryItems, remoteByType, shuffleSeed]);

  const mixedAll = useMemo(() => {
    void shuffleSeed;
    return interleaveRandomly(byType, 28);
  }, [byType, shuffleSeed]);

  // One randomly picked cover per category (used for tiny sidebar thumbs etc.)
  const pickByType = useMemo(() => {
    void shuffleSeed;
    const map = {} as Record<MediaType, ShowcaseItem>;
    for (const m of MEDIA_TYPES) {
      const pool = byType[m.key];
      map[m.key] = pool[0] ?? LOCAL_SHOWCASE_BY_TYPE[m.key][0];
    }
    return map;
  }, [byType, shuffleSeed]);

  return {
    byType,
    mixedAll,
    pickByType,
    reshuffle,
    hasLiveCovers: Object.values(remoteByType).some((arr) => arr.length > 0),
  };
}
