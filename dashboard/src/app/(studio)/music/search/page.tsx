'use client';

import { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Disc3,
  Loader2,
  Play,
  CheckCircle2,
  X,
  Sparkles,
  Clock,
  TrendingUp,
  Headphones,
  Music2,
  Radio,
  ListMusic,
  Check
} from 'lucide-react';
import { SongRow } from '@/components/music/SongRow';
import { MusicArtwork } from '@/components/music/MusicArtwork';
import { useMusic } from '@/components/providers/MusicContext';

function isJunkUploader(name) {
  if (!name) return true;
  const lower = name.toLowerCase().trim();
  if (lower.includes('fvrkan') || lower.includes('vuela alto')) return true;
  if (/^[a-z0-9_.-]{3,20}\d{2,}/.test(lower)) return true;
  if (/(channel|records|production|entertainment|müzik kanalı|official channel|clip|tv$|bilinmiyor|nexusmusic)/i.test(lower)) return true;
  return false;
}

const BROWSE_CATEGORIES = [
  { label: 'Türkçe Pop', query: 'Türkçe Pop', gradient: 'from-rose-500 via-pink-600 to-fuchsia-700' },
  { label: 'Rap & Hip-Hop', query: 'Rap Hip Hop', gradient: 'from-amber-400 via-orange-500 to-red-600' },
  { label: 'Rock', query: 'Rock', gradient: 'from-slate-500 via-zinc-600 to-neutral-800' },
  { label: 'Elektronik', query: 'Elektronik', gradient: 'from-cyan-400 via-sky-500 to-indigo-600' },
  { label: 'Lo-fi', query: 'Lo-fi chill', gradient: 'from-violet-500 via-purple-600 to-indigo-800' },
  { label: 'Akustik', query: 'Akustik', gradient: 'from-emerald-400 via-teal-500 to-green-700' },
  { label: 'Jazz', query: 'Jazz', gradient: 'from-yellow-400 via-amber-500 to-orange-700' },
  { label: 'Türkü', query: 'Türkü', gradient: 'from-lime-400 via-green-500 to-emerald-700' }
];

const SEARCH_TABS = [
  { id: 'all', label: 'Tümü' },
  { id: 'songs', label: 'Şarkılar' },
  { id: 'artists', label: 'Sanatçılar' },
  { id: 'playlists', label: 'Çalma Listeleri' },
  { id: 'albums', label: 'Albümler' },
  { id: 'podcasts', label: "Podcast'ler ve Programlar" },
  { id: 'profiles', label: 'Profiller' },
  { id: 'audiobooks', label: 'Sesli kitaplar' },
  { id: 'authors', label: 'Yazarlar' }
];

