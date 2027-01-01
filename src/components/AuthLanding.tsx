import React from 'react';
import { Loader2, Moon, Palette, Sun } from 'lucide-react';
import { HERO_BANNER_PATH } from '../lib/seedSamples';
import { PWAInstallButton } from './PWAInstallButton';
import type { ThemePreference } from '../types/media';

interface AuthLandingProps {
  onSignIn: () => void;
  signingIn: boolean;
  authError: string;
  theme: ThemePreference;
  onToggleTheme: () => void;
  onOpenThemes: () => void;
}

export const AuthLanding: React.FC<AuthLandingProps> = ({
  onSignIn,
  signingIn,
  authError,
  theme,
  onToggleTheme,
  onOpenThemes,
}) => {
  return (
    <div className="min-h-screen flex flex-col ks-bg ks-text">
      {/* Clean 3-zone top bar */}
      <header className="flex items-center justify-between gap-8 px-6 lg:px-10 py-4 border-b ks-border">
        <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
          KuroShelf
        </span>
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium ks-muted">
          <a href="#features" className="hover:opacity-100 transition-opacity whitespace-nowrap shrink-0">
            Formats
          </a>
          <a href="#sources" className="hover:opacity-100 transition-opacity whitespace-nowrap shrink-0">
            Metadata Sources
          </a>
          <a href="#desktop" className="hover:opacity-100 transition-opacity whitespace-nowrap shrink-0">
            Windows App
          </a>
        </nav>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenThemes}
            aria-label="Open theme studio"
            title="Themes & Custom Maker"
            className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg border ks-border ks-muted hover:opacity-100 transition-opacity cursor-pointer whitespace-nowrap"
          >
            <Palette className="w-3.5 h-3.5 ks-accent-text" />
            <span className="hidden sm:inline">Themes</span>
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle light or dark mode"
            className="p-2 rounded-lg ks-muted hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onSignIn}
            disabled={signingIn}
            className="px-4 py-2 text-xs font-medium rounded-lg ks-accent-bg disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {signingIn ? 'Signing in...' : 'Sign in'}
          </button>
        </div>
      </header>

      {/* Main split hero */}
      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-6 lg:px-10 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-medium ks-accent-text mb-3">
                Personal desktop archive
              </p>
              <h1
                className="font-display font-bold tracking-tight ks-text leading-[1.08]"
                style={{ fontSize: 'clamp(2.2rem, 3.8vw, 3.4rem)', textWrap: 'balance' }}
              >
                One library for every chapter, episode, and campaign.
              </h1>
              <p className="mt-5 text-[15.5px] leading-relaxed ks-muted max-w-lg">
                Track manhua, manhwa, manga, anime, novels, and games in a fast Windows-ready workspace with gaming color themes, a custom theme maker, and live web metadata lookup.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={signingIn}
                  className="inline-flex items-center justify-center gap-2.5 px-5 py-2.5 text-sm font-medium rounded-lg ks-accent-bg disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {signingIn && <Loader2 className="w-4 h-4 animate-spin" />}
                  Continue with Google
                </button>
                <PWAInstallButton compact />
              </div>

              {authError && (
                <p className="mt-4 text-xs text-rose-500">{authError}</p>
              )}

              <p className="mt-6 text-xs ks-muted">
                Your library syncs privately to your account · Export to JSON or CSV anytime
              </p>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[280px] rounded-xl overflow-hidden border ks-border ks-surface">
                <img
                  src={HERO_BANNER_PATH}
                  alt="Minimalist collector desk overlooking twilight skyline with tall shelves of manga volumes"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
          </div>

          {/* 4-column feature strip below split */}
          <div
            id="features"
            className="mt-14 pt-10 border-t ks-border grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8"
          >
            <div>
              <h2 className="font-display text-sm font-semibold ks-text">
                Six media categories
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed ks-muted">
                Dedicated shelves and progress units for Manhwa, Manhua, Manga, Anime, Novels, and Games.
              </p>
            </div>
            <div id="sources">
              <h2 className="font-display text-sm font-semibold ks-text">
                Live web metadata
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed ks-muted">
                Search AniList, MyAnimeList, Steam, and Open Library directly — no API keys required.
              </p>
            </div>
            <div>
              <h2 className="font-display text-sm font-semibold ks-text">
                Gaming & custom themes
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed ks-muted">
                Switch between console-inspired presets or design and export your own color palette live.
              </p>
            </div>
            <div id="desktop">
              <h2 className="font-display text-sm font-semibold ks-text">
                Download from GitHub
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed ks-muted">
                Grab the Windows installer (.exe) or portable build directly from GitHub Releases with Start Menu and Desktop shortcuts.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
