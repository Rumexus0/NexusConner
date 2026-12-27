'use client';

import { useState, useEffect } from 'react';
import { Music, Heart } from 'lucide-react';

export function LikedSongsArtwork({ className = '', iconSize = 'h-5 w-5' }) {
  return (
    <div className={`h-full w-full flex items-center justify-center bg-gradient-to-br from-[#450af5] via-[#8e8ee5] to-[#c4b5fd] text-white shadow-inner ${className}`}>
      <Heart className={`${iconSize} fill-white text-white drop-shadow-md`} />
    </div>
  );
}

function resolveCleanImageUrl(src) {
  if (!src || typeof src !== 'string') return null;

  // Extract YouTube ID if it's a YouTube watch link or ytimg link
  const ytMatch = src.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/)|i\.ytimg\.com\/vi\/)([\w-]{11})/i);
  if (ytMatch && ytMatch[1]) {
    // Return maxresdefault for crystal-clear HD resolution (1280x720)
    return `https://i.ytimg.com/vi/${ytMatch[1]}/maxresdefault.jpg`;
  }

  return src;
}

export function MusicArtwork({ 
  src, 
  alt = '', 
  className = '', 
  fallbackIconSize = 'h-5 w-5',
  isLikedSongs = false
}) {
  const [hasError, setHasError] = useState(false);
  const [triedProxy, setTriedProxy] = useState(false);
  const [imgUrl, setImgUrl] = useState(() => resolveCleanImageUrl(src));

  useEffect(() => {
    setHasError(false);
    setTriedProxy(false);
    setImgUrl(resolveCleanImageUrl(src));
  }, [src]);

  if (isLikedSongs || alt === 'Beğenilen Şarkılar') {
    return <LikedSongsArtwork className={className} iconSize={fallbackIconSize} />;
  }

  if (!imgUrl || (hasError && triedProxy)) {
    return (
      <div className={`h-full w-full flex items-center justify-center bg-gradient-to-br from-emerald-950/40 via-[#0a111a] to-[#060810] text-emerald-400 ${className}`}>
        <Music className={fallbackIconSize} />
      </div>
    );
  }

  const imageSrc = triedProxy ? `/api/music/cover?url=${encodeURIComponent(imgUrl)}` : imgUrl;

  return (
    <img
      src={imageSrc}
      alt={alt}
      loading="lazy"
      onError={() => {
        // If maxres failed, try hqdefault
        if (imgUrl.includes('maxresdefault.jpg')) {
          setImgUrl(imgUrl.replace('maxresdefault.jpg', 'hqdefault.jpg'));
        } else if (!triedProxy) {
          setTriedProxy(true);
        } else {
          setHasError(true);
        }
      }}
      className={`h-full w-full object-cover ${className}`}
    />
  );
}

export function MosaicArtwork({ thumbnails = [], className = '', isLikedSongs = false }) {
  if (isLikedSongs) {
    return <LikedSongsArtwork className={className} iconSize="h-10 w-10" />;
  }

  const validThumbnails = (thumbnails || []).filter(Boolean);

  if (validThumbnails.length >= 4) {
    return (
      <div className={`grid grid-cols-2 grid-rows-2 h-full w-full bg-[#080a14] ${className}`}>
        {validThumbnails.slice(0, 4).map((thumb, idx) => (
          <MusicArtwork key={idx} src={thumb} className="h-full w-full" fallbackIconSize="h-4 w-4" />
        ))}
      </div>
    );
  }

  if (validThumbnails.length > 0) {
    return <MusicArtwork src={validThumbnails[0]} className={className} fallbackIconSize="h-8 w-8" />;
  }

  return (
    <div className={`h-full w-full flex items-center justify-center bg-gradient-to-br from-emerald-950/50 via-[#0a111a] to-[#060810] text-emerald-400 ${className}`}>
      <Music className="h-10 w-10 opacity-70" />
    </div>
  );
}
