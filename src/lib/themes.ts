export type ThemeBaseMode = 'dark' | 'light';
export type ThemeCategory = 'classic' | 'gaming' | 'custom';

export interface ThemeColors {
  bg: string;
  sidebar: string;
  surface: string;
  elevated: string;
  border: string;
  text: string;
  textMuted: string;
  accent: string;
  accentHover: string;
  accentText: string;
}

export interface AppTheme {
  id: string;
  name: string;
  category: ThemeCategory;
  baseMode: ThemeBaseMode;
  description: string;
  colors: ThemeColors;
}

export const PRESET_THEMES: AppTheme[] = [
  // ---- Classic Themes ----
  {
    id: 'obsidian',
    name: 'Obsidian',
    category: 'classic',
    baseMode: 'dark',
    description: 'Deep neutral slate with crisp cobalt accents.',
    colors: {
      bg: '#0e1116',
      sidebar: '#11151c',
      surface: '#151921',
      elevated: '#1c222d',
      border: '#232a36',
      text: '#e8ebf0',
      textMuted: '#8b96a8',
      accent: '#3b82f6',
      accentHover: '#2563eb',
      accentText: '#ffffff',
    },
  },
  {
    id: 'daylight',
    name: 'Daylight',
    category: 'classic',
    baseMode: 'light',
    description: 'Clean crisp paper canvas for bright rooms.',
    colors: {
      bg: '#f5f6f8',
      sidebar: '#eef0f4',
      surface: '#ffffff',
      elevated: '#f1f5f9',
      border: '#e2e5eb',
      text: '#111827',
      textMuted: '#64748b',
      accent: '#2563eb',
      accentHover: '#1d4ed8',
      accentText: '#ffffff',
    },
  },
  {
    id: 'nord',
    name: 'Nord Frost',
    category: 'classic',
    baseMode: 'dark',
    description: 'Cool arctic slate paired with glacier blue.',
    colors: {
      bg: '#1c212b',
      sidebar: '#212733',
      surface: '#262d3b',
      elevated: '#2e3748',
      border: '#374256',
      text: '#e5e9f0',
      textMuted: '#9aa7bc',
      accent: '#5ea1c8',
      accentHover: '#4c8fb5',
      accentText: '#0f172a',
    },
  },
  {
    id: 'amber-study',
    name: 'Amber Study',
    category: 'classic',
    baseMode: 'dark',
    description: 'Warm charcoal wood with soft reading gold.',
    colors: {
      bg: '#141210',
      sidebar: '#191613',
      surface: '#1f1b17',
      elevated: '#28231e',
      border: '#332c25',
      text: '#f2ece3',
      textMuted: '#a69a8b',
      accent: '#d99335',
      accentHover: '#c47f24',
      accentText: '#14100b',
    },
  },
  {
    id: 'paper-sage',
    name: 'Paper Sage',
    category: 'classic',
    baseMode: 'light',
    description: 'Soft mineral off-white with calm botanical green.',
    colors: {
      bg: '#f2f4f2',
      sidebar: '#e8ece8',
      surface: '#fafbfa',
      elevated: '#eef2ee',
      border: '#d6ded6',
      text: '#1b241d',
      textMuted: '#58695c',
      accent: '#2e7d57',
      accentHover: '#236646',
      accentText: '#ffffff',
    },
  },

  // ---- Gaming Themes ----
  {
    id: 'steam-graphite',
    name: 'Steam Graphite',
    category: 'gaming',
    baseMode: 'dark',
    description: 'Classic PC launcher blue-slate and sky accents.',
    colors: {
      bg: '#121821',
      sidebar: '#161f2b',
      surface: '#1b2635',
      elevated: '#243245',
      border: '#2d3f56',
      text: '#dbe7f4',
      textMuted: '#889eb5',
      accent: '#4aa3df',
      accentHover: '#3590ce',
      accentText: '#0b141f',
    },
  },
  {
    id: 'xbox-emerald',
    name: 'Xbox Emerald',
    category: 'gaming',
    baseMode: 'dark',
    description: 'Matte console charcoal with signature green.',
    colors: {
      bg: '#0d110e',
      sidebar: '#111713',
      surface: '#161e18',
      elevated: '#1e2921',
      border: '#26362a',
      text: '#edf2ee',
      textMuted: '#8fa394',
      accent: '#16a34a',
      accentHover: '#15803d',
      accentText: '#ffffff',
    },
  },
  {
    id: 'ps-pulse',
    name: 'PlayStation Pulse',
    category: 'gaming',
    baseMode: 'dark',
    description: 'Midnight indigo glass with sharp console blue.',
    colors: {
      bg: '#0c1020',
      sidebar: '#10152b',
      surface: '#141b36',
      elevated: '#1b2447',
      border: '#25325e',
      text: '#edf0fa',
      textMuted: '#8f9bc2',
      accent: '#2f6bff',
      accentHover: '#1d56e6',
      accentText: '#ffffff',
    },
  },
  {
    id: 'switch-coral',
    name: 'Switch Coral',
    category: 'gaming',
    baseMode: 'dark',
    description: 'Crisp handheld charcoal with energetic coral red.',
    colors: {
      bg: '#131417',
      sidebar: '#17191d',
      surface: '#1d2026',
      elevated: '#262a33',
      border: '#323845',
      text: '#f1f3f5',
      textMuted: '#9aa1ad',
      accent: '#e6424a',
      accentHover: '#cf323a',
      accentText: '#ffffff',
    },
  },
  {
    id: 'matrix-terminal',
    name: 'Cyber Terminal',
    category: 'gaming',
    baseMode: 'dark',
    description: 'High-contrast hacker black with phosphor green.',
    colors: {
      bg: '#080c09',
      sidebar: '#0c120d',
      surface: '#101912',
      elevated: '#162419',
      border: '#1f3624',
      text: '#d8f7dd',
      textMuted: '#6fa87a',
      accent: '#22c55e',
      accentHover: '#16a34a',
      accentText: '#051409',
    },
  },
  {
    id: 'night-city',
    name: 'Night City',
    category: 'gaming',
    baseMode: 'dark',
    description: 'Deep futuristic navy lit with electric amber.',
    colors: {
      bg: '#0e101c',
      sidebar: '#131626',
      surface: '#181c30',
      elevated: '#222742',
      border: '#2e3457',
      text: '#f5f2e8',
      textMuted: '#9aa0bf',
      accent: '#f5b700',
      accentHover: '#dba300',
      accentText: '#141105',
    },
  },
  {
    id: 'tactical-crimson',
    name: 'Tactical Crimson',
    category: 'gaming',
    baseMode: 'dark',
    description: 'Esports tactical slate paired with sharp red.',
    colors: {
      bg: '#101318',
      sidebar: '#141820',
      surface: '#1a1f29',
      elevated: '#222836',
      border: '#2e3647',
      text: '#f0f2f5',
      textMuted: '#939bab',
      accent: '#ff4655',
      accentHover: '#e03544',
      accentText: '#ffffff',
    },
  },
  {
    id: 'arcade-violet',
    name: 'Arcade Violet',
    category: 'gaming',
    baseMode: 'dark',
    description: 'Retro dusk indigo with vivid rose-violet highlights.',
    colors: {
      bg: '#130f1e',
      sidebar: '#181326',
      surface: '#1f1830',
      elevated: '#292040',
      border: '#372c54',
      text: '#f3eef9',
      textMuted: '#a294b8',
      accent: '#d946ef',
      accentHover: '#c026d3',
      accentText: '#ffffff',
    },
  },
  {
    id: 'witcher-steel',
    name: 'Witcher Steel',
    category: 'gaming',
    baseMode: 'dark',
    description: 'Forged iron gray with weathered bronze gold.',
    colors: {
      bg: '#121213',
      sidebar: '#171719',
      surface: '#1d1d20',
      elevated: '#27272b',
      border: '#36353a',
      text: '#eceae4',
      textMuted: '#9c978d',
      accent: '#c89b3c',
      accentHover: '#b3872e',
      accentText: '#141109',
    },
  },
];

