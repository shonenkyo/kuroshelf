import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  Palette,
  Pencil,
  Plus,
  Shuffle,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  applyThemeToDocument,
  getAutoTextColor,
  getContrastRatio,
  isValidHexColor,
  PRESET_THEMES,
  sanitizeCustomTheme,
  shiftHex,
  type AppTheme,
  type ThemeBaseMode,
  type ThemeCategory,
  type ThemeColors,
} from '../lib/themes';

interface ThemeModalProps {
  activeTheme: AppTheme;
  customThemes: AppTheme[];
  onSelectTheme: (theme: AppTheme) => void;
  onSaveCustomTheme: (theme: AppTheme) => void;
  onDeleteCustomTheme: (id: string) => void;
  onClose: () => void;
}

type StudioTab = 'gallery' | 'maker';
type FilterCat = 'all' | ThemeCategory;

function hslToHex(h: number, s: number, l: number): string {
  const sn = s / 100;
  const ln = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sn * Math.min(ln, 1 - ln);
  const f = (n: number) =>
    Math.round(255 * (ln - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))));
  return `#${[f(0), f(8), f(4)].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
}

export const ThemeModal: React.FC<ThemeModalProps> = ({
  activeTheme,
  customThemes,
  onSelectTheme,
  onSaveCustomTheme,
  onDeleteCustomTheme,
  onClose,
}) => {
  const [tab, setTab] = useState<StudioTab>('gallery');
  const [filterCat, setFilterCat] = useState<FilterCat>('all');

  // Custom theme builder state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('My Custom Theme');
  const [baseMode, setBaseMode] = useState<ThemeBaseMode>(activeTheme.baseMode);
  const [colors, setColors] = useState<ThemeColors>({ ...activeTheme.colors });
  const [message, setMessage] = useState('');
  const importRef = useRef<HTMLInputElement>(null);

  const allThemes = useMemo(
    () => [...PRESET_THEMES, ...customThemes],
    [customThemes]
  );

  const filteredThemes = useMemo(() => {
    if (filterCat === 'all') return allThemes;
    return allThemes.filter((t) => t.category === filterCat);
  }, [allThemes, filterCat]);

  const textContrast = getContrastRatio(colors.text, colors.surface);
  const accentContrast = getContrastRatio(colors.accentText, colors.accent);

  const updateColor = (key: keyof ThemeColors, value: string) => {
    setColors((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'accent' && isValidHexColor(value)) {
        next.accentHover = shiftHex(value, -18);
        next.accentText = getAutoTextColor(value);
      }
      // Live preview on the actual running app immediately!
      applyThemeToDocument({
        id: editingId || 'preview',
        name,
        category: 'custom',
        baseMode,
        description: '',
        colors: next,
      });
      return next;
    });
  };

  const handleClose = () => {
    // Restore active saved theme if user closed without saving preview
    applyThemeToDocument(activeTheme);
    onClose();
  };

  const startFromTheme = (theme: AppTheme, editExisting: boolean) => {
    setEditingId(editExisting ? theme.id : null);
    setName(editExisting ? theme.name : `${theme.name} Remix`);
    setBaseMode(theme.baseMode);
    setColors({ ...theme.colors });
    setMessage('');
    setTab('maker');
    applyThemeToDocument(theme);
  };

  const handleSwitchBaseMode = (nextMode: ThemeBaseMode) => {
    setBaseMode(nextMode);
    const nextColors: ThemeColors =
      nextMode === 'light'
        ? {
            bg: '#f5f6f8',
            sidebar: '#ecedf2',
            surface: '#ffffff',
            elevated: '#f1f5f9',
            border: '#dce0e8',
            text: '#111827',
            textMuted: '#64748b',
            accent: colors.accent,
            accentHover: shiftHex(colors.accent, -18),
            accentText: getAutoTextColor(colors.accent),
          }
        : {
            bg: '#0e1116',
            sidebar: '#12161e',
            surface: '#161b24',
            elevated: '#1f2633',
            border: '#262f3e',
            text: '#e8ebf0',
            textMuted: '#8d98aa',
            accent: colors.accent,
            accentHover: shiftHex(colors.accent, -18),
            accentText: getAutoTextColor(colors.accent),
          };
    setColors(nextColors);
    applyThemeToDocument({
      id: editingId || 'preview',
      name,
      category: 'custom',
      baseMode: nextMode,
      description: '',
      colors: nextColors,
    });
  };

  const handleRandomize = () => {
    const hue = Math.floor(Math.random() * 360);
    const accentHue = (hue + (Math.random() > 0.5 ? 160 : 35)) % 360;
    const isDark = baseMode === 'dark';
    const nextColors: ThemeColors = isDark
      ? {
          bg: hslToHex(hue, 24, 6),
          sidebar: hslToHex(hue, 22, 9),
          surface: hslToHex(hue, 20, 12),
          elevated: hslToHex(hue, 18, 17),
          border: hslToHex(hue, 18, 22),
          text: hslToHex(hue, 15, 92),
          textMuted: hslToHex(hue, 12, 62),
          accent: hslToHex(accentHue, 80, 56),
          accentHover: hslToHex(accentHue, 80, 48),
          accentText: '',
        }
      : {
          bg: hslToHex(hue, 20, 96),
          sidebar: hslToHex(hue, 18, 92),
          surface: hslToHex(hue, 20, 99),
          elevated: hslToHex(hue, 16, 94),
          border: hslToHex(hue, 14, 84),
          text: hslToHex(hue, 28, 13),
          textMuted: hslToHex(hue, 14, 42),
          accent: hslToHex(accentHue, 74, 46),
          accentHover: hslToHex(accentHue, 76, 38),
          accentText: '',
        };
    nextColors.accentText = getAutoTextColor(nextColors.accent);
    setColors(nextColors);
    applyThemeToDocument({
      id: editingId || 'preview',
      name,
      category: 'custom',
      baseMode,
      description: '',
      colors: nextColors,
    });
  };

  const handleSaveCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeCustomTheme({
      id: editingId || undefined,
      name: name.trim() || 'Custom Theme',
      baseMode,
      description: 'Created in Theme Studio.',
      colors,
    });
    if (!cleaned) {
      setMessage('Enter a valid theme name.');
      return;
    }
    onSaveCustomTheme(cleaned);
    onSelectTheme(cleaned);
    setEditingId(cleaned.id);
    setMessage(`Saved & applied “${cleaned.name}”.`);
    setTab('gallery');
    setFilterCat('custom');
  };

  const handleExportTheme = () => {
    const payload = JSON.stringify(
      { name, baseMode, colors, description: 'Exported from KuroShelf Theme Studio' },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(name || 'custom-theme').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.theme.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setMessage('Exported theme JSON file.');
  };

  const handleImportTheme = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const cleaned = sanitizeCustomTheme(parsed);
      if (!cleaned) {
        setMessage('Invalid theme file.');
        return;
      }
      onSaveCustomTheme(cleaned);
      onSelectTheme(cleaned);
      setMessage(`Imported “${cleaned.name}”.`);
      setTab('gallery');
      setFilterCat('custom');
    } catch {
      setMessage('Could not read theme JSON.');
    }
  };

  const colorFields: { key: keyof ThemeColors; label: string }[] = [
    { key: 'bg', label: 'Canvas Background' },
    { key: 'sidebar', label: 'Sidebar & Chrome' },
    { key: 'surface', label: 'Card Surface' },
    { key: 'elevated', label: 'Elevated Surface' },
    { key: 'border', label: 'Border Hairline' },
    { key: 'accent', label: 'Primary Accent' },
    { key: 'text', label: 'Primary Text' },
    { key: 'textMuted', label: 'Muted Text' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4"
      onClick={handleClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-xl border ks-border ks-surface overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b ks-border px-6 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <Palette className="w-5 h-5 ks-accent-text shrink-0" />
            <div>
              <h2 className="font-display text-lg font-semibold ks-text">
                Themes & Custom Maker
              </h2>
              <p className="text-xs ks-muted">
                Pick a classic or gaming preset, or design and share your own custom palette.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close theme studio"
            className="p-2 rounded-lg ks-muted hover:opacity-100 hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b ks-border px-6 py-2.5 ks-bg">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                applyThemeToDocument(activeTheme);
                setTab('gallery');
              }}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'gallery'
                  ? 'ks-accent-bg'
                  : 'ks-muted hover:opacity-100'
              }`}
            >
              Preset & Saved Themes
            </button>
            <button
              type="button"
              onClick={() => startFromTheme(activeTheme, activeTheme.category === 'custom')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'maker'
                  ? 'ks-accent-bg'
                  : 'ks-muted hover:opacity-100'
              }`}
            >
              Custom Theme Maker
            </button>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={importRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportTheme}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => importRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-lg border ks-border ks-muted hover:opacity-100 transition-opacity cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              Import JSON
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {message && (
            <p className="mb-4 text-xs font-medium ks-accent-text">{message}</p>
          )}

          {tab === 'gallery' ? (
            <div className="space-y-5">
              {/* Category Filter */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { id: 'all' as FilterCat, label: `All (${allThemes.length})` },
                    { id: 'gaming' as FilterCat, label: `Gaming (${PRESET_THEMES.filter((t) => t.category === 'gaming').length})` },
                    { id: 'classic' as FilterCat, label: `Classic (${PRESET_THEMES.filter((t) => t.category === 'classic').length})` },
                    { id: 'custom' as FilterCat, label: `My Custom (${customThemes.length})` },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFilterCat(f.id)}
                      className={`px-3 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                        filterCat === f.id
                          ? 'ks-accent-border ks-accent-text'
                          : 'ks-border ks-muted hover:opacity-100'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => startFromTheme(activeTheme, false)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border ks-border ks-text hover:opacity-90 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Create Custom
                </button>
              </div>

              {filteredThemes.length === 0 ? (
                <div className="py-12 text-center rounded-xl border border-dashed ks-border">
                  <p className="text-sm ks-muted">No custom themes saved yet.</p>
                  <button
                    type="button"
                    onClick={() => startFromTheme(activeTheme, false)}
                    className="mt-3 px-4 py-2 text-xs font-medium rounded-lg ks-accent-bg cursor-pointer"
                  >
                    Open Theme Maker
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredThemes.map((t) => {
                    const isActive = activeTheme.id === t.id;
                    return (
                      <div
                        key={t.id}
                        className="group rounded-xl border overflow-hidden transition-all"
                        style={{
                          borderColor: isActive ? t.colors.accent : 'var(--ks-border)',
                          backgroundColor: 'var(--ks-bg)',
                        }}
                      >
                        {/* Live mini UI preview */}
                        <button
                          type="button"
                          onClick={() => {
                            onSelectTheme(t);
                            setMessage(`Applied “${t.name}”.`);
                          }}
                          className="w-full h-24 flex overflow-hidden cursor-pointer text-left"
                          style={{ backgroundColor: t.colors.bg }}
                        >
                          <div
                            className="w-12 h-full p-2 flex flex-col gap-1.5 border-r shrink-0"
                            style={{ backgroundColor: t.colors.sidebar, borderColor: t.colors.border }}
                          >
                            <div className="h-2 w-7 rounded-sm" style={{ backgroundColor: t.colors.text, opacity: 0.85 }} />
                            <div className="h-1.5 w-8 rounded-sm" style={{ backgroundColor: t.colors.accent }} />
                            <div className="h-1.5 w-6 rounded-sm" style={{ backgroundColor: t.colors.textMuted, opacity: 0.45 }} />
                            <div className="h-1.5 w-7 rounded-sm" style={{ backgroundColor: t.colors.textMuted, opacity: 0.35 }} />
                          </div>
                          <div className="flex-1 p-2.5 flex flex-col justify-between">
                            <div className="flex items-center justify-between gap-2">
                              <div className="h-2 w-16 rounded-sm" style={{ backgroundColor: t.colors.text, opacity: 0.85 }} />
                              <div className="h-3.5 w-9 rounded-sm" style={{ backgroundColor: t.colors.accent }} />
                            </div>
                            <div className="grid grid-cols-3 gap-1.5">
                              {[0, 1, 2].map((idx) => (
                                <div
                                  key={idx}
                                  className="h-10 rounded border p-1 flex flex-col justify-end"
                                  style={{ backgroundColor: t.colors.surface, borderColor: t.colors.border }}
                                >
                                  <div
                                    className="h-1 rounded-full"
                                    style={{
                                      backgroundColor: idx === 0 ? t.colors.accent : t.colors.textMuted,
                                      width: idx === 0 ? '80%' : '55%',
                                      opacity: idx === 0 ? 1 : 0.4,
                                    }}
                                  />
                                </div>
                              ))}
                            </div>
                          </div>
                        </button>

                        {/* Meta row */}
                        <div className="p-3 flex items-start justify-between gap-2 border-t ks-border">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-semibold ks-text truncate">
                                {t.name}
                              </span>
                              {isActive && <Check className="w-3.5 h-3.5 ks-accent-text shrink-0" />}
                            </div>
                            <p className="text-[11px] ks-muted mt-0.5 line-clamp-1">
                              {t.category === 'gaming' ? 'Gaming' : t.category === 'custom' ? 'Custom' : 'Classic'} · {t.baseMode === 'dark' ? 'Dark' : 'Light'}
                            </p>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => startFromTheme(t, t.category === 'custom')}
                              title={t.category === 'custom' ? 'Edit theme' : 'Remix this theme'}
                              className="p-1.5 rounded-md ks-muted hover:opacity-100 hover:bg-white/10 transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            {t.category === 'custom' && (
                              <button
                                type="button"
                                onClick={() => onDeleteCustomTheme(t.id)}
                                title="Delete custom theme"
                                className="p-1.5 rounded-md text-rose-500 hover:bg-rose-500/15 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleSaveCustom} className="space-y-6">
              {/* Name, base mode, randomize */}
              <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_auto] gap-3 items-end">
                <div>
                  <label className="block text-xs font-medium ks-text mb-1.5">
                    Theme Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Elden Gold, Neon Arcade, Cozy Night"
                    className="w-full rounded-lg border ks-border ks-bg px-3 py-2 text-sm ks-text focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <span className="block text-xs font-medium ks-text mb-1.5">Base Mode</span>
                  <div className="flex items-center rounded-lg border ks-border overflow-hidden">
                    {(['dark', 'light'] as ThemeBaseMode[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => handleSwitchBaseMode(m)}
                        className={`px-3.5 py-2 text-xs font-medium capitalize transition-colors cursor-pointer ${
                          baseMode === m ? 'ks-accent-bg' : 'ks-bg ks-muted'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleRandomize}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border ks-border ks-text hover:opacity-85 transition-opacity cursor-pointer whitespace-nowrap"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  Randomize
                </button>
              </div>

              {/* Color Swatches Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {colorFields.map(({ key, label }) => (
                  <div
                    key={key}
                    className="rounded-lg border ks-border ks-bg p-3 flex flex-col gap-2"
                  >
                    <label className="text-[11.5px] font-medium ks-muted">{label}</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={isValidHexColor(colors[key]) ? colors[key] : '#000000'}
                        onChange={(e) => updateColor(key, e.target.value)}
                        aria-label={`Pick ${label}`}
                        className="h-8 w-10 rounded cursor-pointer border-0 bg-transparent p-0"
                      />
                      <input
                        type="text"
                        maxLength={7}
                        value={colors[key]}
                        onChange={(e) => updateColor(key, e.target.value)}
                        className="flex-1 min-w-0 rounded border ks-border ks-surface px-2 py-1 text-xs font-mono-num ks-text focus:outline-none"
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Contrast indicator + live preview */}
              <div className="grid grid-cols-1 md:grid-cols-[1fr_240px] gap-4 items-stretch">
                <div
                  className="rounded-xl border p-4 flex flex-col justify-between gap-3"
                  style={{ backgroundColor: colors.surface, borderColor: colors.border }}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-display text-sm font-semibold" style={{ color: colors.text }}>
                        Live Component Preview
                      </p>
                      <p className="text-xs mt-0.5" style={{ color: colors.textMuted }}>
                        Manhwa · Active · 84 / 142 ch
                      </p>
                    </div>
                    <span
                      className="px-3 py-1.5 rounded-md text-xs font-medium shrink-0"
                      style={{ backgroundColor: colors.accent, color: colors.accentText }}
                    >
                      Add Title
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: colors.elevated }}>
                    <div className="h-full w-3/5 rounded-full" style={{ backgroundColor: colors.accent }} />
                  </div>
                </div>

                <div className="rounded-xl border ks-border ks-bg p-4 flex flex-col justify-center gap-2 text-xs">
                  <p className="font-medium ks-text">Readability Check</p>
                  <div className="flex items-center justify-between">
                    <span className="ks-muted">Text / Card</span>
                    <span className="font-mono-num ks-text">
                      {textContrast}:1 · {textContrast >= 7 ? 'AAA' : textContrast >= 4.5 ? 'AA' : 'Low'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="ks-muted">Button Label</span>
                    <span className="font-mono-num ks-text">
                      {accentContrast}:1 · {accentContrast >= 7 ? 'AAA' : accentContrast >= 4.5 ? 'AA' : 'Low'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t ks-border">
                <button
                  type="button"
                  onClick={handleExportTheme}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border ks-border ks-muted hover:opacity-100 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Theme JSON
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleClose}
                    className="px-4 py-2 text-xs font-medium rounded-lg border ks-border ks-text cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 text-xs font-medium rounded-lg ks-accent-bg cursor-pointer"
                  >
                    {editingId ? 'Save & Apply Theme' : 'Save Custom Theme'}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
