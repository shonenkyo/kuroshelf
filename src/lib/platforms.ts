import type { MediaType } from '../types/media';

export type PlatformKind = 'watch' | 'read' | 'play';

export interface MediaPlatform {
  id: string;
  name: string;
  url: string;
  searchUrlTemplate: string;
  kind: PlatformKind;
  access: string;
  note: string;
  types: MediaType[];
}

export const MEDIA_PLATFORMS: MediaPlatform[] = [
  // Watch Anime
  {
    id: 'crunchyroll',
    name: 'Crunchyroll',
    url: 'https://www.crunchyroll.com/',
    searchUrlTemplate: 'https://www.crunchyroll.com/search?q={q}',
    kind: 'watch',
    access: 'Free + Sub',
    note: 'Simulcasts, dubs & largest anime catalog',
    types: ['anime'],
  },
  {
    id: 'netflix',
    name: 'Netflix',
    url: 'https://www.netflix.com/',
    searchUrlTemplate: 'https://www.netflix.com/search?q={q}',
    kind: 'watch',
    access: 'Subscription',
    note: 'Originals, movies & seasonal anime',
    types: ['anime'],
  },
  {
    id: 'hidive',
    name: 'HIDIVE',
    url: 'https://www.hidive.com/',
    searchUrlTemplate: 'https://www.hidive.com/search?q={q}',
    kind: 'watch',
    access: 'Subscription',
    note: 'Exclusive simulcasts & uncut editions',
    types: ['anime'],
  },
  {
    id: 'hulu',
    name: 'Hulu',
    url: 'https://www.hulu.com/',
    searchUrlTemplate: 'https://www.hulu.com/search?q={q}',
    kind: 'watch',
    access: 'Subscription',
    note: 'Wide sub/dub anime library',
    types: ['anime'],
  },
  {
    id: 'primevideo',
    name: 'Prime Video',
    url: 'https://www.primevideo.com/',
    searchUrlTemplate: 'https://www.primevideo.com/search?phrase={q}',
    kind: 'watch',
    access: 'Subscription',
    note: 'Exclusive series & anime films',
    types: ['anime'],
  },
  {
    id: 'youtube_anime',
    name: 'YouTube (Official)',
    url: 'https://www.youtube.com/results?search_query=muse+asia+anime',
    searchUrlTemplate: 'https://www.youtube.com/results?search_query={q}+official+anime',
    kind: 'watch',
    access: 'Free',
    note: 'Licensed channels like Muse & Ani-One',
    types: ['anime'],
  },

  // Read Manga, Manhwa, Manhua & Webcomics
  {
    id: 'webtoon',
    name: 'WEBTOON',
    url: 'https://www.webtoons.com/en/',
    searchUrlTemplate: 'https://www.webtoons.com/en/search?keyword={q}',
    kind: 'read',
    access: 'Free + Fast Pass',
    note: 'Leading manhwa & vertical webcomics platform',
    types: ['manhwa', 'webcomic'],
  },
  {
    id: 'tapas',
    name: 'Tapas',
    url: 'https://tapas.io/',
    searchUrlTemplate: 'https://tapas.io/search?q={q}',
    kind: 'read',
    access: 'Free + Ink',
    note: 'Official manhwa, webcomics & webnovels',
    types: ['manhwa', 'manhua', 'webcomic', 'webnovel'],
  },
  {
    id: 'tappytoon',
    name: 'Tappytoon',
    url: 'https://www.tappytoon.com/en',
    searchUrlTemplate: 'https://www.tappytoon.com/en/search?q={q}',
    kind: 'read',
    access: 'Free + Points',
    note: 'Official Korean manhwa & novels',
    types: ['manhwa', 'webcomic', 'webnovel'],
  },
  {
    id: 'manta',
    name: 'Manta',
    url: 'https://manta.net/en',
    searchUrlTemplate: 'https://manta.net/en/search?q={q}',
    kind: 'read',
    access: 'Subscription',
    note: 'Unlimited manhwa & romance comics',
    types: ['manhwa', 'webcomic'],
  },
  {
    id: 'mangaplus',
    name: 'MANGA Plus',
    url: 'https://mangaplus.shueisha.co.jp/',
    searchUrlTemplate: 'https://mangaplus.shueisha.co.jp/search_result?keyword={q}',
    kind: 'read',
    access: 'Free',
    note: 'Official Shueisha simulpub chapters',
    types: ['manga'],
  },
  {
    id: 'viz',
    name: 'VIZ Media',
    url: 'https://www.viz.com/',
    searchUrlTemplate: 'https://www.viz.com/search?search={q}',
    kind: 'read',
    access: 'Free + Sub',
    note: 'Shonen Jump & classic manga catalog',
    types: ['manga'],
  },
  {
    id: 'kmanga',
    name: 'K MANGA',
    url: 'https://kmanga.kodansha.com/',
    searchUrlTemplate: 'https://kmanga.kodansha.com/search?keyword={q}',
    kind: 'read',
    access: 'Free + Tickets',
    note: 'Official Kodansha manga simulpubs',
    types: ['manga'],
  },
  {
    id: 'mangadex',
    name: 'MangaDex',
    url: 'https://mangadex.org/',
    searchUrlTemplate: 'https://mangadex.org/titles?q={q}',
    kind: 'read',
    access: 'Free',
    note: 'Community reader for manga, manhwa, manhua & webcomics',
    types: ['manga', 'manhwa', 'manhua', 'webcomic'],
  },

  // Read Webnovels & Novels
  {
    id: 'webnovel',
    name: 'WebNovel',
    url: 'https://www.webnovel.com/',
    searchUrlTemplate: 'https://www.webnovel.com/search?keywords={q}',
    kind: 'read',
    access: 'Free + Coins',
    note: 'Home of Shadow Slave & global serials',
    types: ['webnovel', 'manhua', 'manhwa'],
  },
  {
    id: 'wuxiaworld',
    name: 'Wuxiaworld',
    url: 'https://www.wuxiaworld.com/',
    searchUrlTemplate: 'https://www.wuxiaworld.com/novels?search={q}',
    kind: 'read',
    access: 'Free + Sub',
    note: 'Official xianxia, xuanhuan & Korean webnovels',
    types: ['webnovel', 'novel'],
  },
  {
    id: 'royalroad',
    name: 'Royal Road',
    url: 'https://www.royalroad.com/',
    searchUrlTemplate: 'https://www.royalroad.com/fictions/search?title={q}',
    kind: 'read',
    access: 'Free',
    note: 'LitRPG, progression fantasy & indie web fiction',
    types: ['webnovel'],
  },
  {
    id: 'scribblehub',
    name: 'Scribble Hub',
    url: 'https://www.scribblehub.com/',
    searchUrlTemplate: 'https://www.scribblehub.com/?s={q}&post_type=fictionposts',
    kind: 'read',
    access: 'Free',
    note: 'Serialized indie webnovels & fantasy',
    types: ['webnovel'],
  },
  {
    id: 'novelupdates',
    name: 'Novel Updates',
    url: 'https://www.novelupdates.com/',
    searchUrlTemplate: 'https://www.novelupdates.com/?s={q}&post_type=seriesplans',
    kind: 'read',
    access: 'Directory',
    note: 'Release tracker & translation links for JP/KR/CN webnovels',
    types: ['webnovel', 'novel'],
  },
  {
    id: 'ranobedb',
    name: 'RanobeDB',
    url: 'https://ranobedb.org/',
    searchUrlTemplate: 'https://ranobedb.org/series?q={q}',
    kind: 'read',
    access: 'Index',
    note: 'Light novel volumes & official webnovel links',
    types: ['novel', 'webnovel'],
  },
  {
    id: 'bookwalker',
    name: 'BookWalker',
    url: 'https://global.bookwalker.jp/',
    searchUrlTemplate: 'https://global.bookwalker.jp/search/?word={q}',
    kind: 'read',
    access: 'Store',
    note: 'Digital light novels & manga store',
    types: ['novel', 'manga'],
  },
  {
    id: 'kindle',
    name: 'Amazon Kindle',
    url: 'https://www.amazon.com/kindle-dbs/storefront',
    searchUrlTemplate: 'https://www.amazon.com/s?k={q}&i=digital-text',
    kind: 'read',
    access: 'Store / KU',
    note: 'Ebooks, light novels & indie fantasy',
    types: ['novel', 'webnovel'],
  },
  {
    id: 'openlibrary',
    name: 'Open Library',
    url: 'https://openlibrary.org/',
    searchUrlTemplate: 'https://openlibrary.org/search?q={q}',
    kind: 'read',
    access: 'Free Borrow',
    note: 'Public digital library borrowing',
    types: ['novel'],
  },

  // Play Games
  {
    id: 'steam',
    name: 'Steam',
    url: 'https://store.steampowered.com/',
    searchUrlTemplate: 'https://store.steampowered.com/search/?term={q}',
    kind: 'play',
    access: 'Store / Free',
    note: 'PC games, achievements & cloud saves',
    types: ['game'],
  },
  {
    id: 'gog',
    name: 'GOG',
    url: 'https://www.gog.com/',
    searchUrlTemplate: 'https://www.gog.com/en/games?query={q}',
    kind: 'play',
    access: 'DRM-Free Store',
    note: 'DRM-free PC classics & modern RPGs',
    types: ['game'],
  },
  {
    id: 'epic',
    name: 'Epic Games Store',
    url: 'https://store.epicgames.com/',
    searchUrlTemplate: 'https://store.epicgames.com/en-US/browse?q={q}',
    kind: 'play',
    access: 'Store / Free',
    note: 'Weekly free games & PC releases',
    types: ['game'],
  },
  {
    id: 'playstation',
    name: 'PlayStation Store',
    url: 'https://store.playstation.com/',
    searchUrlTemplate: 'https://store.playstation.com/en-us/search/{q}',
    kind: 'play',
    access: 'Store / PS Plus',
    note: 'PS4 & PS5 digital library',
    types: ['game'],
  },
  {
    id: 'xbox',
    name: 'Xbox Store',
    url: 'https://www.xbox.com/games',
    searchUrlTemplate: 'https://www.xbox.com/en-US/Search/Results?q={q}',
    kind: 'play',
    access: 'Store / Game Pass',
    note: 'Xbox & PC Game Pass catalog',
    types: ['game'],
  },
  {
    id: 'nintendo',
    name: 'Nintendo eShop',
    url: 'https://www.nintendo.com/us/store/games/',
    searchUrlTemplate: 'https://www.nintendo.com/us/search/#q={q}&p=1&cat=gme',
    kind: 'play',
    access: 'Store',
    note: 'Switch digital releases',
    types: ['game'],
  },
];

