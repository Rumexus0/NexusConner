'use client';

import { useMusic } from '@/components/providers/MusicContext';
import { MusicArtwork } from './MusicArtwork';
import {
  CheckCircle2,
  Heart,
  X,
  Play,
  Pause,
  ExternalLink,
  Mic2,
  Video
} from 'lucide-react';
import { useState, useEffect } from 'react';

export function MusicRightPanel() {
  const {
    currentTrack,
    isRightPanelOpen,
    toggleRightPanel,
    isSongLiked,
    toggleLikeSong,
    currentTime,
    toggleLyrics
  } = useMusic();

  const [previewLyric, setPreviewLyric] = useState('');
  const [lyricsLines, setLyricsLines] = useState<any[]>([]);

  const isLiked = currentTrack ? isSongLiked(currentTrack) : false;
  const artistName = currentTrack?.author || 'Bilinmeyen Sanatçı';

  // Fetch lyrics for preview card
  useEffect(() => {
    if (!currentTrack) {
      setPreviewLyric('');
      setLyricsLines([]);
      return;
    }

    let isMounted = true;
    (async () => {
      try {
        const res = await fetch(`/api/music/lyrics?title=${encodeURIComponent(currentTrack.title)}&author=${encodeURIComponent(artistName)}`);
        if (res.ok && isMounted) {
          const data = await res.json();
          if (data.lines && data.lines.length > 0) {
            setLyricsLines(data.lines);
            // Default preview to middle line or first line
            const mid = Math.floor(data.lines.length / 3);
            setPreviewLyric(data.lines[mid]?.text || data.lines[0]?.text || 'Şarkı sözleri hazır.');
          } else {
            setPreviewLyric('Bu şarkı için henüz sözler eklenmedi.');
          }
        }
      } catch (e) {
        if (isMounted) setPreviewLyric('Şarkı sözlerini dinlerken keşfedin.');
      }
    })();

    return () => { isMounted = false; };
  }, [currentTrack, artistName]);

  // Sync lyric preview with current playback time if synced lyrics exist
  useEffect(() => {
    if (!lyricsLines || lyricsLines.length === 0) return;
    const synced = lyricsLines.filter(l => l.time !== null && l.time !== undefined);
    if (synced.length === 0) return;

    for (let i = synced.length - 1; i >= 0; i--) {
      if (currentTime >= synced[i].time) {
        setPreviewLyric(synced[i].text);
        break;
      }
    }
  }, [currentTime, lyricsLines]);

  if (!isRightPanelOpen) return null;

  return (
    <aside className="relative hidden w-[320px] 2xl:w-[360px] flex-shrink-0 flex-col overflow-hidden rounded-lg bg-[#121212] select-none shadow-2xl xl:flex">
      {/* ─── Header: Şarkı Başlığı & Kapat ─── */}
      <div className="flex h-12 flex-shrink-0 items-center justify-between px-4 text-white/80 border-b border-white/[0.04]">
        <h3 className="truncate text-sm font-bold text-white pr-2">
          {currentTrack ? currentTrack.title : 'Şimdi Dinle'}
        </h3>
        <button
          onClick={toggleRightPanel}
          className="flex h-7 w-7 items-center justify-center rounded-full text-white/60 hover:text-white hover:bg-white/[0.08] transition-colors"
          title="Paneli Kapat"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* ─── Gövde (Scrollable) ─── */}
      <div className="min-h-0 flex-1 overflow-y-auto p-4 space-y-4 no-scrollbar">
        {currentTrack ? (
          <>
            {/* 1. Büyük Kare Kapak */}
            <div className="relative aspect-square w-full rounded-lg overflow-hidden bg-[#242424] shadow-2xl">
              <MusicArtwork
                src={currentTrack.thumbnail}
                alt={currentTrack.title}
                className="h-full w-full object-cover"
                fallbackIconSize="h-16 w-16"
              />
            </div>

            {/* 2. Şarkı Başlığı, Sanatçı ve Yeşil Checkmark (Spotify tarzı) */}
            <div className="flex items-center justify-between gap-3 pt-1">
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-xl font-bold text-white hover:underline cursor-pointer" title={currentTrack.title}>
                  {currentTrack.title}
                </h2>
                <p className="truncate text-sm font-semibold text-white/60 hover:underline cursor-pointer mt-0.5">
                  {artistName}
                </p>
              </div>

              {/* Yeşil checkmark veya Like butonu */}
              <button
                onClick={() => toggleLikeSong(currentTrack)}
                className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full transition-transform hover:scale-110 active:scale-90"
                title={isLiked ? 'Kayıtlı şarkılardan çıkar' : 'Kitaplığına kaydet'}
              >
                {isLiked ? (
                  <CheckCircle2 className="h-6 w-6 text-[#1ed760] fill-[#1ed760]/20" />
                ) : (
                  <Heart className="h-5 w-5 text-white/40 hover:text-white" />
                )}
              </button>
            </div>

            {/* 3. Spotify Tarzı "Şarkı sözleri önizlemesi" Kartı */}
            <div
              onClick={toggleLyrics}
              className="rounded-xl bg-[#242424] hover:bg-[#2a2a2a] p-4 cursor-pointer transition-colors shadow-lg group"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-white/60 group-hover:text-white transition-colors">
                  Şarkı sözleri önizlemesi
                </span>
                <Mic2 className="h-3.5 w-3.5 text-white/40 group-hover:text-[#1ed760] transition-colors" />
              </div>
              <p className="text-[15px] font-bold text-white leading-relaxed line-clamp-3">
                {previewLyric || 'Şarkı sözlerini tam ekranda görmek için tıklayın...'}
              </p>
            </div>

            {/* 4. "İlgili müzik videoları" Bölümü */}
            <div className="space-y-2 pt-1">
              <h4 className="text-xs font-bold text-white/60">
                İlgili müzik videoları
              </h4>
              <div
                onClick={() => {
                  if (currentTrack.url) window.open(currentTrack.url, '_blank');
                }}
                className="group relative aspect-[16/9] w-full rounded-lg overflow-hidden bg-[#242424] cursor-pointer shadow-md"
              >
                <MusicArtwork
                  src={currentTrack.thumbnail}
                  alt={currentTrack.title}
                  className="h-full w-full object-cover brightness-[0.7] group-hover:brightness-[0.85] transition-all"
                  fallbackIconSize="h-8 w-8"
                />
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-black/70 text-white group-hover:scale-110 group-hover:bg-[#1ed760] group-hover:text-black transition-all">
                    <Play className="ml-0.5 h-4 w-4 fill-current" />
                  </div>
                </div>
                <div className="absolute bottom-2 left-2 right-2 text-xs font-bold text-white truncate drop-shadow">
                  {currentTrack.title} (Official Video)
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center h-64 text-center text-white/40 space-y-2">
            <p className="text-sm font-semibold">Şu an bir şey çalmıyor</p>
            <p className="text-xs text-white/30">Bir şarkı veya çalma listesi seçin</p>
          </div>
        )}
      </div>
    </aside>
  );
}
