'use client';

import { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';

const MusicContext = createContext<any>({
  currentTrack: null,
  isPlaying: false,
  isLoadingAudio: false,
  queue: [],
  queueIndex: 0,
  volume: 0.8,
  isMuted: false,
  currentTime: 0,
  duration: 0,
  repeatMode: 'off', // 'off' | 'track' | 'queue'
  isShuffle: false,
  isLyricsOpen: false,
  isRightPanelOpen: true,
  playlists: [],
  loadingPlaylists: false,
  likedSongs: [],
  playTrack: () => {},
  togglePlay: () => {},
  nextTrack: () => {},
  prevTrack: () => {},
  setVolume: () => {},
  toggleMute: () => {},
  seek: () => {},
  toggleRepeat: () => {},
  toggleShuffle: () => {},
  toggleLyrics: () => {},
  toggleRightPanel: () => {},
  setIsRightPanelOpen: () => {},
  addToQueue: () => {},
  fetchPlaylists: () => {},
  isSongLiked: () => false,
  toggleLikeSong: () => {},
  getAudioTime: () => 0,
  topSearchQuery: '',
  setTopSearchQuery: () => {},
});

function parseDurationSeconds(dur) {
  if (!dur) return 0;
  if (typeof dur === 'number') return dur > 10000 ? Math.floor(dur / 1000) : dur;
  const str = String(dur).trim();
  if (!str || str.toLowerCase() === 'canlı' || str.toLowerCase() === 'live') return 0;
  if (/^\d+$/.test(str)) {
    const num = Number(str);
    return num > 10000 ? Math.floor(num / 1000) : num;
  }
  const parts = str.split(':').map(Number);
  if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
    return parts[0] * 60 + parts[1];
  } else if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  return 0;
}

