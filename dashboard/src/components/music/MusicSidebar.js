'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useMusic } from '@/components/providers/MusicContext';
import { MusicArtwork, LikedSongsArtwork } from './MusicArtwork';
import { useAuth } from '@/components/providers/AuthProvider';
import { cn } from '@/lib/utils';
import {
  Library,
  Plus,
  Search,
  ArrowUpDown,
  ChevronRight,
  Maximize2,
  X
} from 'lucide-react';
import { useState, useMemo } from 'react';
import { CreatePlaylistModal } from './CreatePlaylistModal';

const FILTERS = [
  { id: 'all', label: 'Tümü' },
  { id: 'playlists', label: 'Çalma Listeleri' },
  { id: 'albums', label: 'Albümler' },
  { id: 'artists', label: 'Sanatçılar' }
];

export function MusicSidebar({ isOpen, onClose }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const {
    playlists,
    loadingPlaylists,
    likedSongs,
    followedArtists,
    currentTrack,
    isPlaying
  } = useMusic();

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [activeFilter, setActiveFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [sortBy, setSortBy] = useState('recent');

  const authorName = user?.username || 'Rumexus';

  // Filter items
  const sidebarItems = useMemo(() => {
    let items = [];

    // 1. Liked songs (always first unless filtered out)
    if (activeFilter === 'all' || activeFilter === 'playlists') {
      items.push({
        id: 'liked-songs',
        name: 'Beğenilen Şarkılar',
        subtitle: `Çalma listesi • ${likedSongs.length} şarkı`,
        isLikedSongs: true,
        href: '/music/playlist/Be%C4%9Fenilen%20%C5%9Eark%C4%B1lar',
        isArtist: false,
        thumbnail: null
      });
    }

    // 2. Playlists
    if (activeFilter === 'all' || activeFilter === 'playlists' || activeFilter === 'albums') {
      playlists.forEach(pl => {
        if (pl.name === 'Beğenilen Şarkılar') return;
        items.push({
          id: `pl-${pl.name}`,
          name: pl.name,
          subtitle: `Çalma listesi • ${authorName}`,
          isLikedSongs: false,
          href: `/music/playlist/${encodeURIComponent(pl.name)}`,
          isArtist: false,
          thumbnail: pl.customCover || (pl.thumbnails && pl.thumbnails[0]) || null,
          lastUpdated: pl.lastUpdated || 0
        });
      });
    }

    // 3. Artists
    if (activeFilter === 'all' || activeFilter === 'artists') {
      (followedArtists || []).forEach(art => {
        items.push({
          id: `art-${art.name}`,
          name: art.name,
          subtitle: 'Sanatçı',
          isLikedSongs: false,
          href: `/music/search?q=${encodeURIComponent(art.name)}`,
          isArtist: true,
          thumbnail: art.avatar || null
        });
      });
    }

    // Search filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      items = items.filter(i => i.name.toLowerCase().includes(q) || i.subtitle.toLowerCase().includes(q));
    }

    return items;
  }, [playlists, likedSongs, followedArtists, activeFilter, searchQuery, authorName]);

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={cn(
          'relative z-40 flex h-full w-[280px] flex-shrink-0 flex-col overflow-hidden rounded-lg bg-[#121212] select-none shadow-xl xl:w-[320px]',
          'max-lg:fixed max-lg:bottom-[100px] max-lg:left-2 max-lg:top-16 max-lg:z-50 max-lg:h-auto max-lg:w-[300px]',
          isOpen ? 'max-lg:translate-x-0' : 'max-lg:-translate-x-[120%]'
        )}
      >
        <div className="flex h-full min-h-0 flex-col p-3">
          {/* ─── Başlık: Kitaplığın + butonlar ─── */}
          <div className="mb-2 flex items-center justify-between px-2 pt-1 text-white/70">
            <div className="flex items-center gap-3">
              <Library className="h-6 w-6 text-white/70 hover:text-white transition-colors" />
              <h2 className="text-[15px] font-bold text-white tracking-tight">Kitaplığın</h2>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={() => setIsCreateModalOpen(true)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-white/70 hover:text-white hover:bg-white/[0.08] transition-colors"
                title="Çalma listesi oluştur"
              >
                <Plus className="h-5 w-5" />
              </button>

              <button
                className="flex h-8 w-8 items-center justify-center rounded-full text-white/70 hover:text-white hover:bg-white/[0.08] transition-colors"
                title="Genişlet"
              >
                <Maximize2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* ─── Filtre Hapları (Çalma Listeleri / Albümler / Sanatçılar) ─── */}
          <div className="mb-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar px-1 py-1">
            {FILTERS.map(f => (
              <button
                key={f.id}
                onClick={() => setActiveFilter(f.id === activeFilter && f.id !== 'all' ? 'all' : f.id)}
                className={cn(
                  'whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-all duration-200',
                  activeFilter === f.id
                    ? 'bg-white text-black font-bold'
                    : 'bg-[#232323] text-white hover:bg-[#2a2a2a]'
                )}
              >
                {f.label}
              </button>
            ))}
            <span className="text-white/30 pl-0.5"><ChevronRight className="h-4 w-4" /></span>
          </div>

          {/* ─── Arama & "Yakın tarihli" Sıralama Satırı ─── */}
          <div className="mb-2 flex items-center justify-between px-2 text-xs font-semibold text-white/60">
            <div className="flex items-center gap-1.5 flex-1 min-w-0 pr-2">
              <button
                onClick={() => setIsSearchOpen(!isSearchOpen)}
                className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-white/[0.08] text-white/60 hover:text-white"
                title="Kitaplıkta ara"
              >
                <Search className="h-4 w-4" />
              </button>
              {isSearchOpen && (
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Kitaplıkta ara..."
                  className="bg-[#242424] text-white text-xs px-2.5 py-1 rounded-full outline-none w-full border border-white/10"
                />
              )}
            </div>

            <button
              onClick={() => setSortBy(sortBy === 'recent' ? 'alphabetical' : 'recent')}
              className="flex items-center gap-1 hover:text-white transition-colors flex-shrink-0"
              title="Sırala"
            >
              <span>{sortBy === 'recent' ? 'Yakın tarihli' : 'Alfabetik'}</span>
              <ArrowUpDown className="h-3.5 w-3.5 text-white/50" />
            </button>
          </div>

          {/* ─── Spotify Tarzı Liste Öğeleri ─── */}
          <div className="min-h-0 flex-1 overflow-y-auto space-y-0.5 pr-0.5 select-none">
            {sidebarItems.map(item => {
              const isActive = pathname === item.href;
              const isPlayingThis = isPlaying && currentTrack && (
                (item.isLikedSongs && currentTrack.playlistName === 'Beğenilen Şarkılar') ||
                (currentTrack.playlistName === item.name)
              );

              return (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={onClose}
                  className={cn(
                    'group flex items-center gap-3 rounded-md p-2 transition-colors duration-150',
                    isActive ? 'bg-[#282828]' : 'hover:bg-[#1a1a1a]'
                  )}
                >
                  {/* Resim: Sanatçı ise yuvarlak, playlist ise rounded-md */}
                  <div
                    className={cn(
                      'relative h-12 w-12 flex-shrink-0 overflow-hidden bg-[#242424]',
                      item.isArtist ? 'rounded-full' : 'rounded-md'
                    )}
                  >
                    {item.isLikedSongs ? (
                      <LikedSongsArtwork className="h-full w-full" iconSize="h-5 w-5" />
                    ) : (
                      <MusicArtwork
                        src={item.thumbnail}
                        alt={item.name}
                        className="h-full w-full object-cover"
                        fallbackIconSize="h-5 w-5"
                      />
                    )}
                  </div>

                  {/* Metinler */}
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        'truncate text-sm font-semibold',
                        isPlayingThis ? 'text-[#1ed760]' : isActive ? 'text-white' : 'text-white/90 group-hover:text-white'
                      )}
                    >
                      {item.name}
                    </p>
                    <p className="truncate text-xs text-white/50 mt-0.5">
                      {item.subtitle}
                    </p>
                  </div>

                  {/* Çalan animasyonlu minik equalizer */}
                  {isPlayingThis && (
                    <div className="flex items-end gap-0.5 pr-1 flex-shrink-0">
                      <span className="w-1 h-3.5 bg-[#1ed760] animate-pulse rounded-full" />
                      <span className="w-1 h-2 bg-[#1ed760] animate-pulse delay-75 rounded-full" />
                      <span className="w-1 h-4 bg-[#1ed760] animate-pulse delay-150 rounded-full" />
                    </div>
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      </aside>

      <CreatePlaylistModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
      />
    </>
  );
}
