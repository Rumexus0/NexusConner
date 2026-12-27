'use client';

import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useMusic } from '@/components/providers/MusicContext';
import { MusicArtwork } from './MusicArtwork';
import { 
  X, Maximize2, Minimize2, Play, Pause, SkipBack, SkipForward, 
  ArrowLeftRight, Shuffle, Repeat, Volume2, VolumeX, Heart, 
  LayoutGrid, BookOpen, Settings, Disc3, Loader2, Minus, Square, Sparkles
} from 'lucide-react';

function formatTime(seconds) {
  if (!seconds || isNaN(seconds)) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

// Calculate color saturation to find the most vibrant tone
function getSaturation(r, g, b) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  return max === 0 ? 0 : d / max;
}

export function LyricsView({ isOpen, onClose }) {
  const { 
    currentTrack, currentTime, duration, isPlaying, seek, 
    togglePlay, nextTrack, prevTrack, volume, setVolume, 
    isMuted, toggleMute, isShuffle, toggleShuffle,
    repeatMode, toggleRepeat, isSongLiked, toggleLikeSong,
    getAudioTime
  } = useMusic();

  const [lyricsData, setLyricsData] = useState<any>({ found: false, synced: false, lines: [], loading: false });
  const [userIsScrolling, setUserIsScrolling] = useState(false);
  const [isSwapped, setIsSwapped] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [bgColors, setBgColors] = useState({ 
    primary: '#1c1012', 
    secondary: '#0c0708', 
    accent: '#d92323',
    glow: 'rgba(217, 35, 35, 0.65)'
  });

  const scrollTimeoutRef = useRef(null);
  const lyricsContainerRef = useRef(null);
  const activeLineRef = useRef(null);
  const fullscreenRef = useRef(null);
  const canvasRef = useRef(null);
  const volumeTrackRef = useRef(null);
  const [isDraggingVolume, setIsDraggingVolume] = useState(false);
  const [likeToast, setLikeToast] = useState<any>(null);
  const [isHeartPopping, setIsHeartPopping] = useState(false);
  const [heartParticles, setHeartParticles] = useState<any[]>([]);
  const likeToastTimeoutRef = useRef(null);

  const isLiked = currentTrack ? isSongLiked(currentTrack) : false;

  // ─── Extract vibrant and dominant colors from album art ───
  useEffect(() => {
    if (!currentTrack?.thumbnail) {
      setBgColors({ primary: '#1c1012', secondary: '#0c0708', accent: '#d92323', glow: 'rgba(217, 35, 35, 0.65)' });
      return;
    }

    const img = new Image();
    // Same-origin proxy kullanarak cross-origin tainted canvas hatasını (SecurityError) önle
    img.crossOrigin = 'anonymous';

    const cleanSrc = currentTrack.thumbnail;
    const ytMatch = cleanSrc.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/)|i\.ytimg\.com\/vi\/)([\w-]{11})/i);
    if (ytMatch && ytMatch[1]) {
      img.src = `/api/music/cover?id=${ytMatch[1]}`;
    } else if (cleanSrc.startsWith('http://') || cleanSrc.startsWith('https://')) {
      img.src = `/api/music/cover?url=${encodeURIComponent(cleanSrc)}`;
    } else {
      img.src = cleanSrc;
    }

    img.onload = () => {
      try {
        const canvas = canvasRef.current || document.createElement('canvas');
        canvasRef.current = canvas;
        canvas.width = 64;
        canvas.height = 64;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, 64, 64);

        const data = ctx.getImageData(0, 0, 64, 64).data;
        let mostVibrant = { r: 180, g: 30, b: 30, sat: 0 };
        let avgR = 0, avgG = 0, avgB = 0, total = 0;

        for (let i = 0; i < data.length; i += 16) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          
          avgR += r;
          avgG += g;
          avgB += b;
          total++;

          const sat = getSaturation(r, g, b);
          const brightness = (r + g + b) / 3;
          if (sat > mostVibrant.sat && brightness > 35 && brightness < 235) {
            mostVibrant = { r, g, b, sat };
          }
        }

        avgR = Math.floor(avgR / total);
        avgG = Math.floor(avgG / total);
        avgB = Math.floor(avgB / total);

        const vR = mostVibrant.r;
        const vG = mostVibrant.g;
        const vB = mostVibrant.b;

        setBgColors({
          primary: `rgb(${Math.floor(avgR * 0.35 + vR * 0.15)}, ${Math.floor(avgG * 0.35 + vG * 0.15)}, ${Math.floor(avgB * 0.35 + vB * 0.15)})`,
          secondary: `rgb(${Math.floor(avgR * 0.15)}, ${Math.floor(avgG * 0.15)}, ${Math.floor(avgB * 0.15)})`,
          accent: `rgb(${vR}, ${vG}, ${vB})`,
          glow: `rgba(${vR}, ${vG}, ${vB}, 0.65)`
        });
      } catch (e) {
        setBgColors({ primary: '#1c1012', secondary: '#0c0708', accent: '#d92323', glow: 'rgba(217, 35, 35, 0.65)' });
      }
    };

    img.onerror = () => {
      setBgColors({ primary: '#1c1012', secondary: '#0c0708', accent: '#d92323', glow: 'rgba(217, 35, 35, 0.65)' });
    };
  }, [currentTrack?.thumbnail]);

  // ─── Fetch lyrics ───
  useEffect(() => {
    if (!currentTrack) {
      setLyricsData({ found: false, synced: false, lines: [], loading: false });
      return;
    }

    let isMounted = true;

    async function fetchLyrics() {
      try {
        setLyricsData(prev => ({ ...prev, loading: true }));
        const dur = duration || currentTrack.durationSec || 0;
        const urlParam = currentTrack.url ? `&url=${encodeURIComponent(currentTrack.url)}` : '';
        const res = await fetch(`/api/music/lyrics?title=${encodeURIComponent(currentTrack.title)}&author=${encodeURIComponent(currentTrack.author || '')}&duration=${dur}${urlParam}`);
        if (!isMounted) return;

        if (res.ok) {
          const data = await res.json();
          setLyricsData({
            found: data.found,
            synced: data.synced,
            lines: data.lines || [],
            loading: false,
            message: data.message
          });
        } else {
          setLyricsData({ found: false, synced: false, lines: [], loading: false });
        }
      } catch (err) {
        if (isMounted) {
          setLyricsData({ found: false, synced: false, lines: [], loading: false });
        }
      }
    }

    fetchLyrics();
    return () => { isMounted = false; };
  }, [currentTrack?.title, currentTrack?.author, currentTrack?.url, duration]);

  // ─── Zero-Latency Active Line & Character Synchronization ───
  const [activeIndex, setActiveIndex] = useState(-1);
  const [charProgress, setCharProgress] = useState(0);

  useEffect(() => {
    if (!lyricsData.synced || !lyricsData.lines || lyricsData.lines.length === 0) {
      setActiveIndex(-1);
      setCharProgress(0);
      return;
    }

    let animId;
    const lines = lyricsData.lines;

    const syncTick = () => {
      const now = getAudioTime ? getAudioTime() : (currentTime || 0);
      let matched = -1;
      for (let i = 0; i < lines.length; i++) {
        if (now >= lines[i].time) {
          matched = i;
        } else {
          break;
        }
      }
      setActiveIndex(matched);

      if (matched >= 0) {
        const activeLine = lines[matched];
        const nextLine = lines[matched + 1];
        if (activeLine) {
          const lineStart = activeLine.time;
          const gapToNext = nextLine ? Math.max(0.6, nextLine.time - lineStart) : 4.0;
          const textLen = activeLine.text ? activeLine.text.length : 10;
          const naturalDuration = Math.max(1.5, textLen * 0.22);
          const singDuration = gapToNext <= 7 ? gapToNext * 0.88 : Math.min(gapToNext * 0.85, naturalDuration);

          const elapsed = now - lineStart;
          let progress = 0;
          if (elapsed <= 0) progress = 0;
          else if (elapsed >= singDuration) progress = 1;
          else progress = elapsed / singDuration;

          setCharProgress(progress);
        }
      } else {
        setCharProgress(0);
      }

      if (isPlaying && isOpen) {
        animId = requestAnimationFrame(syncTick);
      }
    };

    syncTick();
    if (isPlaying && isOpen) {
      animId = requestAnimationFrame(syncTick);
    }

    return () => {
      if (animId) cancelAnimationFrame(animId);
    };
  }, [lyricsData.lines, lyricsData.synced, isPlaying, isOpen, getAudioTime, currentTime]);

  // ─── Auto-scroll to active line smoothly ───
  useEffect(() => {
    if (!userIsScrolling && isOpen && lyricsContainerRef.current) {
      const container = lyricsContainerRef.current;
      const activeEl = activeLineRef.current;
      
      if (activeEl) {
        const targetScroll = activeEl.offsetTop - container.clientHeight / 2 + activeEl.clientHeight / 2;
        container.scrollTo({
          top: Math.max(0, targetScroll),
          behavior: 'smooth'
        });
      } else if (activeIndex === -1) {
        container.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  }, [activeIndex, userIsScrolling, isOpen]);

  const handleManualUserScroll = useCallback(() => {
    setUserIsScrolling(true);
    if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
    scrollTimeoutRef.current = setTimeout(() => {
      setUserIsScrolling(false);
    }, 3500);
  }, []);

  const handleSwap = useCallback(() => {
    setIsSwapped(prev => {
      const next = !prev;
      try { localStorage.setItem('nexus_lyrics_swapped', next ? 'true' : 'false'); } catch (e) {}
      return next;
    });
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('nexus_lyrics_swapped');
      if (saved !== null) {
        setIsSwapped(saved === 'true');
      }
    } catch (e) {}
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      fullscreenRef.current?.requestFullscreen?.().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.().catch(() => {});
      setIsFullscreen(false);
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // ─── Interactive Vertical Volume Controller (Smooth Drag & Click & Wheel) ───
  const handleVolumeDrag = useCallback((e) => {
    const rect = volumeTrackRef.current?.getBoundingClientRect();
    if (!rect) return;
    const clickY = e.clientY;
    const trackTop = rect.top;
    const trackHeight = rect.height;
    const ratio = 1 - (clickY - trackTop) / trackHeight;
    const newVol = Math.max(0, Math.min(1, ratio));
    setVolume(newVol);
  }, [setVolume]);

  const handleVolumeWheel = useCallback((e) => {
    e.stopPropagation();
    const delta = e.deltaY < 0 ? 0.05 : -0.05;
    setVolume(Math.max(0, Math.min(1, volume + delta)));
  }, [volume, setVolume]);

  // ─── Interactive Animated Like Action ───
  const handleLikeClick = useCallback((e) => {
    e?.stopPropagation?.();
    if (!currentTrack) return;

    const willBeLiked = !isLiked;
    toggleLikeSong(currentTrack);

    // Trigger pop & bounce spring animation
    setIsHeartPopping(true);
    setTimeout(() => setIsHeartPopping(false), 850);

    // Generate bursting floating sparkles / mini hearts
    if (willBeLiked) {
      const newParticles = Array.from({ length: 12 }).map((_, i) => {
        const angle = (i / 12) * 2 * Math.PI + (Math.random() * 0.3 - 0.15);
        const distance = 60 + Math.random() * 55;
        const tx = Math.cos(angle) * distance;
        const ty = Math.sin(angle) * distance;
        const size = 12 + Math.random() * 12;
        const isHeartShape = i % 2 === 0;
        return {
          id: `${Date.now()}-${i}`,
          tx: `${tx}px`,
          ty: `${ty}px`,
          size,
          isHeartShape,
          color: i % 3 === 0 ? '#f43f5e' : i % 3 === 1 ? '#fb7185' : '#fda4af',
          delay: Math.random() * 0.08
        };
      });
      setHeartParticles(newParticles);
      setTimeout(() => setHeartParticles([]), 1200);
    } else {
      setHeartParticles([]);
    }

    // Floating pill notification toast
    if (likeToastTimeoutRef.current) clearTimeout(likeToastTimeoutRef.current);
    setLikeToast({
      text: willBeLiked ? 'Beğenilen Şarkılara Eklendi' : 'Beğenilenlerden Kaldırıldı',
      liked: willBeLiked,
      key: Date.now()
    });
    likeToastTimeoutRef.current = setTimeout(() => {
      setLikeToast(null);
    }, 2200);
  }, [currentTrack, isLiked, toggleLikeSong]);

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  if (!isOpen) return null;

  // ─── The Album Cover Player Card ───
  const CoverCard = (
    <div className="spotify-lyrics-card">
      {/* Cover Image Container with Hover Controls */}
      <div className="spotify-cover-frame group">
        <MusicArtwork
          src={currentTrack?.thumbnail}
          alt={currentTrack?.title || ''}
          className="spotify-cover-image"
        />

        {/* Floating Top Pill Action Buttons */}
        <div className="spotify-cover-top-actions">
          <button onClick={handleSwap} className="spotify-action-pill" title="Yer Değiştir (Nowbar Side)">
            <ArrowLeftRight className="h-4 w-4" />
          </button>

          <button onClick={toggleFullscreen} className="spotify-action-pill" title={isFullscreen ? 'Tam Ekrandan Çık' : 'Tam Ekran'}>
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>

          <button onClick={onClose} className="spotify-action-pill" title="Kapat">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Center Giant Thin White Heart Like Button with Spectacular Animation & Floating Particles */}
        <div className="spotify-cover-heart-wrapper">
          <button 
            onClick={handleLikeClick}
            className={`spotify-cover-heart-btn ${isLiked ? 'is-liked' : ''} ${isHeartPopping ? 'is-popping' : ''}`}
            title={isLiked ? 'Beğenilenlerden Çıkar' : 'Beğenilen Şarkılara Ekle'}
          >
            {/* Glowing Shockwave Ripple Ring */}
            {isHeartPopping && isLiked && (
              <span className="heart-shockwave-ring" />
            )}

            {/* Floating Sparkle / Mini Heart Particle Bursts */}
            {heartParticles.map((p) => (
              <span
                key={p.id}
                className="heart-particle"
                style={{
                  '--tx': p.tx,
                  '--ty': p.ty,
                  '--scale': p.size / 14,
                  animationDelay: `${p.delay}s`,
                  color: p.color
                } as React.CSSProperties}
              >
                {p.isHeartShape ? (
                  <Heart className="fill-current w-3.5 h-3.5" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
              </span>
            ))}

            {/* Main Heart Icon with dynamic classes & spring pop */}
            <Heart 
              className={`spotify-cover-heart-icon h-28 w-28 stroke-[1.2] transition-all duration-300 ${
                isLiked 
                  ? 'fill-rose-500 text-rose-500 drop-shadow-[0_0_35px_rgba(244,63,94,0.95)]' 
                  : 'text-white stroke-white fill-transparent drop-shadow-[0_6px_25px_rgba(0,0,0,0.9)] hover:text-rose-200 hover:scale-105'
              } ${isHeartPopping ? 'heart-bounce-anim' : ''}`} 
            />
          </button>

          {/* Floating Pill Toast for feedback */}
          {likeToast && (
            <div key={likeToast.key} className={`spotify-heart-toast ${likeToast.liked ? 'is-liked' : 'is-unliked'}`}>
              <span className="text-sm">{likeToast.liked ? '❤️' : '🤍'}</span>
              <span>{likeToast.text}</span>
            </div>
          )}
        </div>

        {/* Right Vertical Volume Slider Pill (Smooth Drag + Click + Mouse Wheel) */}
        <div 
          className="spotify-cover-volume-pill"
          onWheel={handleVolumeWheel}
        >
          <div 
            ref={volumeTrackRef}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              setIsDraggingVolume(true);
              handleVolumeDrag(e);
            }}
            onPointerMove={(e) => {
              if (isDraggingVolume || e.buttons === 1) {
                e.stopPropagation();
                handleVolumeDrag(e);
              }
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              setIsDraggingVolume(false);
            }}
            className="spotify-cover-volume-track"
            title={`Ses: %${Math.round((isMuted ? 0 : volume) * 100)}`}
          >
            <div 
              className="spotify-cover-volume-fill"
              style={{ height: `${(isMuted ? 0 : volume) * 100}%` }}
            />
          </div>
          <button 
            onClick={(e) => {
              e.stopPropagation();
              toggleMute();
            }} 
            className="spotify-cover-volume-icon" 
            title={isMuted ? 'Sesi Aç' : 'Sesi Kapat'}
          >
            {isMuted || volume === 0 ? <VolumeX className="h-3.5 w-3.5 text-rose-400" /> : <Volume2 className="h-3.5 w-3.5 text-white/80" />}
          </button>
        </div>

        {/* Bottom Floating Playback Controls Bar */}
        <div className="spotify-cover-bottom-controls">
          <button onClick={toggleShuffle} className={`spotify-ctrl-icon-btn ${isShuffle ? 'text-amber-400' : 'text-white/80'}`} title="Karışık">
            <Shuffle className="h-4 w-4" />
          </button>

          <button onClick={prevTrack} className="spotify-ctrl-icon-btn text-white/90" title="Önceki">
            <SkipBack className="h-5 w-5 fill-current" />
          </button>

          <button onClick={togglePlay} className="spotify-ctrl-play-btn" title={isPlaying ? 'Duraklat' : 'Oynat'}>
            {isPlaying ? <Pause className="h-6 w-6 fill-current text-white" /> : <Play className="h-6 w-6 fill-current text-white ml-0.5" />}
          </button>

          <button onClick={nextTrack} className="spotify-ctrl-icon-btn text-white/90" title="Sonraki">
            <SkipForward className="h-5 w-5 fill-current" />
          </button>

          <button onClick={toggleRepeat} className={`spotify-ctrl-icon-btn relative ${repeatMode !== 'off' ? 'text-amber-400' : 'text-white/80'}`} title="Tekrar">
            <Repeat className="h-4 w-4" />
            {repeatMode === 'track' && <span className="absolute -top-1 -right-1 text-[8px] bg-amber-500 text-black px-1 rounded-full font-bold">1</span>}
          </button>
        </div>
      </div>

      {/* Progress Bar with White Pill Fill */}
      <div className="spotify-timeline-container">
        <span className="spotify-timeline-time">{formatTime(currentTime)}</span>
        <div className="spotify-timeline-bar-wrap">
          <div className="spotify-timeline-bar-bg">
            <div 
              className="spotify-timeline-bar-fill"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <input
            type="range"
            min="0"
            max={duration || 100}
            value={currentTime || 0}
            onChange={(e) => seek(parseFloat(e.target.value))}
            className="spotify-timeline-input"
          />
        </div>
        <span className="spotify-timeline-time">{formatTime(duration)}</span>
      </div>

      {/* Song Info */}
      <div className="spotify-track-meta">
        <h2 className="spotify-track-title">{currentTrack?.title || 'Şarkı Seçilmedi'}</h2>
        <p className="spotify-track-artist">{currentTrack?.author || ''}</p>
      </div>
    </div>
  );

  const LyricsColumn = (
    <div ref={lyricsContainerRef} onWheel={handleManualUserScroll} onTouchMove={handleManualUserScroll} className="spotify-lyrics-flow-column">
      {lyricsData.loading ? (
        <div className="spotify-lyrics-state-box"><Loader2 className="h-7 w-7 animate-spin text-white/60" /><span className="text-sm font-semibold text-white/70">Yükleniyor...</span></div>
      ) : !lyricsData.found || lyricsData.lines.length === 0 ? (
        <div className="spotify-lyrics-state-box"><Disc3 className="h-14 w-14 text-white/20 animate-spin-slow" /><h3 className="text-xl font-bold text-white">Söz Bulunamadı</h3></div>
      ) : (
        <div className="spotify-lyrics-lines-list">
          {lyricsData.lines.map((line, idx) => {
            const isActive = idx === activeIndex;
            const isPast = activeIndex >= 0 && idx < activeIndex;
            const isFuture = activeIndex < 0 || idx > activeIndex;
            const rowClass = !lyricsData.synced
              ? `spotify-lyric-row spotify-lyric-row--plain`
              : `spotify-lyric-row ${isActive ? 'spotify-lyric-row--active' : isPast ? 'spotify-lyric-row--past' : 'spotify-lyric-row--future'}`;

            return (
              <div 
                key={idx} 
                ref={isActive ? activeLineRef : null} 
                onClick={() => {
                  if (lyricsData.synced && typeof line.time === 'number') {
                    seek(line.time);
                  }
                }}
                className={rowClass}
              >
                {isActive && lyricsData.synced ? (
                  <p className="spotify-lyric-text">
                    {line.text.split('').map((char, ci) => {
                      const total = line.text.length;
                      const litCount = Math.floor(charProgress * total);
                      const isLit = ci < litCount;
                      const isEdge = ci === litCount;
                      return (
                        <span
                          key={ci}
                          className={`spotify-char ${isLit ? 'spotify-char--lit' : isEdge ? 'spotify-char--edge' : 'spotify-char--dim'}`}
                        >{char}</span>
                      );
                    })}
                  </p>
                ) : (
                  <p className="spotify-lyric-text">{line.text}</p>
                )}
              </div>
            );
          })}
          <div style={{ height: '45vh' }} />
        </div>
      )}
    </div>
  );

  return (
    <div 
      ref={fullscreenRef}
      className="spotify-lyrics-viewport"
      style={{
        '--accent-bg-1': bgColors.primary,
        '--accent-bg-2': bgColors.secondary,
        '--accent-bg-vivid': bgColors.accent,
        '--accent-bg-glow': bgColors.glow,
      } as React.CSSProperties}
    >
      {/* ─── Ambient Blurred Background with Dynamic Album Art Glow ─── */}
      <div className="spotify-lyrics-bg">
        {currentTrack?.thumbnail && (
          <div className="spotify-lyrics-bg-art">
            <MusicArtwork src={currentTrack.thumbnail} alt="" className="w-full h-full object-cover" />
          </div>
        )}
        {/* Dynamic Colorful Glow Nebulas */}
        <div className="spotify-lyrics-bg-nebula-left" />
        <div className="spotify-lyrics-bg-nebula-right" />
        <div className="spotify-lyrics-bg-overlay" />
      </div>

      {/* ─── Top Left Window Dots / Indicator ─── */}
      <div className="spotify-lyrics-top-corner">
        <span className="text-white/40 text-xl font-mono select-none tracking-widest leading-none">···</span>
      </div>

      {/* ─── Top Right Window Buttons (Close / Fullscreen / Minimize) ─── */}
      <div className="spotify-lyrics-window-buttons">
        <button onClick={onClose} className="spotify-window-btn" title="Simge Durumuna Küçült">
          <Minus className="h-3 w-3" />
        </button>
        <button onClick={toggleFullscreen} className="spotify-window-btn" title={isFullscreen ? 'Pencere' : 'Tam Ekran'}>
          <Square className="h-2.5 w-2.5" />
        </button>
        <button onClick={onClose} className="spotify-window-btn spotify-window-btn--close" title="Kapat">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* ─── Main Two-Column Split Layout ─── */}
      <div className={`spotify-lyrics-layout ${isSwapped ? 'spotify-lyrics-layout--swapped' : ''}`}>
        <div className="spotify-layout-side spotify-layout-side--cover">
          {CoverCard}
        </div>
        <div className="spotify-layout-side spotify-layout-side--lyrics">
          {LyricsColumn}
        </div>
      </div>
    </div>
  );
}
