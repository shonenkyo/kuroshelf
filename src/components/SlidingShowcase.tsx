import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Shuffle, Sparkles } from 'lucide-react';
import { getMediaTypeLabel, type MediaType, type ShowcaseItem } from '../types/media';
import { CoverImage } from './CoverImage';

interface SlidingShowcaseProps {
  items: ShowcaseItem[];
  onSelect?: (item: ShowcaseItem) => void;
  onActiveChange?: (item: ShowcaseItem) => void;
  onShuffle?: () => void;
  autoIntervalMs?: number;
  variant?: 'hero' | 'banner' | 'card';
  label?: string;
  className?: string;
}

interface SlideTransition {
  currentIdx: number;
  prevIdx: number | null;
  direction: 'right' | 'left';
  nonce: number;
}

export const SlidingShowcase: React.FC<SlidingShowcaseProps> = ({
  items,
  onSelect,
  onActiveChange,
  onShuffle,
  autoIntervalMs = 3800,
  variant = 'hero',
  label,
  className = '',
}) => {
  const safeLen = items.length;
  const [slide, setSlide] = useState<SlideTransition>({
    currentIdx: 0,
    prevIdx: null,
    direction: 'right',
    nonce: 0,
  });
  const [paused, setPaused] = useState(false);
  const timerRef = useRef<number | null>(null);
  const lastActiveIdRef = useRef<string | null>(null);

  // Keep index valid whenever the items pool changes, avoiding showing the exact same cover twice in a row on shuffle
  useEffect(() => {
    setSlide((prev) => {
      if (safeLen === 0) return { currentIdx: 0, prevIdx: null, direction: 'right', nonce: prev.nonce + 1 };
      const nextIdx =
        safeLen > 1 && lastActiveIdRef.current && items[0]?.id === lastActiveIdRef.current
          ? 1
          : 0;
      return {
        currentIdx: nextIdx,
        prevIdx: null,
        direction: 'right',
        nonce: prev.nonce + 1,
      };
    });
  }, [items, safeLen]);

  const stepTo = useCallback(
    (targetIdx: number, direction: 'right' | 'left' = 'right') => {
      if (safeLen <= 1) return;
      setSlide((prev) => {
        const normalized = ((targetIdx % safeLen) + safeLen) % safeLen;
        if (normalized === prev.currentIdx) return prev;
        return {
          currentIdx: normalized,
          prevIdx: prev.currentIdx,
          direction,
          nonce: prev.nonce + 1,
        };
      });
    },
    [safeLen]
  );

  const stepNext = useCallback(() => {
    setSlide((prev) => {
      if (safeLen <= 1) return prev;
      return {
        currentIdx: (prev.currentIdx + 1) % safeLen,
        prevIdx: prev.currentIdx,
        direction: 'right',
        nonce: prev.nonce + 1,
      };
    });
  }, [safeLen]);

  const stepPrev = useCallback(() => {
    setSlide((prev) => {
      if (safeLen <= 1) return prev;
      return {
        currentIdx: (prev.currentIdx - 1 + safeLen) % safeLen,
        prevIdx: prev.currentIdx,
        direction: 'left',
        nonce: prev.nonce + 1,
      };
    });
  }, [safeLen]);

  // Clear exiting slide after animation ends so DOM stays lightweight
  useEffect(() => {
    if (slide.prevIdx === null) return;
    const t = window.setTimeout(() => {
      setSlide((curr) => (curr.nonce === slide.nonce ? { ...curr, prevIdx: null } : curr));
    }, 720);
    return () => window.clearTimeout(t);
  }, [slide.nonce, slide.prevIdx]);

  // Auto-advance timer (pauses on hover / focus)
  useEffect(() => {
    if (safeLen <= 1 || paused) return;
    timerRef.current = window.setTimeout(stepNext, autoIntervalMs);
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, [slide.nonce, paused, safeLen, autoIntervalMs, stepNext]);

  const active = safeLen > 0 ? items[slide.currentIdx % safeLen] : null;
  const previous = slide.prevIdx !== null && safeLen > 0 ? items[slide.prevIdx % safeLen] : null;

  useEffect(() => {
    if (active) {
      lastActiveIdRef.current = active.id;
      onActiveChange?.(active);
    }
  }, [active, onActiveChange]);

  // Upcoming covers for the right-side peek deck
  const upcoming = useMemo(() => {
    if (safeLen <= 1) return [];
    const maxPeek = variant === 'banner' ? 3 : 2;
    const out: { item: ShowcaseItem; idx: number }[] = [];
    for (let offset = 1; offset <= Math.min(maxPeek, safeLen - 1); offset += 1) {
      const idx = (slide.currentIdx + offset) % safeLen;
      out.push({ item: items[idx], idx });
    }
    return out;
  }, [items, safeLen, slide.currentIdx, variant]);

  if (!active) return null;

  const enterClass =
    slide.prevIdx === null
      ? ''
      : slide.direction === 'right'
        ? 'ks-slide-in-right'
        : 'ks-slide-in-left';
  const exitClass =
    slide.direction === 'right' ? 'ks-slide-out-right' : 'ks-slide-out-left';

  // Compact animated cover thumbnail card (used inside category shelves & browse cards)
  if (variant === 'card') {
    return (
      <div
        className={`relative isolate overflow-hidden bg-[#12161e] ${paused ? 'ks-slider-paused' : ''} ${className}`}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        {previous && (
          <div key={`prev-${slide.nonce}`} className={`absolute inset-0 z-0 ${exitClass}`}>
            <CoverImage
              src={previous.coverUrl}
              fallbackSrc={previous.fallbackCoverUrl}
              alt={previous.title}
              mediaType={previous.mediaType}
              loading="eager"
              className="w-full h-full"
            />
          </div>
        )}
        <div
          key={`curr-${slide.nonce}-${active.id}`}
          className={`absolute inset-0 z-10 ${enterClass}`}
        >
          <CoverImage
            src={active.coverUrl}
            fallbackSrc={active.fallbackCoverUrl}
            alt={active.title}
            mediaType={active.mediaType}
            loading="eager"
            className="w-full h-full ks-ken-burns"
          />
        </div>
        {safeLen > 1 && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[2px] bg-white/15">
            <div
              key={`prog-${slide.nonce}`}
              className="h-full ks-slide-progress-bar"
              style={
                {
                  backgroundColor: 'var(--ks-accent)',
                  '--ks-slide-duration': `${autoIntervalMs}ms`,
                } as React.CSSProperties
              }
            />
          </div>
        )}
      </div>
    );
  }

  // Banner variant (right-side animated cover strip for dedicated Category pages)
  if (variant === 'banner') {
    return (
      <div
        className={`flex items-center gap-2.5 shrink-0 ${paused ? 'ks-slider-paused' : ''} ${className}`}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        {/* Main active right-sliding cover */}
        <button
          type="button"
          onClick={() => onSelect?.(active)}
          title={`Search “${active.title}”`}
          className="group relative w-[76px] sm:w-[88px] aspect-[3/4] rounded-lg overflow-hidden border border-white/15 shadow-lg bg-[#12161e] cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2"
        >
          {previous && (
            <div key={`bprev-${slide.nonce}`} className={`absolute inset-0 z-0 ${exitClass}`}>
              <CoverImage
                src={previous.coverUrl}
                fallbackSrc={previous.fallbackCoverUrl}
                alt={previous.title}
                mediaType={previous.mediaType}
                loading="eager"
                className="w-full h-full"
              />
            </div>
          )}
          <div
            key={`bcurr-${slide.nonce}-${active.id}`}
            className={`absolute inset-0 z-10 ${enterClass}`}
          >
            <CoverImage
              src={active.coverUrl}
              fallbackSrc={active.fallbackCoverUrl}
              alt={active.title}
              mediaType={active.mediaType}
              loading="eager"
              className="w-full h-full transition-transform duration-300 group-hover:scale-105 ks-ken-burns"
            />
          </div>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[2px] bg-white/20">
            <div
              key={`bprog-${slide.nonce}`}
              className="h-full ks-slide-progress-bar"
              style={
                {
                  backgroundColor: 'var(--ks-accent)',
                  '--ks-slide-duration': `${autoIntervalMs}ms`,
                } as React.CSSProperties
              }
            />
          </div>
        </button>

        {/* Upcoming peek cards moving toward the right */}
        <div className="hidden sm:flex items-center gap-2">
          {upcoming.map(({ item, idx }, i) => (
            <button
              key={`${item.id}-${i}`}
              type="button"
              onClick={() => stepTo(idx, 'right')}
              title={item.title}
              className="relative w-[54px] md:w-[60px] aspect-[3/4] rounded-md overflow-hidden border border-white/10 opacity-70 hover:opacity-100 hover:-translate-y-0.5 transition-all duration-200 cursor-pointer shrink-0 bg-[#12161e]"
              style={{ opacity: i === 0 ? 0.8 : i === 1 ? 0.55 : 0.35 }}
            >
              <CoverImage
                src={item.coverUrl}
                fallbackSrc={item.fallbackCoverUrl}
                alt={item.title}
                mediaType={item.mediaType}
                loading="eager"
                className="w-full h-full"
              />
            </button>
          ))}
        </div>

        {/* Tiny control column */}
        {safeLen > 1 && (
          <div className="flex flex-col gap-1 shrink-0">
            <button
              type="button"
              onClick={stepNext}
              aria-label="Next cover"
              title="Slide next"
              className="p-1.5 rounded-md border border-white/15 bg-white/10 text-white/85 hover:bg-white/20 hover:text-white transition-colors cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            {onShuffle && (
              <button
                type="button"
                onClick={onShuffle}
                aria-label="Shuffle covers"
                title="Shuffle random covers"
                className="p-1.5 rounded-md border border-white/15 bg-white/10 text-white/85 hover:bg-white/20 hover:text-white transition-colors cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  // Hero variant (right-side sliding deck in the Search option)
  const dotCount = Math.min(safeLen, 6);
  const activeDot = slide.currentIdx % dotCount;

  return (
    <div
      className={`relative rounded-xl border ks-border bg-[#0d1017] overflow-hidden select-none ${
        paused ? 'ks-slider-paused' : ''
      } ${className}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Ambient blurred glow of the active cover */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          key={`glow-${slide.nonce}-${active.id}`}
          className={`absolute inset-0 scale-125 opacity-35 blur-2xl ${enterClass}`}
        >
          <CoverImage
            src={active.coverUrl}
            fallbackSrc={active.fallbackCoverUrl}
            alt=""
            mediaType={active.mediaType}
            loading="eager"
            className="w-full h-full"
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-r from-[#0d1017]/95 via-[#0d1017]/75 to-[#0d1017]/50" />
      </div>

      {/* Foreground layout */}
      <div className="relative z-10 flex items-center justify-between gap-4 p-3.5 sm:p-4 min-h-[210px]">
        {/* Caption & controls */}
        <div className="min-w-0 flex-1 flex flex-col justify-between self-stretch py-0.5">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10.5px] font-medium bg-white/10 text-white/90 backdrop-blur-xs border border-white/10">
              <Sparkles className="w-3 h-3" style={{ color: 'var(--ks-accent)' }} />
              <span>{label || getMediaTypeLabel(active.mediaType)}</span>
              {active.sourceProvider && (
                <>
                  <span className="opacity-45">·</span>
                  <span className="opacity-80">{active.sourceProvider}</span>
                </>
              )}
            </div>

            <div key={`cap-${slide.nonce}-${active.id}`} className="mt-2.5 ks-caption-slide-right">
              <h3 className="font-display text-base sm:text-lg font-bold text-white leading-tight line-clamp-2">
                {active.title}
              </h3>
              <p className="mt-1 text-[11.5px] text-slate-300/85 truncate">
                {getMediaTypeLabel(active.mediaType)}
                {active.releaseYear ? ` · ${active.releaseYear}` : ''}
                {typeof active.rating === 'number' ? ` · ${active.rating.toFixed(1)}/10` : ''}
                {active.creator ? ` · ${active.creator}` : ''}
              </p>
              {active.tags && active.tags.length > 0 && (
                <div className="mt-2 hidden sm:flex flex-wrap gap-1">
                  {active.tags.slice(0, 3).map((tag) => (
                    <span
                      key={tag}
                      className="px-1.5 py-0.5 rounded text-[10px] bg-white/10 text-slate-200/90"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {onSelect && (
              <button
                type="button"
                onClick={() => onSelect(active)}
                className="px-2.5 py-1 text-[11px] font-medium rounded-md ks-accent-bg transition-colors cursor-pointer whitespace-nowrap"
              >
                {active.isLocal ? 'Filter Category' : 'Search Title'}
              </button>
            )}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={stepPrev}
                aria-label="Previous featured cover"
                className="p-1 rounded-md bg-white/10 hover:bg-white/20 text-white/85 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={stepNext}
                aria-label="Next featured cover"
                className="p-1 rounded-md bg-white/10 hover:bg-white/20 text-white/85 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              {onShuffle && (
                <button
                  type="button"
                  onClick={onShuffle}
                  aria-label="Shuffle showcase"
                  title="Randomize all covers"
                  className="p-1 rounded-md bg-white/10 hover:bg-white/20 text-white/85 transition-colors cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Slide indicator dots */}
          {dotCount > 1 && (
            <div className="mt-2.5 flex items-center gap-1.5">
              {Array.from({ length: dotCount }).map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => stepTo(i, 'right')}
                  aria-label={`Show slide ${i + 1}`}
                  className={`h-1 rounded-full transition-all duration-300 cursor-pointer ${
                    i === activeDot ? 'w-5 bg-white' : 'w-1.5 bg-white/30 hover:bg-white/55'
                  }`}
                />
              ))}
            </div>
          )}
        </div>

        {/* Right-side sliding cover deck */}
        <div className="relative flex items-center shrink-0 pr-1">
          {/* Ghost stacked upcoming card behind/left for motion depth */}
          {upcoming[1] && (
            <button
              type="button"
              onClick={() => stepTo(upcoming[1].idx, 'right')}
              tabIndex={-1}
              aria-hidden="true"
              className="hidden xl:block relative -mr-6 w-[84px] aspect-[3/4] rounded-lg overflow-hidden border border-white/10 shadow-md opacity-45 hover:opacity-75 transition-opacity cursor-pointer bg-[#12161e] scale-90"
            >
              <CoverImage
                src={upcoming[1].item.coverUrl}
                fallbackSrc={upcoming[1].item.fallbackCoverUrl}
                alt={upcoming[1].item.title}
                mediaType={upcoming[1].item.mediaType}
                loading="eager"
                className="w-full h-full"
              />
            </button>
          )}
          {upcoming[0] && (
            <button
              type="button"
              onClick={() => stepTo(upcoming[0].idx, 'right')}
              title={`Up next: ${upcoming[0].item.title}`}
              className="hidden sm:block relative -mr-5 z-10 w-[96px] aspect-[3/4] rounded-lg overflow-hidden border border-white/15 shadow-lg opacity-75 hover:opacity-100 hover:-translate-x-1 transition-all duration-200 cursor-pointer bg-[#12161e] scale-95"
            >
              <CoverImage
                src={upcoming[0].item.coverUrl}
                fallbackSrc={upcoming[0].item.fallbackCoverUrl}
                alt={upcoming[0].item.title}
                mediaType={upcoming[0].item.mediaType}
                loading="eager"
                className="w-full h-full"
              />
            </button>
          )}

          {/* Primary featured right-sliding cover */}
          <button
            type="button"
            onClick={() => onSelect?.(active)}
            className="group relative z-20 w-[124px] sm:w-[138px] aspect-[3/4] rounded-lg overflow-hidden border border-white/25 shadow-2xl bg-[#12161e] cursor-pointer focus-visible:outline-none focus-visible:ring-2"
          >
            {previous && (
              <div key={`hprev-${slide.nonce}`} className={`absolute inset-0 z-0 ${exitClass}`}>
                <CoverImage
                  src={previous.coverUrl}
                  fallbackSrc={previous.fallbackCoverUrl}
                  alt={previous.title}
                  mediaType={previous.mediaType}
                  loading="eager"
                  className="w-full h-full"
                />
              </div>
            )}
            <div
              key={`hcurr-${slide.nonce}-${active.id}`}
              className={`absolute inset-0 z-10 ${enterClass}`}
            >
              <CoverImage
                src={active.coverUrl}
                fallbackSrc={active.fallbackCoverUrl}
                alt={active.title}
                mediaType={active.mediaType}
                loading="eager"
                className="w-full h-full transition-transform duration-300 group-hover:scale-105 ks-ken-burns"
              />
            </div>
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-14 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
            <span className="pointer-events-none absolute left-2 bottom-2 z-20 px-1.5 py-0.5 rounded text-[9.5px] font-semibold tracking-wide uppercase bg-black/55 text-white/95 backdrop-blur-xs">
              {getMediaTypeLabel(active.mediaType)}
            </span>
          </button>
        </div>
      </div>

      {/* Bottom animated progress rail */}
      {safeLen > 1 && (
        <div className="absolute inset-x-0 bottom-0 z-20 h-[2.5px] bg-white/10">
          <div
            key={`hprog-${slide.nonce}`}
            className="h-full ks-slide-progress-bar"
            style={
              {
                backgroundColor: 'var(--ks-accent)',
                '--ks-slide-duration': `${autoIntervalMs}ms`,
              } as React.CSSProperties
            }
          />
        </div>
      )}
    </div>
  );
};

export interface CategoryShowcaseCardProps {
  mediaType: MediaType;
  label: string;
  items: ShowcaseItem[];
  count?: number;
  active?: boolean;
  onClick: (activeItem?: ShowcaseItem) => void;
  delaySeed?: number;
}

export const CategoryShowcaseCard: React.FC<CategoryShowcaseCardProps> = ({
  mediaType,
  label,
  items,
  count,
  active = false,
  onClick,
  delaySeed = 0,
}) => {
  // Stagger slide intervals per category so cards rotate organically at different times
  const intervalMs = 4000 + ((delaySeed * 733) % 2400);
  const activeItemRef = useRef<ShowcaseItem | undefined>(items[0]);

  useEffect(() => {
    activeItemRef.current = items[0];
  }, [items]);

  const handleActiveChange = useCallback((entry: ShowcaseItem) => {
    activeItemRef.current = entry;
  }, []);

  return (
    <button
      type="button"
      onClick={() => onClick(activeItemRef.current ?? items[0])}
      className={`group relative aspect-[3/4] w-full rounded-xl overflow-hidden border text-left transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${
        active
          ? 'ring-2 ring-[var(--ks-accent)] border-[var(--ks-accent)] shadow-lg'
          : 'ks-border hover:border-[var(--ks-accent)]/75 hover:-translate-y-0.5 shadow-sm'
      }`}
    >
      <SlidingShowcase
        items={items}
        variant="card"
        autoIntervalMs={intervalMs}
        onActiveChange={handleActiveChange}
        className="w-full h-full z-0"
      />
      <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-black/92 via-black/40 to-black/5" />
      {typeof count === 'number' && count > 0 && (
        <span className="pointer-events-none absolute top-2 right-2 z-20 px-1.5 py-0.5 rounded-md text-[10px] font-mono-num font-semibold bg-black/65 text-white backdrop-blur-xs border border-white/15">
          {count}
        </span>
      )}
      <div className="pointer-events-none absolute inset-x-2.5 bottom-2.5 z-20">
        <p className="font-display text-sm font-bold text-white leading-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
          {label}
        </p>
        <p className="text-[10.5px] text-white/80 mt-0.5 truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)]">
          {items[0] ? `Explore ${getMediaTypeLabel(mediaType)}` : 'Browse'}
        </p>
      </div>
    </button>
  );
};
