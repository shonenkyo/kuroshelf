export interface WebnovelDirectory {
  id: string;
  name: string;
  url: string;
  searchUrlTemplate: string;
  focus: string;
  region: string;
  liveSearch: boolean;
  directScrape: boolean;
}

export const WEBNOVEL_DIRECTORIES: WebnovelDirectory[] = [
  {
    id: 'wuxiaworld',
    name: 'Wuxiaworld',
    url: 'https://www.wuxiaworld.com/',
    searchUrlTemplate: 'https://www.wuxiaworld.com/novels?search={q}',
    focus: 'Xianxia, Xuanhuan & Korean Translations',
    region: 'CN / KR',
    liveSearch: true,
    directScrape: true,
  },
  {
    id: 'ranobedb',
    name: 'RanobeDB',
    url: 'https://ranobedb.org/',
    searchUrlTemplate: 'https://ranobedb.org/series?q={q}',
    focus: 'Light Novels & Web Novel Metadata Index',
    region: 'JP / Global',
    liveSearch: true,
    directScrape: true,
  },
  {
    id: 'novelupdates',
    name: 'Novel Updates',
    url: 'https://www.novelupdates.com/',
    searchUrlTemplate: 'https://www.novelupdates.com/?s={q}&post_type=seriesplans',
    focus: 'Translated Asian Webnovel Directory',
    region: 'JP / KR / CN',
    liveSearch: false,
    directScrape: false,
  },
  {
    id: 'webnovel',
    name: 'WebNovel',
    url: 'https://www.webnovel.com/',
    searchUrlTemplate: 'https://www.webnovel.com/search?keywords={q}',
    focus: 'Official Serials & Progression Fantasy',
    region: 'Global',
    liveSearch: false,
    directScrape: false,
  },
  {
    id: 'royalroad',
    name: 'Royal Road',
    url: 'https://www.royalroad.com/',
    searchUrlTemplate: 'https://www.royalroad.com/fictions/search?title={q}',
    focus: 'LitRPG, Progression & Original Fiction',
    region: 'EN',
    liveSearch: false,
    directScrape: false,
  },
  {
    id: 'scribblehub',
    name: 'Scribble Hub',
    url: 'https://www.scribblehub.com/',
    searchUrlTemplate: 'https://www.scribblehub.com/?s={q}&post_type=fictionposts',
    focus: 'Indie Serialized Web Fiction',
    region: 'EN',
    liveSearch: false,
    directScrape: false,
  },
  {
    id: 'syosetu',
    name: 'Syosetu',
    url: 'https://syosetu.com/',
    searchUrlTemplate: 'https://yomou.syosetu.com/search.php?word={q}',
    focus: 'Japanese Original Webnovel Archive',
    region: 'JP',
    liveSearch: false,
    directScrape: false,
  },
  {
    id: 'tapas',
    name: 'Tapas Novels',
    url: 'https://tapas.io/novels',
    searchUrlTemplate: 'https://tapas.io/search?q={q}&t=BOOKS',
    focus: 'Official English Webnovels & Romance',
    region: 'EN / KR',
    liveSearch: false,
    directScrape: false,
  },
  {
    id: 'honeyfeed',
    name: 'Honeyfeed',
    url: 'https://www.honeyfeed.fm/',
    searchUrlTemplate: 'https://www.honeyfeed.fm/search/novels?q={q}',
    focus: 'Light Novel Style Indie Serials',
    region: 'Global',
    liveSearch: false,
    directScrape: false,
  },
];

export function buildDirectoryUrl(dir: WebnovelDirectory, query: string): string {
  const q = query.trim();
  if (!q) return dir.url;
  return dir.searchUrlTemplate.replace('{q}', encodeURIComponent(q));
}
