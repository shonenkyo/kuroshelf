import React from 'react';
import { Minus, Plus, Star } from 'lucide-react';
import {
  getMediaTypeLabel,
  getProgressPercent,
  getStatusColorClass,
  getStatusLabel,
  getUnitShort,
  type MediaItem,
} from '../types/media';
import { CoverImage } from './CoverImage';

interface TitleCardProps {
  item: MediaItem;
  onSelect: (item: MediaItem) => void;
  onStepProgress: (item: MediaItem, delta: number) => void;
  onToggleFavorite: (item: MediaItem) => void;
}

export const TitleCard: React.FC<TitleCardProps> = ({
  item,
  onSelect,
  onStepProgress,
  onToggleFavorite,
}) => {
  const pct = getProgressPercent(item);
  const unit = getUnitShort(item.progressUnit);

  return (
    <article className="group flex flex-col rounded-lg border ks-border ks-surface overflow-hidden transition-colors hover:border-[var(--ks-accent)]/55">
      {/* Cover area */}
      <button
        type="button"
        onClick={() => onSelect(item)}
        className="relative aspect-[3/4] w-full overflow-hidden bg-[#12161e] text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2"
      >
        <CoverImage
          src={item.coverUrl}
          alt={item.title}
          mediaType={item.mediaType}
          className="h-full w-full transition-transform duration-200 group-hover:scale-[1.03]"
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />
        <div className="absolute inset-x-2.5 bottom-2 flex items-center justify-between gap-2 text-[11px] font-medium text-white/90">
          <span className="truncate">{getMediaTypeLabel(item.mediaType)}</span>
          {item.rating !== null && (
            <span className="font-mono-num shrink-0">{item.rating.toFixed(1)}</span>
          )}
        </div>
      </button>

      {/* Body */}
      <div className="flex flex-1 flex-col p-3 gap-2">
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => onSelect(item)}
            className="text-left min-w-0 flex-1 cursor-pointer focus-visible:outline-none focus-visible:underline"
          >
            <h3 className="font-display text-[13.5px] font-semibold ks-text leading-snug line-clamp-2">
              {item.title}
            </h3>
          </button>
          <button
            type="button"
            onClick={() => onToggleFavorite(item)}
            aria-label={item.isFavorite ? `Remove ${item.title} from favorites` : `Add ${item.title} to favorites`}
            className={`p-1 rounded-md shrink-0 transition-colors cursor-pointer ${
              item.isFavorite ? 'text-amber-500 hover:text-amber-400' : 'ks-muted hover:opacity-100'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${item.isFavorite ? 'fill-current' : ''}`} />
          </button>
        </div>

        {/* Clean unboxed metadata */}
        <div className="flex items-center gap-1.5 text-[11.5px] ks-muted min-w-0">
          <span className={`font-medium shrink-0 ${getStatusColorClass(item.status)}`}>
            {getStatusLabel(item.status, item.mediaType)}
          </span>
          {item.releaseYear && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num shrink-0">{item.releaseYear}</span>
            </>
          )}
        </div>

        {/* Progress row pinned to bottom */}
        <div className="mt-auto pt-2 border-t ks-border">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="font-mono-num text-[11.5px] ks-text truncate">
              {item.progressCurrent}
              {item.progressTotal ? ` / ${item.progressTotal}` : ''} {unit}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onStepProgress(item, -1)}
                disabled={item.progressCurrent <= 0}
                aria-label={`Decrease progress for ${item.title}`}
                className="flex h-6 w-6 items-center justify-center rounded border ks-border ks-muted hover:opacity-100 disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <Minus className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onStepProgress(item, 1)}
                aria-label={`Increase progress for ${item.title}`}
                className="flex h-6 w-6 items-center justify-center rounded border ks-border ks-muted hover:ks-accent-bg hover:border-transparent transition-colors cursor-pointer"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>
          <div className="h-1 w-full rounded-full ks-elevated overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-200 ${
                item.status === 'completed'
                  ? 'bg-emerald-500'
                  : item.status === 'on_hold'
                    ? 'bg-amber-500'
                    : item.status === 'dropped'
                      ? 'bg-rose-500'
                      : ''
              }`}
              style={{
                width: `${pct}%`,
                backgroundColor:
                  item.status === 'consuming' || item.status === 'planned'
                    ? 'var(--ks-accent)'
                    : undefined,
              }}
            />
          </div>
        </div>
      </div>
    </article>
  );
};