function SearchContent() {
  const searchParams = useSearchParams();
  const qParam = searchParams?.get('q') || '';
  const { 
    playTrack, 
    topSearchQuery, 
    setTopSearchQuery, 
    isArtistFollowed, 
    toggleFollowArtist 
  } = useMusic();

  const [searchTerm, setSearchTerm] = useState(qParam || topSearchQuery || '');
  const [results, setResults] = useState<any[]>([]);
  const [matchedArtists, setMatchedArtists] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [searchHistory, setSearchHistory] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState('all');
  const lastQueryRef = useRef('');

  const saveToHistory = useCallback((item) => {
    setSearchHistory(prev => {
      const filtered = prev.filter(h => h.name.toLowerCase() !== item.name.toLowerCase());
      const updated = [item, ...filtered].slice(0, 10);
      try {
        localStorage.setItem('nexus_search_history', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
  }, []);

  const removeFromHistory = useCallback((idToRemove, e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setSearchHistory(prev => {
      const updated = prev.filter(h => h.id !== idToRemove);
      try {
        localStorage.setItem('nexus_search_history', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
  }, []);

  const handleSearch = useCallback(async (queryToUse) => {
    const q = (queryToUse !== undefined ? queryToUse : searchTerm).trim();
    if (!q) {
      setResults([]);
      setMatchedArtists([]);
      setSearched(false);
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', '/music/search');
      }
      return;
    }

    lastQueryRef.current = q.toLowerCase();

    // URL'yi ve üst arama çubuğunu senkronize et
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `/music/search?q=${encodeURIComponent(q)}`);
    }
    if (setTopSearchQuery && topSearchQuery !== q) {
      setTopSearchQuery(q);
    }

    try {
      setLoading(true);
      setSearched(true);
      const res = await fetch(`/api/music/search?q=${encodeURIComponent(q)}`);
      if (res.ok) {
        const data = await res.json();
        setResults(data.results || []);
        const artists = data.artists || [];
        setMatchedArtists(artists);

        if (artists.length > 0) {
          saveToHistory(artists[0]);
        } else {
          saveToHistory({
            id: `query-${q.toLowerCase()}`,
            name: q,
            role: 'Arama',
            avatar: null,
            verified: false,
            query: q
          });
        }
      }
    } catch (err) {
      console.error('Search error:', err);
    } finally {
      setLoading(false);
    }
  }, [searchTerm, topSearchQuery, setTopSearchQuery, saveToHistory]);

  // 1. URL'deki ?q= parametresini dinle ve arama başlat
  useEffect(() => {
    if (!qParam || !qParam.trim()) return;
    const q = qParam.trim();
    const t = setTimeout(() => {
      setSearchTerm(q);
      if (setTopSearchQuery) setTopSearchQuery(q);
      handleSearch(q);
    }, 0);
    return () => clearTimeout(t);
  }, [qParam, handleSearch, setTopSearchQuery]);

  // 2. Üst arama çubuğundan gelen değişiklikleri dinle ve arama başlat
  useEffect(() => {
    if (topSearchQuery === undefined) return;
    const t = setTimeout(() => {
      setSearchTerm(prev => {
        if (prev !== topSearchQuery) {
          if (!topSearchQuery.trim()) {
            setResults([]);
            setMatchedArtists([]);
            setSearched(false);
          } else if (topSearchQuery.trim().length >= 2 && topSearchQuery.trim().toLowerCase() !== lastQueryRef.current) {
            handleSearch(topSearchQuery.trim());
          }
          return topSearchQuery;
        }
        return prev;
      });
    }, 0);
    return () => clearTimeout(t);
  }, [topSearchQuery, handleSearch]);

  // Load history or fall back to the user's real listened artists
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        const saved = localStorage.getItem('nexus_search_history');
        if (saved) {
          const parsed = JSON.parse(saved);
          const cleaned = (parsed || []).filter(item => !isJunkUploader(item.name) && !isJunkUploader(item.query));
          setSearchHistory(cleaned);
          try { localStorage.setItem('nexus_search_history', JSON.stringify(cleaned)); } catch (e) {}
        } else {
          fetch('/api/music/recent')
            .then(res => res.json())
            .then(data => {
              const recent = data.recent || [];
              const userHistory = [];
              const seen = new Set();

              recent.forEach(r => {
                const authorKey = (r.author || '').toLowerCase().trim();
                if (authorKey && !seen.has(authorKey) && !isJunkUploader(authorKey)) {
                  seen.add(authorKey);
                  userHistory.push({
                    id: `hist-art-${r.id}`,
                    name: r.author,
                    role: 'Sanatçı',
                    avatar: r.thumbnail,
                    verified: true,
                    query: r.author
                  });
                }
              });

              setSearchHistory(userHistory.slice(0, 6));
            })
            .catch(() => {});
        }
      } catch (e) {}
    }, 0);
    return () => clearTimeout(t);
  }, []);

  const handleSelectArtist = (artist) => {
    const query = artist.query || artist.name;
    setSearchTerm(query);
    if (setTopSearchQuery) setTopSearchQuery(query);
    handleSearch(query);
  };

  const handlePlayArtistDirectly = (artist, e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    handleSelectArtist(artist);
  };

  const handlePlayAllResults = () => {
    if (results.length > 0) {
      playTrack(results[0], results, 0);
    }
  };

  const topArtist = matchedArtists[0] || (results[0] ? {
    id: `art-${results[0].author}`,
    name: results[0].author,
    avatar: results[0].thumbnail,
    role: 'Sanatçı',
    verified: true
  } : null);

  // Generate Spotify style "Karşınızda {Sanatçı}" cards
  const artistCuratedCards = topArtist ? [
    { title: `${topArtist.name} Radyosu`, sub: 'Spotify', img: topArtist.avatar, color: 'from-pink-600 to-rose-950' },
    { title: `This Is ${topArtist.name}`, sub: 'Spotify', img: topArtist.avatar, color: 'from-amber-600 to-orange-950' },
    { title: 'Yaz Ritmi', sub: 'Spotify', img: results[1]?.thumbnail || topArtist.avatar, color: 'from-red-600 to-amber-950' },
    { title: 'Rap Radyo', sub: 'Spotify', img: results[2]?.thumbnail || topArtist.avatar, color: 'from-blue-600 to-slate-950' },
    { title: 'Harekete Geç', sub: 'Spotify', img: results[3]?.thumbnail || topArtist.avatar, color: 'from-purple-600 to-indigo-950' },
    { title: 'Mekan', sub: 'Spotify', img: results[4]?.thumbnail || topArtist.avatar, color: 'from-emerald-600 to-teal-950' },
  ] : [];

  return (
    <div className="space-y-6 pb-12 select-none">
      {/* ─── 1. SPOTIFY KATEGORİ FİLTRE HAPLARI (Tümü, Şarkılar, Sanatçılar vb.) ─── */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1 sticky top-0 z-20 bg-[#121212]/90 backdrop-blur-md py-2 -mt-2">
        {SEARCH_TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-full px-4 py-1.5 text-xs font-bold transition-all duration-200 flex-shrink-0 ${
              activeTab === tab.id
                ? 'bg-white text-black shadow-lg scale-100'
                : 'bg-[#242424] text-white/90 hover:bg-[#2e2e2e]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ─── 2. ARAMA YAPILDIYSA SONUÇLAR ─── */}
      {searched && (searchTerm || results.length > 0) ? (
        <div className="space-y-8 animate-fadeIn">

          {/* Loading Skeleton */}
          {loading && (
            <div className="space-y-3">
              <div className="h-28 rounded-2xl bg-white/[0.03] animate-pulse" />
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
                {[1, 2, 3, 4, 5, 6].map(i => (
                  <div key={i} className="h-44 rounded-xl bg-white/[0.02] animate-pulse" />
                ))}
              </div>
            </div>
          )}

          {/* SPOTIFY TOP ARTIST SPOTLIGHT (Screenshot'taki En Üst UZI Kartı) */}
          {!loading && topArtist && (activeTab === 'all' || activeTab === 'artists') && (
            <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-white/[0.08] via-white/[0.04] to-transparent p-5 sm:p-6 border border-white/[0.08] hover:border-white/[0.14] transition-all">
              <div className="flex items-center justify-between gap-4">
                <div 
                  onClick={() => handleSelectArtist(topArtist)}
                  className="flex items-center gap-4 sm:gap-5 cursor-pointer group"
                >
                  <div className="relative h-20 w-20 sm:h-24 sm:w-24 rounded-full overflow-hidden border-2 border-white/10 shadow-2xl flex-shrink-0">
                    <MusicArtwork 
                      src={topArtist.avatar} 
                      alt={topArtist.name} 
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" 
                    />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight group-hover:underline">
                        {topArtist.name}
                      </h2>
                      {topArtist.verified && (
                        <CheckCircle2 className="h-5 w-5 fill-emerald-500 text-black flex-shrink-0" />
                      )}
                    </div>
                    <p className="text-xs font-bold text-white/50 uppercase tracking-wider mt-1">
                      {topArtist.role || 'Sanatçı'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    onClick={() => toggleFollowArtist?.(topArtist.name, topArtist.avatar)}
                    className={`px-4 sm:px-5 py-2 rounded-full text-xs font-bold border transition-all duration-200 ${
                      isArtistFollowed?.(topArtist.name)
                        ? 'border-emerald-500 bg-emerald-500/10 text-emerald-400'
                        : 'border-white/20 bg-transparent hover:border-white text-white hover:scale-105'
                    }`}
                  >
                    {isArtistFollowed?.(topArtist.name) ? 'Takip Ediliyor' : 'Takip Et'}
                  </button>

                  <button
                    onClick={handlePlayAllResults}
                    className="flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-full bg-[#1ed760] text-black shadow-2xl transition-all duration-300 hover:scale-105 active:scale-95 flex-shrink-0"
                    title={`${topArtist.name} Dinle`}
                  >
                    <Play className="ml-1 h-6 w-6 sm:h-7 sm:w-7 fill-black" />
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* SPOTIFY "KARŞINIZDA {SANATÇI}" YATAY KARTLAR SIRASI */}
          {!loading && topArtist && (activeTab === 'all' || activeTab === 'playlists' || activeTab === 'albums') && (
            <section>
              <div className="mb-3.5 flex items-center justify-between">
                <h2 className="text-lg sm:text-xl font-black tracking-tight text-white">
                  Karşınızda {topArtist.name}
                </h2>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
                {artistCuratedCards.map((card, idx) => (
                  <div
                    key={idx}
                    onClick={() => {
                      if (results[idx]) {
                        playTrack(results[idx], results, idx);
                      } else {
                        handlePlayAllResults();
                      }
                    }}
                    className="group relative flex flex-col rounded-xl bg-[#181818] hover:bg-[#282828] p-3 transition-all duration-200 cursor-pointer shadow-md"
                  >
                    <div className={`relative aspect-square w-full rounded-lg overflow-hidden bg-gradient-to-br ${card.color} mb-3 shadow-md`}>
                      <MusicArtwork
                        src={card.img}
                        alt={card.title}
                        className="h-full w-full object-cover mix-blend-overlay opacity-80 transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-black/20" />
                      
                      <div className="absolute bottom-2 left-2 right-2">
                        <span className="text-[11px] font-black leading-tight text-white drop-shadow block truncate">
                          {card.title}
                        </span>
                      </div>

                      {/* Hover Spotify Green Play Button */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (results[idx]) playTrack(results[idx], results, idx);
                          else handlePlayAllResults();
                        }}
                        className="absolute right-2 bottom-2 flex h-10 w-10 items-center justify-center rounded-full bg-[#1ed760] text-black shadow-2xl opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200 hover:scale-105"
                        title="Çal"
                      >
                        <Play className="ml-0.5 h-4 w-4 fill-black" />
                      </button>
                    </div>

                    <h3 className="truncate text-xs font-bold text-white mb-0.5 group-hover:underline">
                      {card.title}
                    </h3>
                    <p className="truncate text-[10px] text-white/50">
                      Oluşturan: {card.sub}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* SPOTIFY ŞARKILAR LİSTESİ */}
          {!loading && (activeTab === 'all' || activeTab === 'songs') && (
            <section>
              <div className="mb-3.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Disc3 className="h-4 w-4 text-emerald-400" />
                  <h2 className="text-lg sm:text-xl font-black tracking-tight text-white">
                    Şarkılar
                  </h2>
                  <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[9.5px] font-bold text-white/40">
                    {results.length}
                  </span>
                </div>

                {results.length > 0 && (
                  <button
                    onClick={handlePlayAllResults}
                    className="music-play-btn h-8 px-3.5 text-[10.5px] font-extrabold"
                  >
                    <Play className="mr-1.5 h-3 w-3 fill-current" />
                    Tümünü Çal
                  </button>
                )}
              </div>

              {results.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/[0.08] bg-white/[0.012] p-10 text-center">
                  <Disc3 className="mx-auto mb-3 h-10 w-10 text-white/20" />
                  <h3 className="text-sm font-bold text-white">Sonuç Bulunamadı</h3>
                  <p className="mt-1 text-[11.5px] text-white/40">
                    "{searchTerm}" için herhangi bir şarkı bulunamadı. Üst arama çubuğunu kullanarak başka bir şarkı veya sanatçı arayın.
                  </p>
                </div>
              ) : (
                <div className="rounded-2xl border border-white/[0.05] bg-white/[0.015] p-1.5">
                  {results.map((song, idx) => (
                    <SongRow
                      key={song.id || idx}
                      song={song}
                      index={idx}
                      allSongs={results}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

        </div>
      ) : (
        /* ─── 3. HENÜZ ARAMA YAPILMADIYSA: SPOTIFY "YAKINDAKİ ARAMALAR" & "KATEGORİLERE GÖZ AT" ─── */
        <div className="space-y-8 animate-fadeIn">
          
          {/* Yakındaki Aramalar */}
          {searchHistory.length > 0 && (
            <section className="max-w-4xl">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-white/40" />
                  <h2 className="text-sm font-extrabold tracking-tight text-white">
                    Yakındaki aramalar
                  </h2>
                </div>
                <button
                  onClick={() => {
                    setSearchHistory([]);
                    try { localStorage.removeItem('nexus_search_history'); } catch (e) {}
                  }}
                  className="text-[11px] font-bold text-white/40 transition-colors hover:text-white"
                >
                  Tümünü temizle
                </button>
              </div>

              <div className="rounded-2xl border border-white/[0.05] bg-white/[0.015] p-1.5">
                {searchHistory.map(item => (
                  <div
                    key={item.id}
                    onClick={() => handleSelectArtist(item)}
                    className="group flex cursor-pointer items-center justify-between gap-3 rounded-xl p-2 transition-colors hover:bg-white/[0.06]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="h-11 w-11 flex-shrink-0 overflow-hidden rounded-full border border-white/[0.08] bg-black/40">
                        <MusicArtwork
                          src={item.avatar}
                          alt={item.name}
                          className="h-full w-full rounded-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h4 className="truncate text-xs font-bold text-white/90 transition-colors group-hover:text-white">
                            {item.name}
                          </h4>
                          {item.verified && (
                            <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0 fill-emerald-500 text-black" />
                          )}
                        </div>
                        <p className="mt-0.5 text-[10px] font-medium text-white/40">
                          {item.role || 'Sanatçı'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={(e) => handlePlayArtistDirectly(item, e)}
                        className="music-play-btn flex h-8 w-8 flex-shrink-0 items-center justify-center opacity-0 transition-all duration-200 group-hover:opacity-100"
                        title={`${item.name} Çal`}
                      >
                        <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                      </button>

                      <button
                        onClick={(e) => removeFromHistory(item.id, e)}
                        className="rounded-full p-1.5 text-white/30 opacity-0 transition-all hover:bg-white/10 hover:text-white group-hover:opacity-100"
                        title="Geçmişten kaldır"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Kategorilere Göz At */}
          <section>
            <div className="mb-3.5 flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-emerald-400" />
              <h2 className="text-base sm:text-lg font-black tracking-tight text-white">
                Kategorilere Göz At
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {BROWSE_CATEGORIES.map(category => (
                <button
                  key={category.label}
                  onClick={() => {
                    setSearchTerm(category.query);
                    if (setTopSearchQuery) setTopSearchQuery(category.query);
                    handleSearch(category.query);
                  }}
                  className={`group relative aspect-[16/10] overflow-hidden rounded-xl bg-gradient-to-br ${category.gradient} p-4 text-left shadow-lg transition-transform duration-300 hover:scale-[1.02]`}
                >
                  <div className="pointer-events-none absolute inset-0 bg-black/10 transition-colors group-hover:bg-black/0" />
                  <div className="pointer-events-none absolute -bottom-6 -right-6 h-24 w-24 rotate-[25deg] rounded-lg bg-white/15 transition-transform duration-500 group-hover:rotate-[15deg] group-hover:scale-110" />

                  <span className="relative z-10 block text-sm font-black leading-tight tracking-tight text-white drop-shadow-sm sm:text-base">
                    {category.label}
                  </span>
                  <span className="relative z-10 mt-1.5 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white/75">
                    Dinle
                    <Play className="h-2.5 w-2.5 fill-current" />
                  </span>
                </button>
              ))}
            </div>
          </section>

        </div>
      )}
    </div>
  );
}

export default function MusicSearchPage() {
  return (
    <Suspense fallback={
      <div className="flex h-64 items-center justify-center text-white/40">
        <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
      </div>
    }>
      <SearchContent />
    </Suspense>
  );
}
