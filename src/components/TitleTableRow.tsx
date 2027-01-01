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

interface TitleTableRowProps {
  item: MediaItem;
  onSelect: (item: MediaItem) => void;
  onStepProgress: (item: MediaItem, delta: number) => void;
  onToggleFavorite: (item: MediaItem) => void;
}

export const TitleTableRow: React.FC<TitleTableRowProps> = ({
  item,
  onSelect,
  onStepProgress,
  onToggleFavorite,
}) => {
  const pct = getProgressPercent(item);
  const unit = getUnitShort(item.progressUnit);

  return (
    <tr className="border-b ks-border hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
      <td className="py-2.5 pl-4 pr-3 min-w-[240px]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onSelect(item)}
            className="h-11 w-8 rounded overflow-hidden shrink-0 border ks-border cursor-pointer"
          >
            <CoverImage
              src={item.coverUrl}
              alt={item.title}
              mediaType={item.mediaType}
              className="h-full w-full"
            />
          </button>
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => onSelect(item)}
              className="text-left block truncate max-w-[320px] font-medium text-[13.5px] ks-text hover:underline transition-colors cursor-pointer"
            >
              {item.title}
            </button>
            <div className="flex items-center gap-1.5 text-[11.5px] ks-muted truncate max-w-[320px]">
              {item.creator && <span>{item.creator}</span>}
              {item.creator && item.tags.length > 0 && <span aria-hidden="true">·</span>}
              {item.tags.length > 0 && <span className="truncate">{item.tags.slice(0, 3).join(', ')}</span>}
            </div>
          </div>
        </div>
      </td>
      <td className="px-3 py-2.5 text-xs ks-muted whitespace-nowrap">
        {getMediaTypeLabel(item.mediaType)}
      </td>
      <td className="px-3 py-2.5 text-xs whitespace-nowrap">
        <span className={`font-medium ${getStatusColorClass(item.status)}`}>
          {getStatusLabel(item.status, item.mediaType)}
        </span>
      </td>
      <td className="px-3 py-2.5 whitespace-nowrap">
        <div className="flex items-center gap-2">
          <div className="w-16 h-1 rounded-full ks-elevated overflow-hidden hidden sm:block">
            <div
              className="h-full rounded-full"
              style={{
                width: `${pct}%`,
                backgroundColor: item.status === 'completed' ? '#10b981' : 'var(--ks-accent)',
              }}
            />
          </div>
          <span className="font-mono-num text-xs ks-text min-w-[78px]">
            {item.progressCurrent}
            {item.progressTotal ? `/${item.progressTotal}` : ''} {unit}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onStepProgress(item, -1)}
              disabled={item.progressCurrent <= 0}
              aria-label={`Decrease progress for ${item.title}`}
              className="flex h-6 w-6 items-center justify-center rounded border ks-border ks-muted hover:opacity-100 disabled:opacity-35 transition-colors cursor-pointer"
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
      </td>
      <td className="px-3 py-2.5 text-right font-mono-num text-xs ks-text whitespace-nowrap">
        {item.rating !== null ? item.rating.toFixed(1) : '—'}
      </td>
      <td className="px-3 py-2.5 text-right font-mono-num text-xs ks-muted whitespace-nowrap">
        {item.releaseYear ?? '—'}
      </td>
      <td className="py-2.5 pl-2 pr-4 text-right whitespace-nowrap">
        <button
          type="button"
          onClick={() => onToggleFavorite(item)}
          aria-label={item.isFavorite ? 'Remove favorite' : 'Favorite'}
          className={`p-1.5 rounded-md transition-colors cursor-pointer ${
            item.isFavorite ? 'text-amber-500 hover:text-amber-400' : 'ks-muted hover:opacity-100'
          }`}
        >
          <Star className={`w-3.5 h-3.5 ${item.isFavorite ? 'fill-current' : ''}`} />
        </button>
      </td>
    </tr>
  );
};
