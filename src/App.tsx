import { useEffect, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LibraryWorkspace } from './components/LibraryWorkspace';
import { LoginModal } from './components/LoginModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ThemeModal } from './components/ThemeModal';
import { loadLocalItems } from './lib/localLibrary';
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

function formatAuthError(code: string): string {
  switch (code) {
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in popup. Allow popups for this site or click "Try Redirect Sign-In" below.';
    case 'auth/network-request-failed':
      return 'Network request failed. Check your internet connection, VPN, or firewall and try again.';
    case 'auth/unauthorized-domain':
      return `This domain (${window.location.hostname}) is not authorized in Firebase Authentication yet. Add it under Firebase Console → Authentication → Settings → Authorized domains.`;
    case 'auth/operation-not-allowed':
      return 'Google sign-in is not enabled in Firebase Authentication for this project yet.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return '';
    default:
      return 'Could not complete Google sign-in. Allow popups and network access, then try again.';
  }
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileReady, setProfileReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authErrorCode, setAuthErrorCode] = useState('');
  const [loginModalOpen, setLoginModalOpen] = useState(false);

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
    void getRedirectResult(auth).catch((err) => {
      const code = (err as { code?: string })?.code ?? '';
      if (code) {
        setAuthErrorCode(code);
        setAuthError(formatAuthError(code));
        setLoginModalOpen(true);
      }
    });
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
    setAuthErrorCode('');
    try {
      await signInWithPopup(auth, googleProvider);
      setLoginModalOpen(false);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      const formatted = formatAuthError(code);
      if (formatted) {
        setAuthErrorCode(code);
        setAuthError(formatted);
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleRedirectSignIn = async () => {
    setSigningIn(true);
    setAuthError('');
    setAuthErrorCode('');
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      const formatted = formatAuthError(code);
      if (formatted) {
        setAuthErrorCode(code);
        setAuthError(formatted);
      }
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
          onSignIn={() => {
            setAuthError('');
            setAuthErrorCode('');
            setLoginModalOpen(true);
          }}
          signingIn={signingIn}
          onSignOut={handleSignOut}
        />
      )}

      <LoginModal
        open={loginModalOpen}
        signingIn={signingIn}
        authError={authError}
        authErrorCode={authErrorCode}
        localItemCount={user ? 0 : loadLocalItems().length}
        onGoogleSignIn={() => void handleSignIn()}
        onRedirectSignIn={() => void handleRedirectSignIn()}
        onClose={() => {
          setAuthError('');
          setAuthErrorCode('');
          setLoginModalOpen(false);
        }}
      />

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
