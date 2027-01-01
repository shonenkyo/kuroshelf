import React from 'react';
import { Cloud, Loader2, ShieldCheck, X } from 'lucide-react';

interface LoginModalProps {
  open: boolean;
  signingIn: boolean;
  authError: string;
  authErrorCode?: string;
  localItemCount: number;
  onGoogleSignIn: () => void;
  onRedirectSignIn: () => void;
  onClose: () => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  open,
  signingIn,
  authError,
  authErrorCode,
  localItemCount,
  onGoogleSignIn,
  onRedirectSignIn,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-modal-title"
        className="w-full max-w-sm rounded-xl border ks-border ks-surface p-6 space-y-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="login-modal-title"
              className="font-display text-lg font-bold ks-text"
            >
              Sign in to KuroShelf
            </h2>
            <p className="text-xs ks-muted mt-1 leading-relaxed">
              Optional cloud sync — KuroShelf is completely free without signing in.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign-in dialog"
            className="p-1.5 rounded-lg ks-muted hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5 text-xs ks-muted">
          <div className="flex items-start gap-2.5">
            <Cloud className="w-4 h-4 ks-accent-text shrink-0 mt-0.5" />
            <span>
              Back up your titles, collections, ratings, and reading progress across devices.
            </span>
          </div>
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
            <span>
              Your library stays strictly private to your Google account.
            </span>
          </div>
          {localItemCount > 0 && (
            <p className="rounded-lg border ks-border ks-elevated px-3 py-2 text-[11.5px] ks-text">
              You have <strong>{localItemCount}</strong> local {localItemCount === 1 ? 'title' : 'titles'} saved on this device. After signing in, you can import them to your cloud library in one click.
            </p>
          )}
        </div>

        {authError && (
          <div className="text-xs text-rose-600 dark:text-rose-400 rounded-lg border border-rose-500/30 bg-rose-50 dark:bg-rose-950/50 px-3 py-2 space-y-2">
            <p className="leading-relaxed">{authError}</p>
            {(authErrorCode === 'auth/popup-blocked' || authErrorCode === 'auth/internal-error') && (
              <button
                type="button"
                disabled={signingIn}
                onClick={onRedirectSignIn}
                className="inline-flex items-center font-semibold underline hover:opacity-80 disabled:opacity-50 cursor-pointer"
              >
                Try Redirect Sign-In
              </button>
            )}
          </div>
        )}

        <div className="space-y-2">
          <button
            type="button"
            disabled={signingIn}
            onClick={onGoogleSignIn}
            className="w-full inline-flex items-center justify-center gap-2.5 py-2.5 px-4 text-sm font-medium rounded-lg ks-accent-bg hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
          >
            {signingIn ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.18v2.73h5.51c-.24 1.27-.96 2.34-2.05 3.06v2.54h3.31c1.94-1.78 3.06-4.4 3.06-7.53 0-.27-.02-.54-.05-.8z"
                />
                <path
                  fill="currentColor"
                  opacity="0.85"
                  d="M12.17 21c2.77 0 5.1-.92 6.8-2.49l-3.31-2.54c-.92.62-2.1.99-3.49.99-2.68 0-4.96-1.81-5.77-4.25H2.98v2.63C4.67 18.7 8.15 21 12.17 21z"
                />
                <path
                  fill="currentColor"
                  opacity="0.7"
                  d="M6.4 12.71a5.9 5.9 0 0 1 0-3.79V6.29H2.98a9.01 9.01 0 0 0 0 9.05l3.42-2.63z"
                />
                <path
                  fill="currentColor"
                  opacity="0.95"
                  d="M12.17 6.66c1.51 0 2.86.52 3.93 1.54l2.94-2.94C17.26 3.59 14.94 2.62 12.17 2.62c-4.02 0-7.5 2.3-9.19 5.67l3.42 2.63c.81-2.44 3.09-4.26 5.77-4.26z"
                />
              </svg>
            )}
            {signingIn ? 'Signing in…' : 'Continue with Google'}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="w-full py-2 px-4 text-xs font-medium rounded-lg border ks-border ks-muted hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
          >
            Continue without signing in
          </button>

          <p className="text-[10.5px] ks-muted text-center leading-relaxed pt-1">
            Allow popups and internet access if prompted by Windows Firewall or your browser.
          </p>
        </div>
      </div>
    </div>
  );
};
