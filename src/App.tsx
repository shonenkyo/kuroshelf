import { lazy, Suspense, useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LibraryWorkspace } from './components/LibraryWorkspace';
import { OfflineIndicator } from './components/OfflineIndicator';
import {
  applyThemeToDocument,
  loadActiveThemeId,
  loadCustomThemes,
  resolveThemeById,
  saveActiveThemeId,
  saveCustomThemes,
  type AppTheme,
} from './lib/themes';

const ThemeModal = lazy(() =>
  import('./components/ThemeModal').then((m) => ({ default: m.ThemeModal }))
);

export default function App() {
  const [customThemes, setCustomThemes] = useState<AppTheme[]>(() => loadCustomThemes());
  const [activeThemeId, setActiveThemeId] = useState<string>(() => loadActiveThemeId());
  const [themeModalOpen, setThemeModalOpen] = useState(false);

  const activeTheme = resolveThemeById(activeThemeId, customThemes);

  useEffect(() => {
    applyThemeToDocument(activeTheme);
    saveActiveThemeId(activeTheme.id);
  }, [activeTheme]);

  const handleSelectTheme = (nextTheme: AppTheme) => {
    setActiveThemeId(nextTheme.id);
    applyThemeToDocument(nextTheme);
    saveActiveThemeId(nextTheme.id);
  };

  const handleQuickToggleTheme = () => {
    const nextId = activeTheme.baseMode === 'dark' ? 'daylight' : 'obsidian';
    handleSelectTheme(resolveThemeById(nextId, customThemes));
  };

  const handleSaveCustomTheme = (theme: AppTheme) => {
    setCustomThemes((prev) => {
      const exists = prev.some((t) => t.id === theme.id);
      const next = exists
        ? prev.map((t) => (t.id === theme.id ? theme : t))
        : [...prev, theme];
      saveCustomThemes(next);
      return next;
    });
  };

  const handleDeleteCustomTheme = (id: string) => {
    setCustomThemes((prev) => {
      const next = prev.filter((t) => t.id !== id);
      saveCustomThemes(next);
      return next;
    });
    if (activeThemeId === id) {
      handleSelectTheme(resolveThemeById('obsidian', []));
    }
  };

  return (
    <ErrorBoundary>
      <LibraryWorkspace
        theme={activeTheme.baseMode}
        activeThemeName={activeTheme.name}
        activeThemeAccent={activeTheme.colors.accent}
        onToggleTheme={handleQuickToggleTheme}
        onOpenThemes={() => setThemeModalOpen(true)}
      />

      {themeModalOpen && (
        <Suspense fallback={null}>
          <ThemeModal
            activeTheme={activeTheme}
            customThemes={customThemes}
            onSelectTheme={handleSelectTheme}
            onSaveCustomTheme={handleSaveCustomTheme}
            onDeleteCustomTheme={handleDeleteCustomTheme}
            onClose={() => setThemeModalOpen(false)}
          />
        </Suspense>
      )}

      <OfflineIndicator />
    </ErrorBoundary>
  );
}
