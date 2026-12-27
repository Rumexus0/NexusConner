'use client';

import { useState, useEffect } from 'react';
import { useMusic } from '@/components/providers/MusicContext';
import { useToast } from '@/components/providers/ToastProvider';
import { MusicArtwork } from './MusicArtwork';
import { X, Plus, Check, ListMusic, Music, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export function AddToPlaylistModal({ song, isOpen, onClose }) {
  const { playlists, fetchPlaylists } = useMusic();
  const [newPlaylistMode, setNewPlaylistMode] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [loadingPlaylistName, setLoadingPlaylistName] = useState<any>(null);
  const toast = useToast();

  useEffect(() => {
    if (isOpen && playlists.length === 0) {
      setNewPlaylistMode(true);
    }
  }, [isOpen, playlists.length]);

  if (!isOpen || !song) return null;

  const handleAdd = async (targetPlaylist) => {
    if (!targetPlaylist) return;
    try {
      setLoadingPlaylistName(targetPlaylist);

      const res = await fetch(`/api/music/playlists/${encodeURIComponent(targetPlaylist)}/songs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: song.title,
          author: song.author || 'Bilinmiyor',
          url: song.url || song.previewUrl || song.title,
          duration: song.duration || 'Canlı',
          thumbnail: song.thumbnail || null
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Şarkı eklenemedi');
      }

      toast.show(`"${song.title}" şarkısı "${targetPlaylist}" listesine eklendi!`, 'success');
      await fetchPlaylists();
      onClose();
    } catch (err) {
      toast.show(err.message, 'error');
    } finally {
      setLoadingPlaylistName(null);
    }
  };

  const handleCreateAndAdd = async (e) => {
    e.preventDefault();
    const cleanName = newPlaylistName.trim();
    if (!cleanName) return;

    try {
      setLoadingPlaylistName('__creating__');
      // 1. Create playlist
      const createRes = await fetch('/api/music/playlists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: cleanName, song })
      });

      const createData = await createRes.json();
      if (!createRes.ok) {
        throw new Error(createData.error || 'Playlist oluşturulamadı');
      }

      toast.show(`"${cleanName}" listesi oluşturuldu ve şarkı eklendi!`, 'success');
      await fetchPlaylists();
      onClose();
    } catch (err) {
      toast.show(err.message, 'error');
    } finally {
      setLoadingPlaylistName(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fadeIn">
      <div 
        className="relative w-full max-w-md rounded-2xl border border-emerald-500/20 bg-[#0c0e18]/95 p-6 shadow-2xl shadow-black/80 max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-white/[0.06]">
          <div className="flex items-center gap-3 min-w-0 flex-1 pr-2">
            <div className="h-11 w-11 rounded-lg overflow-hidden bg-black/40 border border-white/10 flex-shrink-0">
              <MusicArtwork src={song.thumbnail} alt="" className="h-full w-full" fallbackIconSize="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-bold text-white truncate">{song.title}</h3>
              <p className="text-xs text-gray-400 truncate">{song.author || 'Bilinmiyor'}</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-white/[0.05] hover:text-white transition-colors flex-shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto py-4 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
            Hangi listeye eklemek istiyorsunuz?
          </p>

          {/* Existing Playlists list */}
          <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
            {playlists.length === 0 ? (
              <p className="text-xs text-gray-500 italic py-2">Kayıtlı playlistiniz yok. Aşağıdan yeni bir liste oluşturabilirsiniz.</p>
            ) : (
              playlists.map((pl) => (
                <button
                  key={pl.name}
                  onClick={() => handleAdd(pl.name)}
                  disabled={loadingPlaylistName !== null}
                  className="w-full flex items-center justify-between rounded-xl p-2.5 bg-white/[0.02] border border-white/[0.04] hover:border-emerald-500/40 hover:bg-emerald-500/[0.06] text-left transition-all group disabled:opacity-50"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ListMusic className="h-4 w-4 text-emerald-400 flex-shrink-0" />
                    <span className="text-xs font-medium text-gray-200 group-hover:text-white truncate">
                      {pl.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className="text-[11px] text-gray-500">
                      {pl.songCount} şarkı
                    </span>
                    {loadingPlaylistName === pl.name ? (
                      <Loader2 className="h-3.5 w-3.5 text-emerald-400 animate-spin" />
                    ) : (
                      <Plus className="h-3.5 w-3.5 text-gray-500 group-hover:text-emerald-400" />
                    )}
                  </div>
                </button>
              ))
            )}
          </div>

          {/* New Playlist Form */}
          <div className="pt-2 border-t border-white/[0.06]">
            {!newPlaylistMode ? (
              <button
                onClick={() => setNewPlaylistMode(true)}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-dashed border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 text-xs font-semibold transition-all"
              >
                <Plus className="h-4 w-4" />
                Yeni Listeye Ekle
              </button>
            ) : (
              <form onSubmit={handleCreateAndAdd} className="space-y-2">
                <input
                  type="text"
                  placeholder="Yeni playlist adı (örn: Türkçe Rap, Favoriler)..."
                  value={newPlaylistName}
                  onChange={(e) => setNewPlaylistName(e.target.value)}
                  maxLength={32}
                  autoFocus
                  className="w-full rounded-xl bg-white/[0.03] border border-white/10 px-3.5 py-2 text-xs text-white placeholder:text-gray-500 focus:outline-none focus:border-emerald-500/50"
                />
                <div className="flex items-center gap-2">
                  <Button
                    type="submit"
                    disabled={loadingPlaylistName !== null || !newPlaylistName.trim()}
                    isLoading={loadingPlaylistName === '__creating__'}
                    className="flex-1 h-8 text-xs font-bold bg-emerald-500 text-black hover:bg-emerald-400"
                  >
                    Oluştur ve Ekle
                  </Button>
                  {playlists.length > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setNewPlaylistMode(false)}
                      className="h-8 px-3 text-xs border-white/10 text-gray-400"
                    >
                      Vazgeç
                    </Button>
                  )}
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
