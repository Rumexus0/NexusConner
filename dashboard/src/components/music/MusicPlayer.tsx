'use client';

import { useMusic } from '@/components/providers/MusicContext';
import { MusicArtwork } from './MusicArtwork';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Volume2,
  VolumeX,
  Mic2,
  ListOrdered,
  Maximize2,
  CheckCircle2,
  Heart,
  Laptop2,
  PictureInPicture2,
  Loader2
} from 'lucide-react';
import { useState, useRef, useCallback } from 'react';
import { AddToPlaylistModal } from './AddToPlaylistModal';
import { LyricsView } from './LyricsView';

function formatTime(seconds) {
  if (!seconds || isNaN(seconds)) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

export function MusicPlayer() {
  const {
    currentTrack,
    isPlaying,
    isLoadingAudio,
    currentTime,
    duration,
    volume,
    isMuted,
    repeatMode,
    isShuffle,
    isLyricsOpen,
    isRightPanelOpen,
    queue,
    queueIndex,
    togglePlay,
    nextTrack,
    prevTrack,
    seek,
    setVolume,
    toggleMute,
    toggleRepeat,
    toggleShuffle,
    toggleLyrics,
    toggleRightPanel,
    isSongLiked,
    toggleLikeSong
  } = useMusic();

  const [modalSong, setModalSong] = useState<any>(null);

  // ─── Seek Bar Scrubbing Koruması ───
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [scrubTime, setScrubTime] = useState(0);
  const scrubTimeRef = useRef(0);

  const handleScrubStart = useCallback(() => {
    setIsScrubbing(true);
  }, []);

  const handleScrubChange = useCallback((e) => {
    const val = parseFloat(e.target.value);
    scrubTimeRef.current = val;
    setScrubTime(val);
  }, []);

  const handleScrubEnd = useCallback(() => {
    setIsScrubbing(false);
    seek(scrubTimeRef.current);
  }, [seek]);

  const displayTime = isScrubbing ? scrubTime : currentTime;
  const progressPercent = duration > 0 ? Math.min(100, (displayTime / duration) * 100) : 0;
  const isLiked = currentTrack ? isSongLiked(currentTrack) : false;

  return (
    <>
      <footer className="fixed inset-x-0 bottom-0 z-50 h-[88px] bg-black border-t border-white/[0.08] px-4 select-none">
        <div className="flex h-full items-center justify-between gap-4 max-w-[1920px] mx-auto">

          {/* ─── SOL: Albüm Kapağı, Şarkı Adı, Sanatçı & Yeşil Checkmark ─── */}
          <div className="flex w-[30%] min-w-0 max-w-[360px] items-center gap-3">
            {currentTrack ? (
              <>
                <div className="relative h-14 w-14 flex-shrink-0 overflow-hidden rounded-md bg-[#242424] shadow-md">
                  <MusicArtwork
                    src={currentTrack.thumbnail}
                    alt={currentTrack.title}
                    className="h-full w-full object-cover"
                    fallbackIconSize="h-5 w-5"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <h4
                    className="truncate text-sm font-semibold text-white hover:underline cursor-pointer"
                    title={currentTrack.title}
                  >
                    {currentTrack.title}
                  </h4>
                  <p
                    className="truncate text-xs text-white/60 hover:underline cursor-pointer mt-0.5"
                    title={currentTrack.author || 'Bilinmiyor'}
                  >
                    {currentTrack.author || 'Bilinmiyor'}
                  </p>
                </div>

                {/* Spotify Tarzı Yeşil Checkmark Icon */}
                <button
                  onClick={() => toggleLikeSong(currentTrack)}
                  className="flex-shrink-0 p-1.5 transition-transform hover:scale-110 active:scale-95 text-white/50 hover:text-white"
                  title={isLiked ? 'Beğenilenlerden Çıkar' : 'Kitaplığına Ekle'}
                >
                  {isLiked ? (
                    <CheckCircle2 className="h-5 w-5 text-[#1ed760] fill-[#1ed760]/20" />
                  ) : (
                    <Heart className="h-4 w-4 text-white/40 hover:text-white" />
                  )}
                </button>
              </>
            ) : (
              <div className="flex items-center gap-3 text-white/40">
                <div className="h-14 w-14 rounded-md bg-[#181818] flex items-center justify-center">
                  <span className="text-xs">🎵</span>
                </div>
                <div className="text-xs">
                  <p className="font-semibold text-white/60">NexusMusic Çalar</p>
                  <p className="text-[11px] text-white/30">Bir şarkı seçin</p>
                </div>
              </div>
            )}
          </div>

          {/* ─── ORTA: Spotify Tarzı Kontroller & Timeline ─── */}
          <div className="flex max-w-[720px] flex-1 flex-col items-center justify-center">
            {/* Butonlar: Shuffle, Prev, BEYAZ YUVARLAK PLAY, Next, Repeat */}
            <div className="mb-1.5 flex items-center gap-5">
              <button
                onClick={toggleShuffle}
                className={`transition-colors ${
                  isShuffle ? 'text-[#1ed760]' : 'text-white/60 hover:text-white'
                }`}
                title="Karışık Çal"
              >
                <Shuffle className="h-4 w-4" />
              </button>

              <button
                onClick={prevTrack}
                disabled={!currentTrack}
                className="text-white/70 hover:text-white transition-colors disabled:opacity-30"
                title="Önceki"
              >
                <SkipBack className="h-5 w-5 fill-current" />
              </button>

              {/* İkonik Beyaz Spotify Play Butonu */}
              <button
                onClick={togglePlay}
                disabled={!currentTrack}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-black shadow-lg transition-transform hover:scale-105 active:scale-95 disabled:opacity-40"
                title={isPlaying ? 'Duraklat' : 'Oynat'}
              >
                {isLoadingAudio ? (
                  <Loader2 className="h-4 w-4 animate-spin text-black" />
                ) : isPlaying ? (
                  <Pause className="h-4 w-4 fill-black text-black" />
                ) : (
                  <Play className="ml-0.5 h-4 w-4 fill-black text-black" />
                )}
              </button>

              <button
                onClick={nextTrack}
                disabled={!currentTrack}
                className="text-white/70 hover:text-white transition-colors disabled:opacity-30"
                title="Sonraki"
              >
                <SkipForward className="h-5 w-5 fill-current" />
              </button>

              <button
                onClick={toggleRepeat}
                className={`relative transition-colors ${
                  repeatMode !== 'off' ? 'text-[#1ed760]' : 'text-white/60 hover:text-white'
                }`}
                title="Tekrarla"
              >
                <Repeat className="h-4 w-4" />
                {repeatMode === 'track' && (
                  <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-[#1ed760] text-[8px] font-bold text-black flex items-center justify-center">
                    1
                  </span>
                )}
              </button>
            </div>

            {/* İlerleme Çubuğu */}
            <div className="flex w-full items-center gap-2 text-[11px] font-mono text-white/50">
              <span className="w-9 select-none text-right">{formatTime(displayTime)}</span>

              <div className="group relative flex-1 cursor-pointer py-1">
                <div className="h-1 w-full overflow-hidden rounded-full bg-[#4d4d4d] group-hover:h-1.5 transition-all">
                  <div
                    className="relative h-full rounded-full bg-white group-hover:bg-[#1ed760] transition-colors"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <input
                  type="range"
                  min="0"
                  max={duration || 100}
                  value={displayTime || 0}
                  onMouseDown={handleScrubStart}
                  onTouchStart={handleScrubStart}
                  onChange={handleScrubChange}
                  onMouseUp={handleScrubEnd}
                  onTouchEnd={handleScrubEnd}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
              </div>

              <span className="w-9 select-none text-white/40">{formatTime(duration || 0)}</span>
            </div>
          </div>

          {/* ─── SAĞ: Mic/Lyrics, Sıra, Cihazlar, Ses Çubuğu, Tam Ekran ─── */}
          <div className="flex w-[30%] min-w-0 items-center justify-end gap-3 text-white/60">
            {/* Şarkı Sözleri (Mic) Butonu */}
            <button
              onClick={toggleLyrics}
              disabled={!currentTrack}
              className={`p-1.5 transition-colors hover:text-white ${
                isLyricsOpen ? 'text-[#1ed760]' : 'text-white/60'
              } disabled:opacity-30`}
              title="Şarkı Sözleri"
            >
              <Mic2 className="h-4 w-4" />
            </button>

            {/* Çalma Sırası Butonu */}
            <button
              onClick={toggleRightPanel}
              className={`p-1.5 transition-colors hover:text-white ${
                isRightPanelOpen ? 'text-[#1ed760]' : 'text-white/60'
              }`}
              title="Şimdi Çalıyor / Sıra"
            >
              <ListOrdered className="h-4 w-4" />
            </button>

            {/* Başka Cihaza Bağlan */}
            <button
              className="hidden sm:block p-1.5 text-white/60 hover:text-white transition-colors"
              title="Bir cihaza bağlan"
            >
              <Laptop2 className="h-4 w-4" />
            </button>

            {/* Ses Düzeyi */}
            <div className="flex items-center gap-2">
              <button
                onClick={toggleMute}
                className="p-1 hover:text-white transition-colors"
                title={isMuted ? 'Sesi Aç' : 'Sesi Kapat'}
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="h-4 w-4 text-rose-400" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>

              <div className="group relative w-20 sm:w-24">
                <div className="h-1 w-full overflow-hidden rounded-full bg-[#4d4d4d] group-hover:h-1.5 transition-all">
                  <div
                    className="h-full bg-white group-hover:bg-[#1ed760] transition-colors"
                    style={{ width: `${(isMuted ? 0 : volume) * 100}%` }}
                  />
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.02"
                  value={isMuted ? 0 : volume}
                  onChange={(e) => setVolume(parseFloat(e.target.value))}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
              </div>
            </div>

            {/* Tam Ekran / Miniplayer Butonları */}
            <button
              onClick={toggleLyrics}
              className="hidden lg:block p-1.5 text-white/60 hover:text-white transition-colors"
              title="Tam Ekran"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
          </div>

        </div>
      </footer>

      {modalSong && (
        <AddToPlaylistModal
          song={modalSong}
          isOpen={!!modalSong}
          onClose={() => setModalSong(null)}
        />
      )}

      <LyricsView
        isOpen={isLyricsOpen}
        onClose={toggleLyrics}
      />
    </>
  );
}
