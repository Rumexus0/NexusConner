'use client';

import { useState, useEffect } from 'react';
import { useMusic } from '@/components/providers/MusicContext';
import { useAuth } from '@/components/providers/AuthProvider';
import { MusicArtwork, LikedSongsArtwork, MosaicArtwork } from '@/components/music/MusicArtwork';
import { CreatePlaylistModal } from '@/components/music/CreatePlaylistModal';
import {
  Play,
  Pause,
  MoreHorizontal,
  ChevronLeft,
  ChevronRight,
  Disc3,
  Sparkles
} from 'lucide-react';
import Link from 'next/link';

const TABS = [
  { id: 'all', label: 'Tümü' },
  { id: 'music', label: 'Müzik' },
  { id: 'podcasts', label: "Podcast'ler" },
  { id: 'audiobooks', label: 'Sesli kitaplar' }
];

export default function MusicHomePage() {
  const { user } = useAuth();
  const {
    playlists,
    playTrack,
    currentTrack,
    isPlaying,
    togglePlay,
    likedSongs,
    prewarmTrack
  } = useMusic();

  const [activeTab, setActiveTab] = useState('all');
  const [trendingTracks, setTrendingTracks] = useState<any[]>([]);
  const [loadingTrending, setLoadingTrending] = useState(true);

  const authorName = user?.username || 'Rumexus';

  // Load trending / popular tracks
  useEffect(() => {
    async function fetchTrending() {
      try {
        setLoadingTrending(true);
        const res = await fetch('/api/music/trending');
        if (res.ok) {
          const data = await res.json();
          setTrendingTracks(data.results || []);
        }
      } catch (err) {
        console.error('Trending fetch error:', err);
      } finally {
        setLoadingTrending(false);
      }
    }
    fetchTrending();
  }, []);

  // Play a playlist from its card
  const handlePlayPlaylist = async (pl: any, e: any = undefined) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (currentTrack?.playlistName === pl.name) {
      togglePlay();
      return;
    }
    try {
      const res = await fetch(`/api/music/playlists/${encodeURIComponent(pl.name)}`);
      if (!res.ok) return;
      const data = await res.json();
      const songs = data.songs || [];
      if (songs.length > 0) {
        const formatted = songs.map(s => ({
          id: s.id,
          title: s.title,
          author: s.author,
          thumbnail: s.thumbnail,
          url: s.url,
          previewUrl: null,
          duration: s.duration,
          playlistName: pl.name
        }));
        playTrack(formatted[0], formatted, 0);
      }
    } catch (err) {
      console.error('Play playlist error:', err);
    }
  };

  // Play a single track directly
  const handlePlaySong = (song, allList = null, index = 0, e = null) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const isCurrent = currentTrack?.title === song.title;
    if (isCurrent) {
      togglePlay();
    } else {
      const list = allList || [song];
      playTrack(song, list, index, 0);
    }
  };

  // Build 8 Quick Access cards (exact Spotify 2x4 grid from screenshot)
  const quickAccessItems = [];

  // Item 1: Liked songs
  quickAccessItems.push({
    id: 'liked-quick',
    title: 'Beğenilen Şarkılar',
    isLikedSongs: true,
    thumbnail: null,
    href: '/music/playlist/Be%C4%9Fenilen%20%C5%9Eark%C4%B1lar',
    onPlay: () => {
      const pl = playlists.find(p => p.name === 'Beğenilen Şarkılar');
      if (pl) handlePlayPlaylist(pl);
    }
  });

  // Items from playlists
  playlists.forEach(pl => {
    if (pl.name !== 'Beğenilen Şarkılar' && quickAccessItems.length < 8) {
      quickAccessItems.push({
        id: `pl-${pl.name}`,
        title: pl.name,
        isLikedSongs: false,
        thumbnail: pl.customCover || (pl.thumbnails && pl.thumbnails[0]) || null,
        href: `/music/playlist/${encodeURIComponent(pl.name)}`,
        onPlay: () => handlePlayPlaylist(pl)
      });
    }
  });

  // Fill remaining slots with trending songs / popular artists
  const fallbackTitles = ['Motive', 'UZI', 'ROMANTİK', 'Mortal Kombat', 'PAPARAZZI', 'Central Cee', 'BLOK3'];
  let fbIdx = 0;
  while (quickAccessItems.length < 8) {
    const trendSong = trendingTracks[quickAccessItems.length] || null;
    const name = trendSong ? trendSong.title : fallbackTitles[fbIdx % fallbackTitles.length];
    const thumb = trendSong ? trendSong.thumbnail : null;

    quickAccessItems.push({
      id: `trend-quick-${quickAccessItems.length}`,
      title: name,
      isLikedSongs: false,
      thumbnail: thumb,
      href: trendSong?.url ? '#' : '/music/search',
      onPlay: () => {
        if (trendSong) handlePlaySong(trendSong, trendingTracks, quickAccessItems.length);
      }
    });
    fbIdx++;
  }

  // Hero Featured Song: First trending song or current track
  const heroFeatured = currentTrack || trendingTracks[0] || {
    title: 'Şimdi Dinle',
    author: 'NexusMusic Özel Seçkisi',
    thumbnail: 'https://image-cdn-fa.spotifycdn.com/image/ab6761610000e5eb0512d2bb2a5fbbf46e29433f'
  };

  return (
    <div className="space-y-6 select-none pb-12">
      {/* ─── 1. SPOTIFY "ŞİMDİ DİNLE" RED HERO BANNER ─── */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#6b0f1a] via-[#3a080e] to-[#1a0507] p-6 shadow-2xl border border-red-500/10">
        <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
          {/* Sol/Orta: Büyük resim & Yuvarlak Play Butonu */}
          <div className="relative flex items-center justify-center w-full md:w-1/2 aspect-[16/9] md:aspect-[21/9] rounded-xl overflow-hidden bg-black/40 border border-white/10 group cursor-pointer shadow-2xl">
            <MusicArtwork
              src={heroFeatured.thumbnail}
              alt={heroFeatured.title}
              className="h-full w-full object-cover brightness-[0.75] transition-transform duration-700 group-hover:scale-105"
            />
            {/* Ortadaki büyük beyaz play butonu */}
            <button
              onClick={() => handlePlaySong(heroFeatured, trendingTracks, 0)}
              className="absolute flex h-16 w-16 items-center justify-center rounded-full bg-white text-black shadow-2xl transition-all duration-300 hover:scale-110 active:scale-95"
              title="Şimdi Dinle"
            >
              {isPlaying ? (
                <Pause className="h-7 w-7 fill-black" />
              ) : (
                <Play className="ml-1 h-7 w-7 fill-black" />
              )}
            </button>
            <div className="absolute bottom-3 left-3 text-[11px] font-black uppercase tracking-widest text-white/90 drop-shadow">
              ŞİMDİ DİNLE
            </div>
          </div>

          {/* Sağ: "Şimdi Dinle" Başlığı & "Hemen dinle" Kırmızı Butonu */}
          <div className="flex flex-col items-start justify-center md:w-1/2 space-y-4">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight drop-shadow-md">
              Şimdi Dinle
            </h1>
            <p className="text-xs sm:text-sm text-white/70 max-w-md line-clamp-2">
              {heroFeatured.title} - {heroFeatured.author || 'NexusMusic Stüdyo'}
            </p>

            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={() => handlePlaySong(heroFeatured, trendingTracks, 0)}
                className="rounded-full bg-[#e91429] hover:bg-[#ff1a30] text-white font-bold text-sm px-6 py-3 transition-transform hover:scale-105 active:scale-95 shadow-xl"
              >
                Hemen dinle
              </button>

              <button
                className="flex h-10 w-10 items-center justify-center rounded-full text-white/60 hover:text-white hover:bg-white/10 transition-colors"
                title="Daha fazla seçenek"
              >
                <MoreHorizontal className="h-6 w-6" />
              </button>
            </div>
          </div>
        </div>

        {/* Carousel sol oku */}
        <button
          className="absolute left-3 bottom-3 flex h-7 w-7 items-center justify-center rounded-full bg-black/50 text-white/70 hover:text-white transition-colors"
          title="Önceki"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      </div>

      {/* ─── 2. FİLTRE HAPLARI (Tümü / Müzik / Podcast'ler / Sesli kitaplar) ─── */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1">
        {TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-full px-4 py-2 text-xs font-bold transition-all duration-200 ${
              activeTab === tab.id
                ? 'bg-white text-black'
                : 'bg-[#242424] text-white hover:bg-[#2e2e2e]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ─── 3. 2x4 HIZLI ERİŞİM KARTLARI (Quick Access Grid) ─── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-2.5">
        {quickAccessItems.map((item, idx) => {
          const isThisPlaying = isPlaying && currentTrack && currentTrack.title === item.title;

          return (
            <div
              key={item.id}
              onClick={item.onPlay}
              onMouseEnter={() => prewarmTrack?.(item)}
              className="group relative flex h-14 items-center gap-3 overflow-hidden rounded-md bg-[#242424] hover:bg-[#2e2e2e] transition-colors duration-200 cursor-pointer shadow-md select-none pr-3"
            >
              {/* Küçük kare kapak (56x56) */}
              <div className="h-14 w-14 flex-shrink-0 bg-[#282828] overflow-hidden">
                {item.isLikedSongs ? (
                  <LikedSongsArtwork className="h-full w-full" iconSize="h-5 w-5" />
                ) : (
                  <MusicArtwork
                    src={item.thumbnail}
                    alt={item.title}
                    className="h-full w-full object-cover"
                    fallbackIconSize="h-5 w-5"
                  />
                )}
              </div>

              {/* Başlık */}
              <p className={`truncate text-[13px] font-bold flex-1 min-w-0 ${
                isThisPlaying ? 'text-[#1ed760]' : 'text-white'
              }`}>
                {item.title}
              </p>

              {/* Hover Spotify Green Play Butonu */}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  item.onPlay();
                }}
                className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-[#1ed760] text-black shadow-xl transition-all duration-200 ${
                  isThisPlaying
                    ? 'opacity-100 scale-100'
                    : 'opacity-0 scale-90 group-hover:opacity-100 group-hover:scale-100'
                } hover:scale-105 active:scale-95`}
                title="Oynat"
              >
                {isThisPlaying ? (
                  <Pause className="h-4 w-4 fill-black" />
                ) : (
                  <Play className="ml-0.5 h-4 w-4 fill-black" />
                )}
              </button>
            </div>
          );
        })}
      </div>

      {/* ─── 4. "ÇALMA LİSTELERİN" BÖLÜMÜ (Your Playlists) ─── */}
      <div className="pt-2">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl sm:text-2xl font-bold text-white hover:underline cursor-pointer">
            Çalma listelerin
          </h2>
          <Link
            href="/music/search"
            className="text-xs font-bold text-white/50 hover:text-white hover:underline transition-colors"
          >
            Tümünü göster
          </Link>
        </div>

        {/* 5-kolonlu Spotify Playlist Kartları Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {playlists.map((pl, idx) => (
            <Link
              key={pl.name}
              href={`/music/playlist/${encodeURIComponent(pl.name)}`}
              className="group relative flex flex-col rounded-lg bg-[#181818] hover:bg-[#282828] p-3 transition-all duration-200 cursor-pointer shadow-md block"
            >
              {/* Kare Resim Alanı */}
              <div className="relative aspect-square w-full rounded-md overflow-hidden bg-[#242424] mb-3 shadow-md">
                {pl.customCover ? (
                  <img
                    src={pl.customCover}
                    alt={pl.name}
                    className="h-full w-full object-cover"
                  />
                ) : pl.name === 'Beğenilen Şarkılar' || pl.isLikedSongs ? (
                  <LikedSongsArtwork className="h-full w-full" iconSize="h-10 w-10" />
                ) : pl.thumbnails && pl.thumbnails.length >= 4 ? (
                  <MosaicArtwork thumbnails={pl.thumbnails} className="h-full w-full" />
                ) : (
                  <MusicArtwork
                    src={pl.thumbnails && pl.thumbnails[0]}
                    alt={pl.name}
                    className="h-full w-full object-cover"
                    fallbackIconSize="h-10 w-10"
                  />
                )}

                {/* Resim üzerine hover olunca sağ altta beliren Spotify Green Play Butonu */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    handlePlayPlaylist(pl);
                  }}
                  className="absolute right-2 bottom-2 flex h-11 w-11 items-center justify-center rounded-full bg-[#1ed760] text-black shadow-2xl opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200 hover:scale-105 active:scale-95"
                  title="Çal"
                >
                  <Play className="ml-0.5 h-5 w-5 fill-black" />
                </button>
              </div>

              {/* Başlık ve Oluşturan */}
              <h3 className="truncate text-sm font-bold text-white mb-1 group-hover:underline">
                {pl.name}
              </h3>
              <p className="truncate text-xs text-white/50">
                Oluşturan: {authorName}
              </p>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