export function MusicProvider({ children }) {
  const [currentTrack, setCurrentTrack] = useState<any>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [queue, setQueue] = useState<any[]>([]);
  const [queueIndex, setQueueIndex] = useState(0);
  const [volume, setVolumeState] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [repeatMode, setRepeatMode] = useState('off');
  const [isShuffle, setIsShuffle] = useState(false);
  const [isLyricsOpen, setIsLyricsOpen] = useState(false);
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(true);
  const [playlists, setPlaylists] = useState<any[]>([]);
  const [loadingPlaylists, setLoadingPlaylists] = useState(false);
  const [likedSongs, setLikedSongs] = useState<any[]>([]);
  const [recentlyPlayed, setRecentlyPlayed] = useState<any[]>([]);
  const [topSearchQuery, setTopSearchQuery] = useState('');

  // Load recently played from localStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem('nexus_recently_played');
      if (saved) {
        setRecentlyPlayed(JSON.parse(saved));
      }
    } catch (e) {}
  }, []);

  const audioRef = useRef(null);
  const currentTrackRef = useRef(null);
  const queueRef = useRef([]);
  const queueIndexRef = useRef(0);
  const repeatModeRef = useRef('off');
  const isShuffleRef = useRef(false);
  const isPlayingRef = useRef(false);
  const durationRef = useRef(0);
  const currentTimeRef = useRef(0);
  const isTransitioningRef = useRef(false);
  const handleNextTrackRef = useRef(null);
  const playTrackRef = useRef(null);

  useEffect(() => {
    currentTrackRef.current = currentTrack;
  }, [currentTrack]);

  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);

  useEffect(() => {
    queueIndexRef.current = queueIndex;
  }, [queueIndex]);

  useEffect(() => {
    repeatModeRef.current = repeatMode;
  }, [repeatMode]);

  useEffect(() => {
    isShuffleRef.current = isShuffle;
  }, [isShuffle]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  // Fetch Liked Songs from DB
  const fetchLikedSongs = useCallback(async () => {
    try {
      const res = await fetch('/api/music/like', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setLikedSongs(data.likedSongs || []);
      }
    } catch (e) {
      console.error('Liked songs fetch error:', e);
    }
  }, []);

  useEffect(() => {
    fetchLikedSongs();
  }, [fetchLikedSongs]);

  // Fetch Playlists from DB
  const fetchPlaylists = useCallback(async () => {
    try {
      setLoadingPlaylists(true);
      const res = await fetch('/api/music/playlists', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setPlaylists(data.playlists || []);
      }
    } catch (e) {
      console.error('Playlists fetch error:', e);
    } finally {
      setLoadingPlaylists(false);
    }
  }, []);

  useEffect(() => {
    fetchPlaylists();
  }, [fetchPlaylists]);

  const [followedArtists, setFollowedArtists] = useState<any[]>([]);
  const [loadingFollowedArtists, setLoadingFollowedArtists] = useState(false);

  // Fetch followed artists from DB
  const fetchFollowedArtists = useCallback(async () => {
    try {
      setLoadingFollowedArtists(true);
      const res = await fetch('/api/music/artists/follow', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setFollowedArtists(data.artists || []);
      }
    } catch (e) {
      console.error('Followed artists fetch error:', e);
    } finally {
      setLoadingFollowedArtists(false);
    }
  }, []);

  useEffect(() => {
    fetchFollowedArtists();
  }, [fetchFollowedArtists]);

  const timeOffsetRef = useRef(0);

  // Auto next trigger with mutex lock
  const triggerAutoNext = useCallback((reason = 'ended') => {
    if (isTransitioningRef.current) return;
    isTransitioningRef.current = true;
    console.log(`🎵 [NexusMusic] Şarkı tamamlandı (${reason}) -> Sıradaki şarkıya geçiliyor...`);

    if (handleNextTrackRef.current) {
      handleNextTrackRef.current();
    }

    setTimeout(() => {
      isTransitioningRef.current = false;
    }, 1500);
  }, []);

  // Audio element setup
  useEffect(() => {
    const audio = new Audio();
    audio.volume = volume;
    audioRef.current = audio;

    const handleTimeUpdate = () => {
      const actualTime = timeOffsetRef.current + (audio.currentTime || 0);
      currentTimeRef.current = actualTime;
      setCurrentTime(actualTime);

      const dur = durationRef.current;
      if (dur > 0 && isFinite(dur)) {
        if (actualTime >= dur - 0.75 && isPlayingRef.current && !isTransitioningRef.current) {
          triggerAutoNext('timeupdate-duration-reached');
        }
      } else if (audio.duration && !isNaN(audio.duration) && isFinite(audio.duration) && audio.duration > 0) {
        const detected = timeOffsetRef.current + audio.duration;
        durationRef.current = detected;
        setDuration(detected);
      }
    };

    const handleEnded = () => {
      triggerAutoNext('native-ended');
    };

    const handleWaitingOrPause = () => {
      const actualTime = currentTimeRef.current;
      const dur = durationRef.current;
      if (dur > 5 && actualTime >= dur - 2.5 && isPlayingRef.current && !isTransitioningRef.current) {
        triggerAutoNext('stream-ended-stalled-near-end');
      }
    };

    const handlePlay = () => {
      setIsPlaying(true);
      isPlayingRef.current = true;
      setIsLoadingAudio(false);
    };

    const handlePause = () => {
      handleWaitingOrPause();
    };

    const handleWaiting = () => {
      setIsLoadingAudio(true);
      handleWaitingOrPause();
    };

    const handlePlaying = () => {
      setIsLoadingAudio(false);
      setIsPlaying(true);
      isPlayingRef.current = true;
    };

    const handleError = (e) => {
      console.warn('HTML5 Audio playback error:', e);
      setIsLoadingAudio(false);
      const actualTime = currentTimeRef.current;
      const dur = durationRef.current;
      // If error occurs near end of audio stream, advance to next track
      if (dur > 0 && actualTime >= dur - 3 && !isTransitioningRef.current) {
        triggerAutoNext('stream-error-near-end');
      } else {
        setIsPlaying(false);
        isPlayingRef.current = false;
      }
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('waiting', handleWaiting);
    audio.addEventListener('playing', handlePlaying);
    audio.addEventListener('error', handleError);

    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('waiting', handleWaiting);
      audio.removeEventListener('playing', handlePlaying);
      audio.removeEventListener('error', handleError);
    };
  }, [triggerAutoNext]);

  // Reliable Playback Watcher Guard
  useEffect(() => {
    let lastTime = 0;
    let stallCount = 0;

    const watcher = setInterval(() => {
      const audio = audioRef.current;
      if (!audio || !isPlayingRef.current || isTransitioningRef.current) {
        stallCount = 0;
        return;
      }

      const actualTime = timeOffsetRef.current + (audio.currentTime || 0);
      currentTimeRef.current = actualTime;
      const dur = durationRef.current;

      // 1. Check native ended
      if (audio.ended) {
        triggerAutoNext('watcher-audio-ended');
        return;
      }

      // 2. Check if reached duration threshold
      if (dur > 0 && actualTime >= dur - 0.5) {
        triggerAutoNext('watcher-duration-reached');
        return;
      }

      // 3. Check if stream ended and stalled near completion
      if (dur > 10 && actualTime >= dur * 0.96) {
        if (Math.abs(actualTime - lastTime) < 0.05) {
          stallCount++;
          if (stallCount >= 4) { // Stalled for ~1.6s near the end
            triggerAutoNext('watcher-stream-eof-stalled');
            stallCount = 0;
            return;
          }
        } else {
          stallCount = 0;
        }
      } else {
        stallCount = 0;
      }

      lastTime = actualTime;
    }, 400);

    return () => clearInterval(watcher);
  }, [triggerAutoNext]);

  // Play a Track
  const playTrack = useCallback(async (track, queueList = null, index = 0, startTime = 0) => {
    if (!track) return;

    let activeQueue;
    let activeIndex;

    if (queueList && queueList.length > 0) {
      activeQueue = queueList;
      activeIndex = index;
      setQueue(queueList);
      setQueueIndex(index);
    } else {
      activeQueue = [track];
      activeIndex = 0;
      setQueue([track]);
      setQueueIndex(0);
    }

    queueRef.current = activeQueue;
    queueIndexRef.current = activeIndex;
    currentTrackRef.current = track;

    setCurrentTrack(track);
    setCurrentTime(startTime);
    timeOffsetRef.current = startTime || 0;
    currentTimeRef.current = startTime || 0;
    isTransitioningRef.current = false;

    // Update recently played
    setRecentlyPlayed(prev => {
      const filtered = prev.filter(t => (t.id && track.id ? t.id !== track.id : t.title !== track.title));
      const updated = [track, ...filtered].slice(0, 20);
      try {
        localStorage.setItem('nexus_recently_played', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });

    const parsedDur = parseDurationSeconds(track.duration);
    if (parsedDur > 0) {
      setDuration(parsedDur);
      durationRef.current = parsedDur;
    } else {
      setDuration(0);
      durationRef.current = 0;
    }

    setIsLoadingAudio(true);
    setIsPlaying(true);
    isPlayingRef.current = true;

    const streamTarget = track.url || track.query || track.youtubeId || `${track.title} ${track.author || ''}`;
    const startParam = startTime > 0 ? `&start=${startTime.toFixed(2)}` : '';
    const streamUrl = `/api/music/stream?url=${encodeURIComponent(streamTarget)}${startParam}`;

    const audio = audioRef.current;
    if (!audio) return;

    audio.src = streamUrl;
    audio.play().catch(err => {
      console.warn('Audio play error, retrying:', err.message);
      if (track.previewUrl) {
        audio.src = track.previewUrl;
        audio.play().catch(() => {});
      }
    });

    // 3 saniye sonra (aktif şarkı çalmaya başladıktan sonra) sıradaki şarkıyı arka planda ısıt
    try {
      if (activeQueue && activeQueue.length > activeIndex + 1) {
        const nextSong = activeQueue[activeIndex + 1];
        if (nextSong) {
          const nextTarget = nextSong.url || nextSong.youtubeId || `${nextSong.title} ${nextSong.author || ''}`;
          setTimeout(() => {
            fetch(`/api/music/stream?url=${encodeURIComponent(nextTarget)}&preload=true`).catch(() => {});
          }, 3500);
        }
      }
    } catch (e) {}
  }, []);

  playTrackRef.current = playTrack;

  // Play / Pause Toggle
  // NOT: currentTime dependency kaldırıldı — saniyede 4x gereksiz re-create önlendi.
  // Onun yerine currentTimeRef.current kullanılır.
  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    const track = currentTrackRef.current;
    if (!audio || !track) return;

    if (isPlayingRef.current) {
      audio.pause();
      setIsPlaying(false);
      isPlayingRef.current = false;
    } else {
      if (audio.src) {
        audio.play().catch(() => {
          playTrack(track, queueRef.current, queueIndexRef.current, currentTimeRef.current);
        });
      } else {
        playTrack(track, queueRef.current, queueIndexRef.current, currentTimeRef.current);
      }
      setIsPlaying(true);
      isPlayingRef.current = true;
    }
  }, [playTrack]);

  // Next Track
  const handleNextTrack = useCallback(() => {
    const currentRepeat = repeatModeRef.current;
    const currentQueue = queueRef.current;
    const currentIndex = queueIndexRef.current;
    const currentShuffle = isShuffleRef.current;

    if (currentRepeat === 'track') {
      const audio = audioRef.current;
      if (audio) {
        audio.currentTime = 0;
        timeOffsetRef.current = 0;
        currentTimeRef.current = 0;
        setCurrentTime(0);
        isTransitioningRef.current = false;
        audio.play().catch(() => {});
      }
      return;
    }

    if (!currentQueue || currentQueue.length === 0) {
      setIsPlaying(false);
      isPlayingRef.current = false;
      isTransitioningRef.current = false;
      return;
    }

    let nextIdx = currentIndex + 1;
    if (currentShuffle && currentQueue.length > 1) {
      let rand = Math.floor(Math.random() * currentQueue.length);
      if (rand === currentIndex) {
        rand = (rand + 1) % currentQueue.length;
      }
      nextIdx = rand;
    }

    if (nextIdx < currentQueue.length) {
      setQueueIndex(nextIdx);
      queueIndexRef.current = nextIdx;
      playTrack(currentQueue[nextIdx], currentQueue, nextIdx, 0);
    } else if (currentRepeat === 'queue') {
      // Loop entire playlist back to first song
      setQueueIndex(0);
      queueIndexRef.current = 0;
      playTrack(currentQueue[0], currentQueue, 0, 0);
    } else {
      // End of playlist
      setIsPlaying(false);
      isPlayingRef.current = false;
      setCurrentTime(0);
      currentTimeRef.current = 0;
      isTransitioningRef.current = false;
    }
  }, [playTrack]);

  handleNextTrackRef.current = handleNextTrack;

  // Precise Zero-Desync Seek Function
  const seek = useCallback((targetTime) => {
    const target = Math.max(0, parseFloat(targetTime) || 0);
    const audio = audioRef.current;
    const track = currentTrackRef.current;

    if (!track || !audio) return;

    // Instant local state update for zero UI lag
    setCurrentTime(target);

    // Check if target is already buffered in current native HTML5 audio element
    let canSeekNatively = false;
    try {
      if (audio.src && audio.buffered && audio.buffered.length > 0) {
        for (let i = 0; i < audio.buffered.length; i++) {
          const bStart = timeOffsetRef.current + audio.buffered.start(i);
          const bEnd = timeOffsetRef.current + audio.buffered.end(i);
          if (target >= bStart && target <= bEnd) {
            canSeekNatively = true;
            break;
          }
        }
      }
    } catch (e) {}

    if (canSeekNatively) {
      try {
        audio.currentTime = target - timeOffsetRef.current;
        if (audio.paused) {
          audio.play().catch(() => {});
        }
        setIsPlaying(true);
        isPlayingRef.current = true;
        setIsLoadingAudio(false);
        return;
      } catch (e) {
        console.warn('Native seek fallback:', e);
      }
    }

    // Precise server seek via stream -ss offset parameter
    setIsLoadingAudio(true);
    timeOffsetRef.current = target;

    const streamTarget = track.url || track.youtubeId || `${track.title} ${track.author || ''}`;
    const streamUrl = `/api/music/stream?url=${encodeURIComponent(streamTarget)}&start=${target.toFixed(2)}`;

    audio.src = streamUrl;
    audio.load();
    audio.play().then(() => {
      setIsPlaying(true);
      isPlayingRef.current = true;
      setIsLoadingAudio(false);
    }).catch((err) => {
      console.warn('Seek play error:', err.message);
      setIsLoadingAudio(false);
    });
  }, []);

  // Previous Track
  const handlePrevTrack = useCallback(() => {
    const audio = audioRef.current;
    if (audio && (timeOffsetRef.current + audio.currentTime) > 3) {
      seek(0);
      return;
    }

    const currentQueue = queueRef.current;
    const currentIndex = queueIndexRef.current;

    if (!currentQueue || currentQueue.length === 0) return;

    const prevIdx = currentIndex > 0 ? currentIndex - 1 : currentQueue.length - 1;
    setQueueIndex(prevIdx);
    queueIndexRef.current = prevIdx;
    playTrack(currentQueue[prevIdx], currentQueue, prevIdx, 0);
  }, [playTrack, seek]);

  // Set Volume
  const setVolume = useCallback((val) => {
    const clamped = Math.max(0, Math.min(1, val));
    setVolumeState(clamped);
    if (audioRef.current) {
      audioRef.current.volume = clamped;
    }
    if (clamped > 0 && isMuted) {
      setIsMuted(false);
      if (audioRef.current) audioRef.current.muted = false;
    }
  }, [isMuted]);

  // Mute Toggle
  const toggleMute = useCallback(() => {
    if (!audioRef.current) return;
    if (isMuted) {
      setIsMuted(false);
      audioRef.current.muted = false;
      audioRef.current.volume = volume;
    } else {
      setIsMuted(true);
      audioRef.current.muted = true;
    }
  }, [isMuted, volume]);

  // Toggle Repeat
  const toggleRepeat = useCallback(() => {
    setRepeatMode(prev => {
      if (prev === 'off') return 'queue';
      if (prev === 'queue') return 'track';
      return 'off';
    });
  }, []);

  // Toggle Shuffle
  const toggleShuffle = useCallback(() => {
    setIsShuffle(prev => !prev);
  }, []);

  // Toggle Lyrics
  const toggleLyrics = useCallback(() => {
    setIsLyricsOpen(prev => !prev);
  }, []);

  // Toggle Right Panel
  const toggleRightPanel = useCallback(() => {
    setIsRightPanelOpen(prev => !prev);
  }, []);

  // Check if track is liked
  const isSongLiked = useCallback((track) => {
    if (!track || !track.title) return false;
    const title = (track.title || '').trim().toLowerCase();
    const url = (track.url || track.query || '').trim();
    return likedSongs.some(s => {
      if (s.title && s.title.trim().toLowerCase() === title) return true;
      if (url && s.url && s.url === url) return true;
      return false;
    });
  }, [likedSongs]);

  // Toggle Like Song
  const toggleLikeSong = useCallback(async (track) => {
    if (!track || !track.title) return;
    try {
      const isCurrentlyLiked = isSongLiked(track);
      const cleanTitle = (track.title || '').trim().toLowerCase();
      const cleanUrl = (track.url || track.query || '').trim();

      // Optimistic update
      if (isCurrentlyLiked) {
        setLikedSongs(prev => prev.filter(s => {
          const sTitle = (s.title || '').trim().toLowerCase();
          const sUrl = (s.url || '').trim();
          if (sTitle === cleanTitle) return false;
          if (cleanUrl && sUrl && sUrl === cleanUrl) return false;
          return true;
        }));
      } else {
        setLikedSongs(prev => [{
          id: Date.now(),
          title: track.title,
          author: track.author || 'Bilinmiyor',
          url: track.url || track.query || track.title,
          duration: track.duration || 'Canlı',
          thumbnail: track.thumbnail || null
        }, ...prev]);
      }

      const res = await fetch('/api/music/like', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ track })
      });

      if (res.ok) {
        fetchPlaylists();
        fetchLikedSongs();
      }
    } catch (e) {
      console.error('Toggle like song error:', e);
      fetchLikedSongs();
    }
  }, [isSongLiked, fetchPlaylists, fetchLikedSongs]);

  // Check if artist is followed
  const isArtistFollowed = useCallback((artistName) => {
    if (!artistName) return false;
    const clean = artistName.toLowerCase().trim();
    return followedArtists.some(a => (a.name || '').toLowerCase().trim() === clean);
  }, [followedArtists]);

  // Toggle follow artist
  const toggleFollowArtist = useCallback(async (artistName, avatarUrl = null) => {
    if (!artistName) return;
    const clean = artistName.trim();
    const isCurrentlyFollowed = isArtistFollowed(clean);

    // Optimistic UI update
    if (isCurrentlyFollowed) {
      setFollowedArtists(prev => prev.filter(a => a.name.toLowerCase().trim() !== clean.toLowerCase()));
    } else {
      setFollowedArtists(prev => [
        { id: Date.now(), name: clean, avatar: avatarUrl, role: 'Sanatçı', created_at: Date.now() },
        ...prev
      ]);
    }

    try {
      const res = await fetch('/api/music/artists/follow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ artistName: clean, avatarUrl })
      });
      if (res.ok) {
        fetchFollowedArtists();
      }
    } catch (e) {
      console.error('Toggle follow artist error:', e);
      fetchFollowedArtists();
    }
  }, [isArtistFollowed, fetchFollowedArtists]);

  // Prewarm a track stream URL in the background
  const prewarmTrack = useCallback((track) => {
    if (!track) return;
    const target = track.url || track.youtubeId || `${track.title} ${track.author || ''}`;
    fetch(`/api/music/stream?url=${encodeURIComponent(target)}&preload=true`).catch(() => {});
  }, []);

  // Add to Queue
  const addToQueue = useCallback((track) => {
    setQueue(prev => [...prev, track]);
    prewarmTrack(track);
  }, [prewarmTrack]);

  return (
    <MusicContext.Provider value={{
      currentTrack,
      isPlaying,
      isLoadingAudio,
      queue,
      queueIndex,
      volume,
      isMuted,
      currentTime,
      duration,
      repeatMode,
      isShuffle,
      isLyricsOpen,
      isRightPanelOpen,
      playlists,
      loadingPlaylists,
      likedSongs,
      recentlyPlayed,
      followedArtists,
      loadingFollowedArtists,
      fetchFollowedArtists,
      isArtistFollowed,
      toggleFollowArtist,
      playTrack,
      togglePlay,
      nextTrack: handleNextTrack,
      prevTrack: handlePrevTrack,
      setVolume,
      toggleMute,
      seek,
      toggleRepeat,
      toggleShuffle,
      toggleLyrics,
      toggleRightPanel,
      setIsRightPanelOpen,
      addToQueue,
      fetchPlaylists,
      isSongLiked,
      toggleLikeSong,
      topSearchQuery,
      setTopSearchQuery,
      prewarmTrack,
      getAudioTime: () => {
        const audio = audioRef.current;
        if (!audio) return 0;
        return (timeOffsetRef.current || 0) + (audio.currentTime || 0);
      },
    }}>
      {children}
    </MusicContext.Provider>
  );
}

export function useMusic() {
  return useContext(MusicContext);
}