export function getPlatformsForType(type: MediaType): MediaPlatform[] {
  return MEDIA_PLATFORMS.filter((p) => p.types.includes(type));
}

export function getActionVerb(type: MediaType): string {
  if (type === 'anime') return 'Watch';
  if (type === 'game') return 'Play';
  return 'Read';
}

export function buildPlatformSearchUrl(platform: MediaPlatform, query: string): string {
  const q = query.trim();
  if (!q) return platform.url;
  return platform.searchUrlTemplate.replace('{q}', encodeURIComponent(q));
}

export function detectPlatformName(url: string): string | null {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '').toLowerCase();
    if (host.includes('crunchyroll')) return 'Crunchyroll';
    if (host.includes('netflix')) return 'Netflix';
    if (host.includes('hidive')) return 'HIDIVE';
    if (host.includes('hulu')) return 'Hulu';
    if (host.includes('primevideo')) return 'Prime Video';
    if (host.includes('webtoons')) return 'WEBTOON';
    if (host.includes('tapas')) return 'Tapas';
    if (host.includes('tappytoon')) return 'Tappytoon';
    if (host.includes('manta')) return 'Manta';
    if (host.includes('mangadex')) return 'MangaDex';
    if (host.includes('mangaplus')) return 'MANGA Plus';
    if (host.includes('viz.com')) return 'VIZ Media';
    if (host.includes('kmanga')) return 'K MANGA';
    if (host.includes('webnovel')) return 'WebNovel';
    if (host.includes('wuxiaworld')) return 'Wuxiaworld';
    if (host.includes('royalroad')) return 'Royal Road';
    if (host.includes('scribblehub')) return 'Scribble Hub';
    if (host.includes('novelupdates')) return 'Novel Updates';
    if (host.includes('ranobedb')) return 'RanobeDB';
    if (host.includes('syosetu')) return 'Syosetu';
    if (host.includes('steampowered')) return 'Steam';
    if (host.includes('gog.com')) return 'GOG';
    if (host.includes('epicgames')) return 'Epic Games';
    if (host.includes('playstation')) return 'PlayStation';
    if (host.includes('xbox')) return 'Xbox';
    if (host.includes('nintendo')) return 'Nintendo';
    if (host.includes('bookwalker')) return 'BookWalker';
    if (host.includes('amazon')) return 'Kindle';
    if (host.includes('openlibrary')) return 'Open Library';
    if (host.includes('anilist')) return 'AniList';
    if (host.includes('myanimelist')) return 'MyAnimeList';
    if (host.includes('wikipedia')) return 'Wikipedia';
    return null;
  } catch {
    return null;
  }
}
