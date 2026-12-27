'use client';

import Link from 'next/link';
import { useMusic } from '@/components/providers/MusicContext';
import { MosaicArtwork, MusicArtwork } from './MusicArtwork';
import { Play, Pause, ListMusic } from 'lucide-react';

export function PlaylistCard({ playlist }) {
  const { currentTrack, isPlaying, playTrack, togglePlay } = useMusic();

  const isCurrentPlaylist = currentTrack?.playlistName === playlist.name;
  const thumbnails = playlist.thumbnails || [];
  const customCover = playlist.customCover;
  const isLiked = playlist.isLikedSongs || playlist.name === 'Beğenilen Şarkılar';

  const handlePlayClick = async (e) => {
    e.preventDefault();
    e.stopPropagation();

    if (isCurrentPlaylist) {
      togglePlay();
      return;
    }

    try {
      const res = await fetch(`/api/music/playlists/${encodeURIComponent(playlist.name)}`);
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
          playlistName: playlist.name
        }));
        playTrack(formatted[0], formatted, 0);
      }
    } catch (err) {
      console.error('Playlist play error:', err);
    }
  };

  return (
    <Link
      href={`/music/playlist/${encodeURIComponent(playlist.name)}`}
      className="group relative block rounded-xl border border-transparent bg-white/[0.02] p-2.5 transition-all duration-300 hover:border-white/[0.06] hover:bg-white/[0.06]"
    >
      {/* Artwork */}
      <div className="music-cover-sheen relative aspect-square w-full overflow-hidden rounded-lg border border-white/[0.06] bg-[#08080c] shadow-lg">
        {customCover ? (
          <MusicArtwork
            src={customCover}
            alt={playlist.name}
            isLikedSongs={isLiked}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
          />
        ) : (
          <MosaicArtwork thumbnails={thumbnails} isLikedSongs={isLiked} className="h-full w-full" />
        )}

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

        {/* Play */}
        <button
          onClick={handlePlayClick}
          className="music-play-btn absolute bottom-2.5 right-2.5 z-10 flex h-10 w-10 translate-y-2 items-center justify-center opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100"
          title={isCurrentPlaylist && isPlaying ? 'Duraklat' : 'Oynat'}
        >
          {isCurrentPlaylist && isPlaying ? (
            <Pause className="h-4 w-4 fill-current" />
          ) : (
            <Play className="ml-0.5 h-4 w-4 fill-current" />
          )}
        </button>

        {/* Playing indicator */}
        {isCurrentPlaylist && isPlaying && (
          <div className="absolute left-2 top-2 flex items-center gap-1.5 rounded-full bg-black/65 px-2 py-1 backdrop-blur-md">
            <span className="music-eq text-emerald-400">
              <span /><span /><span />
            </span>
            <span className="text-[8.5px] font-extrabold uppercase tracking-wide text-emerald-400">Çalıyor</span>
          </div>
        )}

        {isLiked && (
          <span className="absolute right-2 top-2 rounded-full border border-white/15 bg-black/45 px-2 py-0.5 text-[8.5px] font-bold uppercase tracking-wider text-white/70 backdrop-blur-md">
            Koleksiyon
          </span>
        )}
      </div>

      {/* Meta */}
      <div className="px-0.5 pb-1 pt-2.5">
        <h3 className={`truncate text-[12.5px] font-bold transition-colors ${
          isCurrentPlaylist ? 'text-emerald-400' : 'text-white group-hover:text-white'
        }`}>
          {playlist.name}
        </h3>
        <p className="mt-1 flex items-center gap-1.5 truncate text-[10.5px] font-medium text-white/35">
          <ListMusic className="h-3 w-3 flex-shrink-0" />
          <span>{playlist.songCount} şarkı</span>
        </p>
      </div>
    </Link>
  );
}
