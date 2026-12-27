import { useMusic } from '@/components/providers/MusicContext';
import { MusicArtwork } from './MusicArtwork';
import {
  Play,
  Pause,
  PlusCircle,
  Trash2,
  ExternalLink,
  Loader2,
  Heart
} from 'lucide-react';
import { useState } from 'react';
import { AddToPlaylistModal } from './AddToPlaylistModal';

export function SongRow({
  song,
  index,
  allSongs = [],
  onDelete = null,
  showArtwork = true
}) {
  const { currentTrack, isPlaying, isLoadingAudio, playTrack, togglePlay, isSongLiked, toggleLikeSong, prewarmTrack } = useMusic();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const isCurrent = currentTrack && (
    currentTrack.id === song.id ||
    (currentTrack.title === song.title && currentTrack.author === song.author)
  );

  const isLiked = isSongLiked(song);

  const handlePlay = (e) => {
    e?.stopPropagation();
    if (isCurrent) {
      togglePlay();
    } else {
      const queueList = allSongs.length > 0 ? allSongs : [song];
      const targetIndex = allSongs.findIndex(s => s.id === song.id || s.title === song.title);
      playTrack(song, queueList, targetIndex >= 0 ? targetIndex : 0);
    }
  };

  const handleDelete = async (e) => {
    e.stopPropagation();
    if (!onDelete || deleting) return;
    setDeleting(true);
    await onDelete(song.id);
    setDeleting(false);
  };

  return (
    <>
      <div
        onClick={handlePlay}
        onMouseEnter={() => prewarmTrack?.(song)}
        className={`group relative flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-2 transition-colors duration-150 ${
          isCurrent ? 'bg-white/[0.06]' : 'hover:bg-white/[0.05]'
        }`}
      >
        {/* Left */}
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="flex w-5 flex-shrink-0 items-center justify-center font-mono text-[11px] text-white/30">
            {isCurrent && isLoadingAudio ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
            ) : isCurrent && isPlaying ? (
              <span className="music-eq text-emerald-400">
                <span /><span /><span />
              </span>
            ) : (
              <>
                <span className="group-hover:hidden">{index + 1}</span>
                <button
                  onClick={handlePlay}
                  className="hidden items-center justify-center text-white transition-transform hover:scale-110 group-hover:flex"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                </button>
              </>
            )}
          </div>

          {showArtwork && (
            <div className="relative h-10 w-10 flex-shrink-0 overflow-hidden rounded-md border border-white/[0.07] bg-black/40">
              <MusicArtwork
                src={isCurrent && currentTrack?.thumbnail ? currentTrack.thumbnail : song.thumbnail}
                alt={song.title}
                className="h-full w-full"
                fallbackIconSize="h-4 w-4"
              />
            </div>
          )}

          <div className="min-w-0 flex-1">
            <h4 className={`truncate text-[12px] font-semibold ${
              isCurrent ? 'text-emerald-400' : 'text-white/90 group-hover:text-white'
            }`}>
              {song.title}
            </h4>
            <p className="mt-0.5 truncate text-[10.5px] text-white/40">
              {song.author || 'Bilinmiyor'}
            </p>
          </div>
        </div>

        {/* Right */}
        <div className="flex flex-shrink-0 items-center gap-1.5">
          <button
            onClick={(e) => {
              e.stopPropagation();
              toggleLikeSong(song);
            }}
            className={`rounded-full p-1.5 transition-all hover:scale-110 ${
              isLiked
                ? 'text-emerald-400 opacity-100'
                : 'text-white/35 opacity-0 hover:text-white group-hover:opacity-100'
            }`}
            title={isLiked ? 'Beğenilenlerden Çıkar' : 'Beğen'}
          >
            <Heart className={`h-3.5 w-3.5 ${isLiked ? 'fill-current' : ''}`} />
          </button>

          <div className="flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setIsModalOpen(true);
              }}
              className="rounded-full p-1.5 text-white/40 transition-all hover:bg-white/[0.06] hover:text-emerald-400 hover:scale-110"
              title="Başka Playliste Ekle"
            >
              <PlusCircle className="h-3.5 w-3.5" />
            </button>

            {song.url && (
              <a
                href={song.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="rounded-full p-1.5 text-white/40 transition-all hover:bg-white/[0.06] hover:text-white hover:scale-110"
                title="Şarkı Bağlantısı"
              >
                <ExternalLink className="h-3 w-3" />
              </a>
            )}

            {onDelete && (
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="rounded-full p-1.5 text-white/40 transition-all hover:bg-white/[0.06] hover:text-rose-400 hover:scale-110"
                title="Listeden Çıkar"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            )}
          </div>

          <span className="w-11 text-right font-mono text-[10.5px] text-white/30">
            {song.duration || 'Canlı'}
          </span>
        </div>
      </div>

      {isModalOpen && (
        <AddToPlaylistModal
          song={song}
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
        />
      )}
    </>
  );
}
