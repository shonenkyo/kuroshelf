import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LibraryWorkspace } from './components/LibraryWorkspace';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ThemeModal } from './components/ThemeModal';
import {
  auth,
  ensureUserProfile,
  googleProvider,
  persistThemePreference,
  testConnection,
} from './lib/firebase';
import {
  applyThemeToDocument,
  loadActiveThemeId,
  loadCustomThemes,
  resolveThemeById,
  saveActiveThemeId,
  saveCustomThemes,
  type AppTheme,
} from './lib/themes';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileReady, setProfileReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');

  const [customThemes, setCustomThemes] = useState<AppTheme[]>(() => loadCustomThemes());
  const [activeThemeId, setActiveThemeId] = useState<string>(() => loadActiveThemeId());
  const [themeModalOpen, setThemeModalOpen] = useState(false);

  const activeTheme = resolveThemeById(activeThemeId, customThemes);

  useEffect(() => {
    applyThemeToDocument(activeTheme);
    saveActiveThemeId(activeTheme.id);
  }, [activeTheme]);

  useEffect(() => {
    void testConnection();
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        setProfileReady(false);
        try {
          await ensureUserProfile(
            nextUser.uid,
            nextUser.displayName,
            nextUser.photoURL,
            activeTheme.baseMode
          );
        } catch (err) {
          console.error('Failed to initialize profile:', err);
          setAuthError('Could not initialize your library profile. Please try signing in again.');
        } finally {
          setProfileReady(true);
        }
      } else {
        setProfileReady(false);
      }
    });
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectTheme = (nextTheme: AppTheme) => {
    setActiveThemeId(nextTheme.id);
    applyThemeToDocument(nextTheme);
    saveActiveThemeId(nextTheme.id);
    if (user && profileReady) {
      void persistThemePreference(user.uid, nextTheme.baseMode).catch(() => {});
    }
  };

  const handleQuickToggleTheme = () => {
    const nextId = activeTheme.baseMode === 'dark' ? 'daylight' : 'obsidian';
    const nextTheme = resolveThemeById(nextId, customThemes);
    handleSelectTheme(nextTheme);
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
      const fallback = resolveThemeById('obsidian', []);
      handleSelectTheme(fallback);
    }
  };

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed.';
      if (!msg.includes('popup-closed-by-user') && !msg.includes('cancelled-popup-request')) {
        setAuthError('Could not complete Google sign-in. Please allow popups and try again.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.error('Sign-out error:', err);
    }
  };

  return (
    <ErrorBoundary>
      {!authReady || (user && !profileReady) ? (
        <div className="min-h-screen flex items-center justify-center ks-bg">
          <div className="flex items-center gap-3 text-sm ks-muted">
            <Loader2 className="w-4 h-4 animate-spin ks-accent-text" />
            <span>Loading KuroShelf...</span>
          </div>
        </div>
      ) : (
        <LibraryWorkspace
          user={user}
          theme={activeTheme.baseMode}
          activeThemeName={activeTheme.name}
          activeThemeAccent={activeTheme.colors.accent}
          onToggleTheme={handleQuickToggleTheme}
          onOpenThemes={() => setThemeModalOpen(true)}
          onSignIn={() => void handleSignIn()}
          signingIn={signingIn}
          onSignOut={handleSignOut}
        />
      )}

      {authError && (
        <div className="fixed bottom-4 right-4 z-50 max-w-sm rounded-lg border border-rose-500/40 bg-rose-50 dark:bg-rose-950/90 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-200 flex items-center gap-3">
          <span>{authError}</span>
          <button
            type="button"
            onClick={() => setAuthError('')}
            className="font-semibold hover:opacity-80 cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {themeModalOpen && (
        <ThemeModal
          activeTheme={activeTheme}
          customThemes={customThemes}
          onSelectTheme={handleSelectTheme}
          onSaveCustomTheme={handleSaveCustomTheme}
          onDeleteCustomTheme={handleDeleteCustomTheme}
          onClose={() => setThemeModalOpen(false)}
        />
      )}

      <OfflineIndicator />
    </ErrorBoundary>
  );
}
