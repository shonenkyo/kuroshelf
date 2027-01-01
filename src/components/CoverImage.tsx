import React, { useState } from 'react';
import { BookMarked, BookOpen, Gamepad2, Library, ScrollText, Tv } from 'lucide-react';
import { getMediaTypeLabel, type MediaType } from '../types/media';

interface CoverImageProps {
  src: string;
  fallbackSrc?: string;
  alt: string;
  mediaType: MediaType;
  className?: string;
  loading?: 'lazy' | 'eager';
}

const FALLBACK_STYLES: Record<MediaType, string> = {
  manhwa: 'from-[#1b2433] via-[#131923] to-[#0e1218] text-blue-300/80',
  manhua: 'from-[#192826] via-[#131d1c] to-[#0e1413] text-emerald-300/80',
  manga: 'from-[#23262e] via-[#171a21] to-[#101216] text-slate-300/80',
  webcomic: 'from-[#261f33] via-[#191522] to-[#100e16] text-violet-300/80',
  webnovel: 'from-[#2b2028] via-[#1d161b] to-[#120e11] text-rose-300/80',
  anime: 'from-[#1d2236] via-[#141826] to-[#0e111a] text-indigo-300/80',
  novel: 'from-[#29231d] via-[#1c1814] to-[#12100d] text-amber-300/80',
  game: 'from-[#1a262c] via-[#131b20] to-[#0d1216] text-cyan-300/80',
};

function renderIcon(type: MediaType) {
  const cls = 'w-7 h-7 stroke-[1.5]';
  switch (type) {
    case 'anime':
      return <Tv className={cls} />;
    case 'game':
      return <Gamepad2 className={cls} />;
    case 'novel':
      return <BookOpen className={cls} />;
    case 'manhua':
      return <ScrollText className={cls} />;
    case 'webcomic':
      return <ScrollText className={cls} />;
    case 'webnovel':
      return <BookMarked className={cls} />;
    default:
      return <Library className={cls} />;
  }
}

export const CoverImage: React.FC<CoverImageProps> = ({
  src,
  fallbackSrc,
  alt,
  mediaType,
  className = '',
  loading = 'lazy',
}) => {
  const [stage, setStage] = useState<'primary' | 'fallback' | 'empty'>('primary');

  React.useEffect(() => {
    setStage('primary');
  }, [src, fallbackSrc]);

  const activeSrc =
    stage === 'primary'
      ? src || fallbackSrc || ''
      : stage === 'fallback'
        ? fallbackSrc && fallbackSrc !== src
          ? fallbackSrc
          : ''
        : '';

  if (!activeSrc) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br ${FALLBACK_STYLES[mediaType]} select-none px-3 text-center ${className}`}
      >
        {renderIcon(mediaType)}
        <span className="mt-2.5 text-[11px] font-medium tracking-wide text-white/75 line-clamp-2 leading-snug">
          {alt}
        </span>
        <span className="mt-1 text-[10px] text-white/40">{getMediaTypeLabel(mediaType)}</span>
      </div>
    );
  }

  return (
    <img
      src={activeSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={loading}
      onError={() => {
        if (stage === 'primary' && fallbackSrc && fallbackSrc !== activeSrc) {
          setStage('fallback');
        } else {
          setStage('empty');
        }
      }}
      className={`object-cover ${className}`}
    />
  );
};
