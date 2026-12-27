'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useMusic } from '@/components/providers/MusicContext';
import { useToast } from '@/components/providers/ToastProvider';
import { MosaicArtwork, MusicArtwork } from '@/components/music/MusicArtwork';
import { EditCoverModal } from '@/components/music/EditCoverModal';
import { AddToPlaylistModal } from '@/components/music/AddToPlaylistModal';
import {
  Play,
  Pause,
  Shuffle,
  SlidersHorizontal,
  CheckCircle2,
  Download,
  MoreHorizontal,
  Search,
  Clock,
  Check,
  X,
  Trash2,
  Edit3,
  Plus,
  ExternalLink,
  Loader2,
  ListFilter,
  Share2,
  Heart
} from 'lucide-react';
import { Button } from '@/components/ui/Button';

function parseDurationSeconds(dur) {
  if (!dur) return 0;
  const str = String(dur).trim();
  const parts = str.split(':').map(Number);
  if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) return parts[0] * 60 + parts[1];
  if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

export default function PlaylistDetailPage() {
  const routeParams = useParams();
  const rawPlaylistName = routeParams?.playlistName ? String(routeParams.playlistName) : '';
  let requestedPlaylistName = '';
  try {
    requestedPlaylistName = decodeURIComponent(rawPlaylistName);
  } catch (e) {
    requestedPlaylistName = rawPlaylistName;
  }

  const {
    currentTrack,
    isPlaying,
    isLoadingAudio,
    playTrack,
    togglePlay,
    isSongLiked,
    toggleLikeSong,
    prewarmTrack,
    fetchPlaylists
  } = useMusic();

  const toast = useToast();
  const router = useRouter();

  const [playlistData, setPlaylistData] = useState<any>(null);
  const [songs, setSongs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [customCover, setCustomCover] = useState<any>(null);

  // Sorting & In-page Filter
  const [filterQuery, setFilterQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [sortBy, setSortBy] = useState('custom'); // custom, title, artist, album, date, duration
  const [isSortMenuOpen, setIsSortMenuOpen] = useState(false);

  // More options menu
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const [activeRowMenuId, setActiveRowMenuId] = useState<any>(null);
  const [selectedSongForAdd, setSelectedSongForAdd] = useState<any>(null);

  // Rename state
  const [isEditingName, setIsEditingName] = useState(false);
  const [editedName, setEditedName] = useState(requestedPlaylistName);
  const [savingName, setSavingName] = useState(false);

  // Cover edit state
  const [isCoverModalOpen, setIsCoverModalOpen] = useState(false);

  // Bottom quick search/add
  const [quickSearchTerm, setQuickSearchTerm] = useState('');
  const [quickSearchResults, setQuickSearchResults] = useState<any[]>([]);
  const [searchingQuick, setSearchingQuick] = useState(false);
  const [addingSongId, setAddingSongId] = useState<any>(null);
  const [addedSongIds, setAddedSongIds] = useState(new Set());

  // Fetch playlist data
  const loadPlaylist = async (signal: any = undefined) => {
    try {
      setLoading(true);
      const res = await fetch(
        `/api/music/playlists/${encodeURIComponent(requestedPlaylistName)}`,
        signal ? { signal } : undefined
      );

      if (!res.ok) {
        throw new Error('Playlist bulunamadı');
      }

      const data = await res.json();
      setPlaylistData(data);
      setSongs(data.songs || []);
      setEditedName(data.name || requestedPlaylistName);
      if (data.customCover !== undefined) setCustomCover(data.customCover);
    } catch (err) {
      if (err.name === 'AbortError') return;
      toast.show(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    loadPlaylist(controller.signal);
    return () => controller.abort();
  }, [requestedPlaylistName]);

  const playlistName = playlistData?.name || requestedPlaylistName;
  const isLikedPlaylist = playlistName === 'Beğenilen Şarkılar';
  const isCurrentPlaylist = currentTrack?.playlistName === playlistName;

  // Filtered & Sorted Songs
  const processedSongs = useMemo(() => {
    let list = [...songs];

    // Filter
    if (filterQuery.trim()) {
      const q = filterQuery.toLowerCase();
      list = list.filter(s =>
        s.title?.toLowerCase().includes(q) ||
        s.author?.toLowerCase().includes(q) ||
        s.album?.toLowerCase().includes(q)
      );
    }

    // Sort
    if (sortBy === 'title') {
      list.sort((a, b) => (a.title || '').localeCompare(b.title || '', 'tr'));
    } else if (sortBy === 'artist') {
      list.sort((a, b) => (a.author || '').localeCompare(b.author || '', 'tr'));
    } else if (sortBy === 'album') {
      list.sort((a, b) => (a.album || '').localeCompare(b.album || '', 'tr'));
    } else if (sortBy === 'date') {
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    } else if (sortBy === 'duration') {
      list.sort((a, b) => parseDurationSeconds(b.duration) - parseDurationSeconds(a.duration));
    }

    return list;
  }, [songs, filterQuery, sortBy]);

  // Play entire playlist
  const handlePlayAll = (shuffle = false) => {
    if (songs.length === 0) return;

    if (isCurrentPlaylist && !shuffle) {
      togglePlay();
      return;
    }

    let targetSongs = songs.map(s => ({
      id: s.id,
      title: s.title,
      author: s.author,
      thumbnail: s.thumbnail,
      url: s.url,
      previewUrl: null,
      duration: s.duration,
      playlistName: playlistName
    }));

    if (shuffle) {
      targetSongs = [...targetSongs].sort(() => Math.random() - 0.5);
    }

    playTrack(targetSongs[0], targetSongs, 0);
  };

  // Play specific song
  const handlePlaySong = (song, idx) => {
    const isCurrent = currentTrack && (
      currentTrack.id === song.id ||
      (currentTrack.title === song.title && currentTrack.author === song.author)
    );

    if (isCurrent) {
      togglePlay();
    } else {
      const queueList = songs.map(s => ({
        id: s.id,
        title: s.title,
        author: s.author,
        thumbnail: s.thumbnail,
        url: s.url,
        previewUrl: null,
        duration: s.duration,
        playlistName: playlistName
      }));
      const targetIndex = queueList.findIndex(s => s.id === song.id || s.title === song.title);
      playTrack(song, queueList, targetIndex >= 0 ? targetIndex : idx);
    }
  };

  // Delete song
  const handleDeleteSong = async (songId) => {
    try {
      const res = await fetch(`/api/music/playlists/${encodeURIComponent(playlistName)}/songs?songId=${songId}`, {
        method: 'DELETE'
      });

      if (!res.ok) throw new Error('Şarkı silinemedi');

      setSongs(prev => prev.filter(s => s.id !== songId));
      toast.show('Şarkı listeden çıkarıldı', 'success');
      fetchPlaylists();
    } catch (err) {
      toast.show(err.message, 'error');
    }
  };

  // Rename playlist
  const handleSaveName = async () => {
    const cleanNewName = editedName.trim();
    if (!cleanNewName || cleanNewName === playlistName) {
      setIsEditingName(false);
      return;
    }

    try {
      setSavingName(true);
      const res = await fetch(`/api/music/playlists/${encodeURIComponent(playlistName)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newName: cleanNewName })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Playlist adı güncellenemedi');

      toast.show('Playlist adı güncellendi', 'success');
      await fetchPlaylists();
      setIsEditingName(false);
      router.replace(`/music/playlist/${encodeURIComponent(cleanNewName)}`);
    } catch (err) {
      toast.show(err.message, 'error');
    } finally {
      setSavingName(false);
    }
  };

  // Delete entire playlist
  const handleDeletePlaylist = async () => {
    if (!confirm(`"${playlistName}" listesini tamamen silmek istediğinize emin misiniz?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/music/playlists/${encodeURIComponent(playlistName)}`, {
        method: 'DELETE'
      });

      if (!res.ok) throw new Error('Playlist silinemedi');

      toast.show(`"${playlistName}" listesi silindi`, 'success');
      await fetchPlaylists();
      router.push('/music');
    } catch (err) {
      toast.show(err.message, 'error');
    }
  };

  // Copy share link
  const handleShare = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(window.location.href);
      toast.show('Bağlantı panoya kopyalandı', 'success');
      setIsMoreMenuOpen(false);
    }
  };

  // Quick in-playlist search
  const handleQuickSearch = async (e) => {
    e?.preventDefault();
    if (!quickSearchTerm.trim()) return;

    try {
      setSearchingQuick(true);
      const res = await fetch(`/api/music/search?q=${encodeURIComponent(quickSearchTerm.trim())}`);
      if (res.ok) {
        const data = await res.json();
        setQuickSearchResults((data.results || []).slice(0, 5));
      }
    } catch (err) {
      console.error('Quick search error:', err);
    } finally {
      setSearchingQuick(false);
    }
  };

  // Quick add song
  const handleQuickAdd = async (song) => {
    if (addingSongId || addedSongIds.has(song.id)) return;
    try {
      setAddingSongId(song.id);
      const res = await fetch(`/api/music/playlists/${encodeURIComponent(playlistName)}/songs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: song.title,
          author: song.author,
          url: song.url || song.previewUrl || song.title,
          duration: song.duration,
          thumbnail: song.thumbnail
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Şarkı eklenemedi');

      toast.show(`"${data.song?.title || song.title}" listeye eklendi`, 'success');

      if (data.song) {
        setSongs(prev => [...prev, data.song]);
      } else {
        await loadPlaylist();
      }

      setAddedSongIds(prev => new Set([...prev, song.id]));
      fetchPlaylists();
    } catch (err) {
      toast.show(err.message, 'error');
    } finally {
      setAddingSongId(null);
    }
  };

  const sampleThumbnails = songs.map(s => s.thumbnail).filter(Boolean);
  const totalSeconds = songs.reduce((acc, s) => acc + parseDurationSeconds(s.duration), 0);
  const totalMinutes = Math.round(totalSeconds / 60);
  const formattedDuration = totalMinutes >= 60
    ? `${Math.floor(totalMinutes / 60)} sa. ${totalMinutes % 60} dk.`
    : `${totalMinutes} dk.`;

  const ownerName = playlistData?.owner?.name || 'hilalyelekcii';

  return (
    <div className="space-y-6 pb-16 select-none">

      {/* ═══════════════════════════════════════════════════════
          1. SPOTIFY HERO BANNER (Screenshot 2 exact style)
         ═══════════════════════════════════════════════════════ */}
      <section className="relative -mx-4 -mt-4 sm:-mx-6 sm:-mt-6 overflow-hidden rounded-b-2xl bg-gradient-to-b from-[#2e1d3e] via-[#1d1329] to-[#121212] p-6 sm:p-8 pt-8 shadow-2xl">
        <div className="relative z-10 flex flex-col sm:flex-row items-center sm:items-end gap-6 md:gap-7">
          
          {/* Cover Artwork (Large square with rounded-md and soft shadow) */}
          <div className="group/cover relative h-48 w-48 sm:h-56 sm:w-56 md:h-60 md:w-60 flex-shrink-0">
            <div className="relative h-full w-full overflow-hidden rounded-md bg-[#242424] shadow-[0_12px_45px_rgba(0,0,0,0.7)] border border-white/10">
              {customCover ? (
                <img src={customCover} alt={playlistName} className="h-full w-full object-cover" />
              ) : isLikedPlaylist ? (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#450af5] to-[#c4efd9]">
                  <Heart className="h-20 w-20 fill-white text-white drop-shadow-lg" />
                </div>
              ) : sampleThumbnails.length >= 4 ? (
                <MosaicArtwork thumbnails={sampleThumbnails} className="h-full w-full" />
              ) : (
                <MusicArtwork
                  src={sampleThumbnails[0]}
                  alt={playlistName}
                  className="h-full w-full object-cover"
                  fallbackIconSize="h-16 w-16"
                />
              )}

              {!isLikedPlaylist && (
                <button
                  onClick={() => setIsCoverModalOpen(true)}
                  className="absolute inset-0 flex cursor-pointer flex-col items-center justify-center gap-2 bg-black/70 opacity-0 backdrop-blur-[2px] transition-all duration-200 group-hover/cover:opacity-100"
                  title="Kapak Görselini Değiştir"
                >
                  <Edit3 className="h-8 w-8 text-white" />
                  <span className="text-xs font-bold text-white">Fotoğraf seç</span>
                </button>
              )}
            </div>
          </div>

          {/* Playlist Info */}
          <div className="min-w-0 flex-1 space-y-2 text-center sm:text-left">
            <span className="text-xs font-bold uppercase tracking-wider text-white/90">
              {isLikedPlaylist ? 'Çalma Listesi' : 'Gizli Çalma Listesi'}
            </span>

            {/* Editable Title */}
            {isEditingName ? (
              <div className="flex items-center gap-2 max-w-lg mx-auto sm:mx-0">
                <input
                  type="text"
                  value={editedName}
                  onChange={(e) => setEditedName(e.target.value)}
                  maxLength={32}
                  autoFocus
                  className="w-full rounded-lg border border-white/20 bg-black/60 px-3 py-1.5 text-3xl sm:text-5xl font-black text-white focus:outline-none focus:border-[#1ed760]"
                />
                <button
                  onClick={handleSaveName}
                  disabled={savingName}
                  className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-[#1ed760] text-black hover:scale-105"
                  title="Kaydet"
                >
                  <Check className="h-5 w-5" />
                </button>
                <button
                  onClick={() => {
                    setIsEditingName(false);
                    setEditedName(playlistName);
                  }}
                  className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-white/10 text-white/70 hover:text-white"
                  title="İptal"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            ) : (
              <div className="group flex items-center justify-center sm:justify-start gap-3">
                <h1 className="text-4xl sm:text-6xl md:text-7xl font-black text-white tracking-tight leading-none drop-shadow-md select-text">
                  {playlistName}
                </h1>
                {!isLikedPlaylist && (
                  <button
                    onClick={() => setIsEditingName(true)}
                    className="rounded-lg p-2 text-white/30 opacity-0 transition-opacity hover:bg-white/10 hover:text-white group-hover:opacity-100"
                    title="Adı Değiştir"
                  >
                    <Edit3 className="h-5 w-5" />
                  </button>
                )}
              </div>
            )}

            {playlistData?.description && (
              <p className="text-xs text-white/60 max-w-xl line-clamp-2">
                {playlistData.description}
              </p>
            )}

            {/* User Avatars & Metadata */}
            <div className="flex items-center justify-center sm:justify-start gap-2 pt-2 text-sm font-semibold text-white/90">
              {/* Overlapping small circular user avatars (matching Screenshot 2) */}
              <div className="flex -space-x-1.5 items-center">
                <div className="h-6 w-6 rounded-full overflow-hidden border border-black bg-[#282828]">
                  <img
                    src="https://cdn.discordapp.com/embed/avatars/0.png"
                    alt={ownerName}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="h-6 w-6 rounded-full overflow-hidden border border-black bg-[#1ed760]/30 hidden sm:block">
                  <span className="flex h-full w-full items-center justify-center text-[10px] font-bold text-[#1ed760]">N</span>
                </div>
              </div>

              <span className="font-bold text-white hover:underline cursor-pointer">
                {ownerName}
              </span>
              <span className="text-white/60">•</span>
              <span className="text-white/80 font-normal">
                {songs.length} şarkı, {formattedDuration}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════
          2. ACTION BAR (Spotify Green Play, Shuffle, Equalizer, Check, More, Sort)
         ═══════════════════════════════════════════════════════ */}
      <div className="flex items-center justify-between gap-4 px-2 py-2">
        {/* Left Action Buttons */}
        <div className="flex items-center gap-5 sm:gap-6">
          {/* Big Spotify Green Play Button */}
          <button
            onClick={() => handlePlayAll(false)}
            disabled={songs.length === 0}
            className="flex h-14 w-14 items-center justify-center rounded-full bg-[#1ed760] text-black shadow-2xl transition-all duration-200 hover:scale-105 active:scale-95 disabled:opacity-40"
            title={isCurrentPlaylist && isPlaying ? 'Duraklat' : 'Tümünü Çal'}
          >
            {isCurrentPlaylist && isPlaying ? (
              <Pause className="h-6 w-6 fill-black" />
            ) : (
              <Play className="ml-1 h-6 w-6 fill-black" />
            )}
          </button>

          {/* Mini Playlist Cover Badge (like Screenshot 2) */}
          <div
            onClick={() => handlePlayAll(false)}
            className="h-9 w-9 rounded overflow-hidden border border-white/10 shadow cursor-pointer hover:scale-105 transition-transform flex-shrink-0 bg-[#242424]"
            title="Şimdi Çal"
          >
            {customCover ? (
              <img src={customCover} alt="" className="h-full w-full object-cover" />
            ) : (
              <MusicArtwork src={sampleThumbnails[0]} alt="" className="h-full w-full object-cover" fallbackIconSize="h-4 w-4" />
            )}
          </div>

          {/* Shuffle Button */}
          <button
            onClick={() => handlePlayAll(true)}
            disabled={songs.length === 0}
            className="text-white/70 hover:text-white transition-colors cursor-pointer"
            title="Karışık Çal"
          >
            <Shuffle className="h-6 w-6" />
          </button>

          {/* Equalizer / Sliders Button */}
          <button
            className="text-white/70 hover:text-white transition-colors cursor-pointer hidden sm:block"
            title="Ekolayzır"
          >
            <SlidersHorizontal className="h-6 w-6" />
          </button>

          {/* Saved / Green Checkmark Button */}
          <button
            className="text-[#1ed760] hover:scale-105 transition-transform cursor-pointer"
            title="Kitaplığına Eklendi"
          >
            <CheckCircle2 className="h-7 w-7 fill-[#1ed760]/20" />
          </button>

          {/* Download Button */}
          <button
            className="text-white/70 hover:text-white transition-colors cursor-pointer hidden sm:block"
            title="İndir"
          >
            <Download className="h-6 w-6" />
          </button>

          {/* More Options (...) */}
          <div className="relative">
            <button
              onClick={() => setIsMoreMenuOpen(!isMoreMenuOpen)}
              className="text-white/70 hover:text-white transition-colors cursor-pointer"
              title="Diğer Seçenekler"
            >
              <MoreHorizontal className="h-6 w-6" />
            </button>

            {isMoreMenuOpen && (
              <div className="absolute left-0 top-8 z-30 w-52 rounded-md bg-[#282828] p-1.5 shadow-2xl border border-white/10 text-xs font-semibold text-white/90 space-y-0.5">
                {!isLikedPlaylist && (
                  <>
                    <button
                      onClick={() => {
                        setIsEditingName(true);
                        setIsMoreMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded px-2.5 py-2 hover:bg-white/10 text-left"
                    >
                      <Edit3 className="h-4 w-4 text-white/60" />
                      Yeniden Adlandır
                    </button>
                    <button
                      onClick={() => {
                        setIsCoverModalOpen(true);
                        setIsMoreMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded px-2.5 py-2 hover:bg-white/10 text-left"
                    >
                      <Plus className="h-4 w-4 text-white/60" />
                      Kapak Görselini Değiştir
                    </button>
                  </>
                )}
                <button
                  onClick={handleShare}
                  className="flex w-full items-center gap-2.5 rounded px-2.5 py-2 hover:bg-white/10 text-left"
                >
                  <Share2 className="h-4 w-4 text-white/60" />
                  Paylaş
                </button>
                {!isLikedPlaylist && (
                  <button
                    onClick={() => {
                      setIsMoreMenuOpen(false);
                      handleDeletePlaylist();
                    }}
                    className="flex w-full items-center gap-2.5 rounded px-2.5 py-2 text-rose-400 hover:bg-rose-500/20 text-left"
                  >
                    <Trash2 className="h-4 w-4" />
                    Çalma Listesini Sil
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Search & Sort Dropdown */}
        <div className="flex items-center gap-4">
          {/* Search Toggle / Input */}
          <div className="relative flex items-center">
            {isSearchOpen ? (
              <div className="flex items-center rounded-full bg-[#242424] border border-white/10 px-3 py-1.5 transition-all">
                <Search className="h-4 w-4 text-white/50 mr-2 flex-shrink-0" />
                <input
                  type="text"
                  placeholder="Başlık veya sanatçı ara..."
                  value={filterQuery}
                  onChange={(e) => setFilterQuery(e.target.value)}
                  autoFocus
                  className="w-36 sm:w-48 bg-transparent text-xs text-white placeholder:text-white/40 focus:outline-none"
                />
                <button
                  onClick={() => {
                    setFilterQuery('');
                    setIsSearchOpen(false);
                  }}
                  className="text-white/50 hover:text-white ml-1.5"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => setIsSearchOpen(true)}
                className="text-white/70 hover:text-white transition-colors cursor-pointer p-1"
                title="Listede Ara"
              >
                <Search className="h-5 w-5" />
              </button>
            )}
          </div>

          {/* "Özel sıralama ≡" Dropdown (Screenshot 2 exact style) */}
          <div className="relative">
            <button
              onClick={() => setIsSortMenuOpen(!isSortMenuOpen)}
              className="flex items-center gap-1.5 text-xs font-semibold text-white/70 hover:text-white transition-colors cursor-pointer"
              title="Sırala"
            >
              <span>
                {sortBy === 'custom' && 'Özel sıralama'}
                {sortBy === 'title' && 'Başlık'}
                {sortBy === 'artist' && 'Sanatçı'}
                {sortBy === 'album' && 'Albüm'}
                {sortBy === 'date' && 'Eklenme tarihi'}
                {sortBy === 'duration' && 'Süre'}
              </span>
              <ListFilter className="h-4 w-4" />
            </button>

            {isSortMenuOpen && (
              <div className="absolute right-0 top-8 z-30 w-44 rounded-md bg-[#282828] p-1.5 shadow-2xl border border-white/10 text-xs font-semibold text-white/90 space-y-0.5">
                {[
                  { id: 'custom', label: 'Özel sıralama' },
                  { id: 'title', label: 'Başlık' },
                  { id: 'artist', label: 'Sanatçı' },
                  { id: 'album', label: 'Albüm' },
                  { id: 'date', label: 'Eklenme tarihi' },
                  { id: 'duration', label: 'Süre' }
                ].map(opt => (
                  <button
                    key={opt.id}
                    onClick={() => {
                      setSortBy(opt.id);
                      setIsSortMenuOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded px-3 py-2 text-left hover:bg-white/10 ${
                      sortBy === opt.id ? 'text-[#1ed760]' : 'text-white/80'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {sortBy === opt.id && <Check className="h-3.5 w-3.5" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════
          3. SPOTIFY 6-COLUMN TRACK TABLE (Screenshot 2 exact)
         ═══════════════════════════════════════════════════════ */}
      <section className="mt-4">
        {/* Table Header Row */}
        <div className="flex items-center border-b border-white/[0.08] px-4 pb-2 mb-2 text-xs font-semibold uppercase tracking-wider text-white/50 select-none">
          <div className="w-10 text-center flex-shrink-0">#</div>
          <div className="flex-1 min-w-[200px]">Başlık</div>
          <div className="w-1/4 hidden md:block">Albüm</div>
          <div className="w-36 hidden lg:block">Ekleyen</div>
          <div className="w-32 hidden sm:block">Eklenme tarihi</div>
          <div className="w-20 text-right pr-4 flex items-center justify-end">
            <Clock className="h-4 w-4" />
          </div>
        </div>

        {/* Songs List */}
        {loading ? (
          <div className="space-y-1 pt-2">
            {[1, 2, 3, 4, 5, 6].map(i => (
              <div key={i} className="h-14 animate-pulse rounded-md bg-white/[0.03]" />
            ))}
          </div>
        ) : processedSongs.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-white/10 bg-white/[0.015] p-10 text-center">
            <p className="text-sm font-bold text-white">Bu listede henüz şarkı yok</p>
            <p className="mt-1 text-xs text-white/40">
              Aşağıdaki arama çubuğunu kullanarak şarkı ekleyebilirsiniz.
            </p>
          </div>
        ) : (
          <div className="space-y-0.5">
            {processedSongs.map((song, idx) => {
              const isCurrent = currentTrack && (
                currentTrack.id === song.id ||
                (currentTrack.title === song.title && currentTrack.author === song.author)
              );
              const isThisPlaying = isCurrent && isPlaying;
              const isLiked = isSongLiked(song);

              return (
                <div
                  key={song.id || idx}
                  onClick={() => handlePlaySong(song, idx)}
                  onMouseEnter={() => prewarmTrack?.(song)}
                  className={`group flex items-center h-14 px-4 rounded-md transition-colors select-none text-sm cursor-pointer ${
                    isCurrent ? 'bg-white/[0.08]' : 'hover:bg-white/[0.06]'
                  }`}
                >
                  {/* Col 1: # Index / Hover Play / Equalizer */}
                  <div className="w-10 flex-shrink-0 flex items-center justify-center font-medium text-sm">
                    {isCurrent && isLoadingAudio ? (
                      <Loader2 className="h-4 w-4 animate-spin text-[#1ed760]" />
                    ) : isThisPlaying ? (
                      <div className="flex items-center gap-0.5 text-[#1ed760]">
                        <span className="w-0.5 h-3 bg-[#1ed760] animate-pulse" />
                        <span className="w-0.5 h-4 bg-[#1ed760] animate-pulse delay-75" />
                        <span className="w-0.5 h-2 bg-[#1ed760] animate-pulse delay-150" />
                      </div>
                    ) : (
                      <>
                        <span className={`group-hover:hidden ${isCurrent ? 'text-[#1ed760]' : 'text-white/50'}`}>
                          {idx + 1}
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handlePlaySong(song, idx);
                          }}
                          className="hidden group-hover:flex items-center justify-center text-white"
                          title="Çal"
                        >
                          <Play className="h-4 w-4 fill-white" />
                        </button>
                      </>
                    )}
                  </div>

                  {/* Col 2: Thumbnail + Title + Artist */}
                  <div className="flex-1 min-w-[200px] flex items-center gap-3 pr-4 overflow-hidden">
                    <div className="h-10 w-10 flex-shrink-0 rounded overflow-hidden bg-[#242424] shadow-sm">
                      <MusicArtwork
                        src={song.thumbnail}
                        alt={song.title}
                        className="h-full w-full object-cover"
                        fallbackIconSize="h-4 w-4"
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p
                        className={`truncate font-semibold text-sm hover:underline ${
                          isCurrent ? 'text-[#1ed760]' : 'text-white group-hover:text-white'
                        }`}
                      >
                        {song.title}
                      </p>
                      <p className="truncate text-xs text-white/60 hover:text-white hover:underline mt-0.5">
                        {song.author || 'Bilinmiyor'}
                      </p>
                    </div>
                  </div>

                  {/* Col 3: Albüm (Screenshot 2 exact column) */}
                  <div className="w-1/4 hidden md:block text-xs text-white/60 truncate hover:text-white hover:underline pr-4">
                    {song.album || song.title || 'Single'}
                  </div>

                  {/* Col 4: Ekleyen (User avatar + username) */}
                  <div className="w-36 hidden lg:flex items-center gap-2 text-xs text-white/70 truncate pr-4">
                    <div className="h-5 w-5 rounded-full overflow-hidden bg-white/10 flex-shrink-0">
                      <img
                        src="https://cdn.discordapp.com/embed/avatars/0.png"
                        alt={song.addedBy?.name || ownerName}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <span className="truncate hover:text-white hover:underline">
                      {song.addedBy?.name || ownerName}
                    </span>
                  </div>

                  {/* Col 5: Eklenme tarihi (e.g. "30 Mar 2026") */}
                  <div className="w-32 hidden sm:block text-xs text-white/50 truncate pr-4">
                    {song.addedAt || '1 Nis 2026'}
                  </div>

                  {/* Col 6: Green Checkmark + Duration + Options */}
                  <div className="w-20 flex-shrink-0 flex items-center justify-end gap-3 pr-2">
                    {/* Spotify Like / Checkmark Icon */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleLikeSong(song);
                      }}
                      className={`transition-all ${
                        isLiked
                          ? 'text-[#1ed760] opacity-100'
                          : 'text-white/40 opacity-0 group-hover:opacity-100 hover:text-white'
                      }`}
                      title={isLiked ? 'Beğenilenlerden Çıkar' : 'Beğen'}
                    >
                      <CheckCircle2 className={`h-4 w-4 ${isLiked ? 'fill-[#1ed760]/20' : ''}`} />
                    </button>

                    {/* Duration */}
                    <span className="font-mono text-xs text-white/50 text-right w-11">
                      {song.duration || '3:30'}
                    </span>

                    {/* Row Context Options (...) */}
                    <div className="relative">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveRowMenuId(activeRowMenuId === song.id ? null : song.id);
                        }}
                        className="text-white/40 hover:text-white opacity-0 group-hover:opacity-100 transition-opacity p-1"
                        title="Daha fazla seçenek"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>

                      {activeRowMenuId === song.id && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute right-0 top-6 z-30 w-48 rounded-md bg-[#282828] p-1.5 shadow-2xl border border-white/10 text-xs font-semibold text-white/90 space-y-0.5"
                        >
                          <button
                            onClick={() => {
                              setSelectedSongForAdd(song);
                              setActiveRowMenuId(null);
                            }}
                            className="flex w-full items-center gap-2 rounded px-2.5 py-2 hover:bg-white/10 text-left"
                          >
                            <Plus className="h-3.5 w-3.5 text-white/60" />
                            Başka Çalma Listesine Ekle
                          </button>
                          {song.url && (
                            <a
                              href={song.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex w-full items-center gap-2 rounded px-2.5 py-2 hover:bg-white/10 text-left text-white/80"
                            >
                              <ExternalLink className="h-3.5 w-3.5 text-white/60" />
                              YouTube&apos;da Aç
                            </a>
                          )}
                          <button
                            onClick={() => {
                              setActiveRowMenuId(null);
                              handleDeleteSong(song.id);
                            }}
                            className="flex w-full items-center gap-2 rounded px-2.5 py-2 text-rose-400 hover:bg-rose-500/20 text-left"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Listeden Kaldır
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ═══════════════════════════════════════════════════════
          4. IN-PLAYLIST QUICK SEARCH & ADD SECTION
         ═══════════════════════════════════════════════════════ */}
      <section className="relative mt-12 rounded-xl border border-white/[0.08] bg-[#181818] p-5">
        <div className="space-y-4">
          <div>
            <h3 className="text-base font-bold text-white">
              Listenize Şarkı Ekleyin
            </h3>
            <p className="text-xs text-white/50 mt-0.5">
              Arama yapın ve tek tıkla <b className="text-white/80">&quot;{playlistName}&quot;</b> listenize dahil edin.
            </p>
          </div>

          <form onSubmit={handleQuickSearch} className="flex max-w-xl gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
              <input
                type="text"
                placeholder="Şarkı veya sanatçı arayın..."
                value={quickSearchTerm}
                onChange={(e) => setQuickSearchTerm(e.target.value)}
                className="w-full rounded-md border border-white/10 bg-[#242424] py-2 pl-10 pr-4 text-xs text-white placeholder:text-white/30 focus:border-[#1ed760] focus:outline-none"
              />
            </div>
            <Button
              type="submit"
              disabled={searchingQuick || !quickSearchTerm.trim()}
              isLoading={searchingQuick}
              className="h-9 rounded-md bg-[#1ed760] px-4 text-xs font-bold text-black hover:bg-[#1fdf64]"
            >
              Bul
            </Button>
          </form>

          {quickSearchResults.length > 0 && (
            <div className="max-w-2xl space-y-1 rounded-lg border border-white/[0.06] bg-[#141414] p-2 mt-2">
              {quickSearchResults.map(s => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-3 rounded-md p-2 hover:bg-white/[0.05] transition-colors"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <div className="h-10 w-10 flex-shrink-0 overflow-hidden rounded bg-[#242424]">
                      <MusicArtwork src={s.thumbnail} alt="" className="h-full w-full" fallbackIconSize="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h4 className="truncate text-xs font-semibold text-white">{s.title}</h4>
                      <p className="truncate text-[11px] text-white/50">{s.author}</p>
                    </div>
                  </div>

                  <div className="flex flex-shrink-0 items-center gap-3">
                    <span className="font-mono text-xs text-white/40">{s.duration}</span>
                    <button
                      onClick={() => handleQuickAdd(s)}
                      disabled={addingSongId === s.id || addedSongIds.has(s.id)}
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold transition-all ${
                        addedSongIds.has(s.id)
                          ? 'border border-[#1ed760]/40 bg-[#1ed760]/10 text-[#1ed760]'
                          : 'bg-[#1ed760] text-black hover:scale-105 active:scale-95'
                      }`}
                    >
                      {addingSongId === s.id ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Ekleniyor...</span>
                        </>
                      ) : addedSongIds.has(s.id) ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Eklendi</span>
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" />
                          <span>Ekle</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Edit Cover Modal */}
      <EditCoverModal
        playlistName={playlistName}
        currentCover={customCover}
        isOpen={isCoverModalOpen}
        onClose={() => setIsCoverModalOpen(false)}
        onSave={(newCover) => {
          setCustomCover(newCover);
          fetchPlaylists();
        }}
      />

      {/* Add To Another Playlist Modal */}
      {selectedSongForAdd && (
        <AddToPlaylistModal
          song={selectedSongForAdd}
          isOpen={!!selectedSongForAdd}
          onClose={() => setSelectedSongForAdd(null)}
        />
      )}
    </div>
  );
}