const ACTIVE_THEME_KEY = 'kuroshelf-active-theme';
const CUSTOM_THEMES_KEY = 'kuroshelf-custom-themes';
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function isValidHexColor(val: unknown): val is string {
  return typeof val === 'string' && HEX_COLOR_RE.test(val.trim());
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = Number.parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function relativeLuminance(hex: string): number {
  if (!isValidHexColor(hex)) return 0;
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
}

export function getAutoTextColor(bgHex: string): string {
  return relativeLuminance(bgHex) > 0.4 ? '#0f172a' : '#ffffff';
}

export function shiftHex(hex: string, amount: number): string {
  if (!isValidHexColor(hex)) return hex;
  const [r, g, b] = hexToRgb(hex).map((c) => Math.max(0, Math.min(255, c + amount)));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

export function sanitizeCustomTheme(raw: any): AppTheme | null {
  if (!raw || typeof raw !== 'object') return null;
  const name = typeof raw.name === 'string' ? raw.name.trim().slice(0, 40) : '';
  if (!name) return null;
  const baseMode: ThemeBaseMode = raw.baseMode === 'light' ? 'light' : 'dark';
  const fallback = baseMode === 'light' ? PRESET_THEMES[1].colors : PRESET_THEMES[0].colors;
  const c = raw.colors || {};
  const bg = isValidHexColor(c.bg) ? c.bg : fallback.bg;
  const sidebar = isValidHexColor(c.sidebar) ? c.sidebar : shiftHex(bg, baseMode === 'dark' ? 5 : -6);
  const surface = isValidHexColor(c.surface) ? c.surface : shiftHex(bg, baseMode === 'dark' ? 9 : 8);
  const elevated = isValidHexColor(c.elevated) ? c.elevated : shiftHex(surface, baseMode === 'dark' ? 12 : -8);
  const border = isValidHexColor(c.border) ? c.border : shiftHex(surface, baseMode === 'dark' ? 22 : -22);
  const text = isValidHexColor(c.text) ? c.text : fallback.text;
  const textMuted = isValidHexColor(c.textMuted) ? c.textMuted : fallback.textMuted;
  const accent = isValidHexColor(c.accent) ? c.accent : fallback.accent;
  const accentHover = isValidHexColor(c.accentHover) ? c.accentHover : shiftHex(accent, -18);
  const accentText = isValidHexColor(c.accentText) ? c.accentText : getAutoTextColor(accent);

  const id =
    typeof raw.id === 'string' && /^custom-[a-zA-Z0-9_-]{1,48}$/.test(raw.id)
      ? raw.id
      : `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  return {
    id,
    name,
    category: 'custom',
    baseMode,
    description: typeof raw.description === 'string' ? raw.description.trim().slice(0, 90) : 'Custom user theme.',
    colors: { bg, sidebar, surface, elevated, border, text, textMuted, accent, accentHover, accentText },
  };
}

export function loadCustomThemes(): AppTheme[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_THEMES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(sanitizeCustomTheme).filter((t): t is AppTheme => t !== null).slice(0, 24);
  } catch {
    return [];
  }
}

export function saveCustomThemes(themes: AppTheme[]): void {
  try {
    window.localStorage.setItem(CUSTOM_THEMES_KEY, JSON.stringify(themes.slice(0, 24)));
  } catch {
    // Ignore quota errors
  }
}

export function loadActiveThemeId(): string {
  if (typeof window === 'undefined') return 'obsidian';
  try {
    return window.localStorage.getItem(ACTIVE_THEME_KEY) || 'obsidian';
  } catch {
    return 'obsidian';
  }
}

export function saveActiveThemeId(id: string): void {
  try {
    window.localStorage.setItem(ACTIVE_THEME_KEY, id);
  } catch {
    // Ignore storage errors
  }
}

export function resolveThemeById(id: string, customThemes: AppTheme[]): AppTheme {
  return (
    PRESET_THEMES.find((t) => t.id === id) ||
    customThemes.find((t) => t.id === id) ||
    PRESET_THEMES[0]
  );
}

export function applyThemeToDocument(theme: AppTheme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (theme.baseMode === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  root.style.setProperty('--ks-bg', theme.colors.bg);
  root.style.setProperty('--ks-sidebar', theme.colors.sidebar);
  root.style.setProperty('--ks-surface', theme.colors.surface);
  root.style.setProperty('--ks-elevated', theme.colors.elevated);
  root.style.setProperty('--ks-border', theme.colors.border);
  root.style.setProperty('--ks-text', theme.colors.text);
  root.style.setProperty('--ks-text-muted', theme.colors.textMuted);
  root.style.setProperty('--ks-accent', theme.colors.accent);
  root.style.setProperty('--ks-accent-hover', theme.colors.accentHover);
  root.style.setProperty('--ks-accent-text', theme.colors.accentText);

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', theme.colors.bg);
  }
}
