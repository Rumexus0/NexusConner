/**
 * MusicHandler — FredBoat / Lavalink Benzeri Özel Müzik Motoru
 * 
 * discord-player kullanmaz.
 * Doğrudan Discord Voice API'ye bağlanır, şarkıyı indirir,
 * FFmpeg ile PCM/Opus'a çevirir ve gerçek zamanlı olarak stream eder.
 * 
 * Desteklenen kaynaklar: YouTube, SoundCloud, Spotify (YouTube üzerinden)
 */

import {
    joinVoiceChannel,
    createAudioPlayer,
    createAudioResource,
    AudioPlayerStatus,
    VoiceConnectionStatus,
    entersState,
    NoSubscriberBehavior,
    getVoiceConnection,
    StreamType,
    demuxProbe
} from '@discordjs/voice';
import EMOJIS = require('../utils/emojis');
import playDl = require('play-dl');
import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, ComponentType, MessageFlags } from 'discord.js';
import * as pgDb from './pgClient';

class MusicQueue {
    guildId!: any;
    tracks!: any;
    current!: any;
    connection!: any;
    audioPlayer!: any;
    currentProcesses!: any;
    currentProcess!: any;
    loop!: any;
    loopQueue!: any;
    textChannel!: any;
    isPlaying!: any;
    _destroyed!: any;
    _isHandlingEnd!: any;
    _isPreparingTrack!: any;
    playlistOwner!: any;
    currentPlaylistName!: any;
    voiceChannel!: any;
    voiceChannelId!: any;
    _trackStartTime!: any;
    _pausedStartTime!: any;
    _totalPausedMs!: any;
    client!: any;
    queues!: any;
    constructor(guildId: any) {
        this.guildId = guildId;
        this.tracks = [];
        this.current = null;
        this.connection = null;
        this.audioPlayer = null;
        this.currentProcesses = [];
        this.currentProcess = null;
        this.loop = false;        // Tek şarkı tekrar
        this.loopQueue = false;   // Sıra tekrar
        this.textChannel = null;
        this.isPlaying = false;
        this._destroyed = false;
        this._isHandlingEnd = false;
        this._isPreparingTrack = false;
        this.playlistOwner = null;
        this.currentPlaylistName = null;
        this.voiceChannel = null;
        this.voiceChannelId = null;
        this._trackStartTime = null;
        this._pausedStartTime = null;
        this._totalPausedMs = 0;
    }

    killProcess() {
        if (Array.isArray(this.currentProcesses)) {
            for (const p of this.currentProcesses) {
                try {
                    p.stdin?.destroy();
                    p.stdout?.destroy();
                    p.stderr?.destroy();
                    p.kill('SIGKILL');
                } catch (e: any) {}
            }
            this.currentProcesses = [];
        }
        if (this.currentProcess) {
            try {
                this.currentProcess.stdin?.destroy();
                this.currentProcess.stdout?.destroy();
                this.currentProcess.stderr?.destroy();
                this.currentProcess.kill('SIGKILL');
            } catch (e: any) {}
            this.currentProcess = null;
        }
    }
}

class MusicHandler {
    client!: any;
    queues!: any;
    constructor(client: any) {
        this.client = client;
        /** @type {Map<string, MusicQueue>} */
        this.queues = new Map();
    }

    async initialize() {
        try {
            const clientId = await playDl.getFreeClientID();
            await playDl.setToken({ soundcloud: { client_id: clientId } });
            console.log('🎵 SoundCloud bağlantısı sağlandı!');
        } catch (e: any) {
            console.error('🎵 SoundCloud auth hatası:', e.message);
        }

        console.log('🎵 MusicHandler (Özel Motor) başlatıldı!');
        console.log('🎵 Desteklenen: YouTube, SoundCloud, Spotify');
        return true;
    }

    // ——————————————————————————————————————————————
    //  VOICE CHANNEL STATUS (Ses Kanalı Durumu)
    // ——————————————————————————————————————————————

    /**
     * Ses kanalının durumunu günceller (şarkı adı veya boş string)
     * Discord Voice Channel Status API kullanır.
     * Hata oluşursa sessizce devam eder (izin yoksa müzik kesilmez).
     */
    async _updateVoiceChannelStatus(queue: any, status: any) {
        try {
            const channelId = queue?.voiceChannelId || queue?.voiceChannel?.id || queue?.connection?.joinConfig?.channelId;
            if (!channelId) return;

            const text = (status || '').trim().slice(0, 500);

            // 1. discord.js channel.setStatus() ile dene
            const channel = queue.voiceChannel || this.client.channels.cache.get(channelId);
            if (channel && typeof channel.setStatus === 'function') {
                await channel.setStatus(text).catch(() => {});
                return;
            }

            // 2. REST API fallback
            if (this.client?.rest) {
                await this.client.rest.put(`/channels/${channelId}/voice-status`, {
                    body: { status: text }
                }).catch(() => {});
            }
        } catch (e: any) {
            // Sessizce devam et — izin yoksa müzik kesilmemeli
        }
    }

    // ——————————————————————————————————————————————
    //  ANA FONKSİYONLAR
    // ——————————————————————————————————————————————

    /**
     * Şarkı arar (YouTube / SoundCloud / Spotify)
     * @returns {Promise<Array>} Bulunan şarkılar
     */
    async search(query: any, limit = 5): Promise<any> {
        try {
            const rawQuery = String(query || '').trim();
            if (!rawQuery) return [];

            const isUrl = rawQuery.includes('http://') || rawQuery.includes('https://') || rawQuery.includes('spotify.com') || rawQuery.includes('soundcloud.com') || rawQuery.includes('youtu');

            const cleanQuery = isUrl
                ? rawQuery
                : rawQuery
                    .replace(/[:;]-?[\)\(\[\]DdPpOo\|3><\/\\}{]+/g, ' ')
                    .replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, ' ')
                    .replace(/\s+/g, ' ')
                    .trim();
            if (!cleanQuery) return [];

            // 1. SPOTIFY LİNKLERİ
            if (cleanQuery.includes('spotify.com')) {
                const spEmbed = await this.parseSpotifyEmbed(cleanQuery);
                if (spEmbed && spEmbed.tracks && spEmbed.tracks.length > 0) {
                    if (cleanQuery.includes('/track/') || spEmbed.tracks.length === 1) {
                        const first = spEmbed.tracks[0];
                        const searchTarget = `${first.title} ${first.author || ''}`;
                        const ytSearch: any = await this.search(searchTarget, 1);
                        if (ytSearch && ytSearch.length > 0) {
                            const v: any = ytSearch[0];
                            return [{
                                title: first.title,
                                author: first.author,
                                duration: v.duration,
                                durationMs: v.durationMs,
                                url: v.url,
                                thumbnail: first.thumbnail || v.thumbnail || null,
                                source: 'spotify',
                                isPlaylist: false
                            }];
                        }
                    } else {
                        // Playlist / Album
                        return spEmbed.tracks.map(t => ({
                            title: t.title,
                            author: t.author,
                            duration: t.duration,
                            durationMs: t.durationMs,
                            url: null,
                            query: `${t.title} ${t.author}`,
                            thumbnail: t.thumbnail,
                            source: 'spotify',
                            isPlaylist: true
                        }));
                    }
                }
            }

            // 2. YOUTUBE VİDEO & PLAYLİST LİNKİ KESİN TESPİTİ
            // Tüm YouTube link varyasyonları: watch?v=, youtu.be, shorts, music.youtube, m.youtube, ?si=, &t= vb.
            const ytVideoRegex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/i;
            const ytVideoMatch = cleanQuery.match(ytVideoRegex);

            const ytPlaylistRegex = /[?&]list=([a-zA-Z0-9_-]{12,})/i;
            const ytPlaylistMatch = cleanQuery.match(ytPlaylistRegex);

            // Playlist linki kontrolü (Mix/RD değilse)
            if (ytPlaylistMatch && (!cleanQuery.includes('watch?v=') || cleanQuery.includes('&list='))) {
                const playlistId = ytPlaylistMatch[1];
                if (!playlistId.startsWith('RD')) {
                    try {
                        const playlist = await playDl.playlist_info(cleanQuery, { incomplete: true });
                        const videos = await playlist.all_videos();
                        if (videos && videos.length > 0) {
                            return videos.map((v: any) => ({
                                title: v.title,
                                author: v.channel?.name || 'Bilinmiyor',
                                duration: this._formatDuration(v.durationInSec),
                                durationMs: (v.durationInSec || 0) * 1000,
                                url: v.url,
                                thumbnail: v.thumbnails?.[0]?.url || null,
                                source: 'youtube',
                                isPlaylist: true
                            }));
                        }
                    } catch (plErr: any) {
                        try {
                            const ytSearch: any = require('yt-search');
                            const plResult = await ytSearch({ listId: playlistId });
                            if (plResult && plResult.videos && plResult.videos.length > 0) {
                                return plResult.videos.map((v: any) => ({
                                    title: v.title,
                                    author: v.author?.name || 'Bilinmiyor',
                                    duration: v.timestamp || 'Canlı',
                                    durationMs: (v.seconds || 0) * 1000,
                                    url: `https://www.youtube.com/watch?v=${v.videoId}`,
                                    thumbnail: v.thumbnail || null,
                                    source: 'youtube',
                                    isPlaylist: true
                                }));
                            }
                        } catch (e2: any) {}
                    }
                }
            }

            // Doğrudan YouTube Video Linki -> Kesinlikle o videoyu getir (asla farklı şarkı çalmaz)
            if (ytVideoMatch) {
                const videoId = ytVideoMatch[1];
                const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;
                
                // 1. yt-search ile videoId doğrudan çek (Hızlı ~100ms)
                try {
                    const ytSearch: any = require('yt-search');
                    const videoInfo = await ytSearch({ videoId });
                    if (videoInfo && videoInfo.title) {
                        return [{
                            title: videoInfo.title,
                            author: videoInfo.author?.name || 'Bilinmiyor',
                            duration: videoInfo.timestamp || this._formatDuration(videoInfo.seconds),
                            durationMs: (videoInfo.seconds || 0) * 1000,
                            url: canonicalUrl,
                            thumbnail: videoInfo.thumbnail || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
                            source: 'youtube',
                            isPlaylist: false
                        }];
                    }
                } catch (e: any) {}

                // 2. playDl ile video_basic_info çek
                try {
                    const info: any = await playDl.video_basic_info(canonicalUrl);
                    if (info && info.video_details) {
                        return [{
                            title: info.video_details.title,
                            author: info.video_details.channel?.name || 'Bilinmiyor',
                            duration: this._formatDuration(info.video_details.durationInSec),
                            durationMs: (info.video_details.durationInSec || 0) * 1000,
                            url: canonicalUrl,
                            thumbnail: info.video_details.thumbnails?.[0]?.url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
                            source: 'youtube',
                            isPlaylist: false
                        }];
                    }
                } catch (e: any) {}

                // 3. Doğrudan video URL'si döndür
                return [{
                    title: 'YouTube Şarkısı',
                    author: 'YouTube',
                    duration: 'Canlı',
                    durationMs: 0,
                    url: canonicalUrl,
                    thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
                    source: 'youtube',
                    isPlaylist: false
                }];
            }

            // 3. SOUNDCLOUD LİNKLERİ (Tek Şarkı & Playlist / Set)
            if (cleanQuery.includes('soundcloud.com') || cleanQuery.includes('on.soundcloud.com')) {
                try {
                    const scData: any = await playDl.soundcloud(cleanQuery);
                    if (scData) {
                        if (scData.type === 'playlist' && scData.tracks && scData.tracks.length > 0) {
                            return scData.tracks.map((t: any) => ({
                                title: t.name || 'SoundCloud Şarkısı',
                                author: t.user?.name || scData.user?.name || 'SoundCloud',
                                duration: this._formatDuration(t.durationInSec || Math.floor((t.durationInMs || 0) / 1000)),
                                durationMs: (t.durationInSec ? t.durationInSec * 1000 : t.durationInMs) || 0,
                                url: t.url || cleanQuery,
                                thumbnail: t.thumbnail || scData.thumbnail || null,
                                source: 'soundcloud',
                                isPlaylist: true
                            }));
                        } else {
                            // Tek SoundCloud Şarkısı
                            return [{
                                title: scData.name || 'SoundCloud Şarkısı',
                                author: scData.user?.name || 'SoundCloud',
                                duration: this._formatDuration(scData.durationInSec || Math.floor((scData.durationInMs || 0) / 1000)),
                                durationMs: (scData.durationInSec ? scData.durationInSec * 1000 : scData.durationInMs) || 0,
                                url: scData.url || cleanQuery,
                                thumbnail: scData.thumbnail || null,
                                source: 'soundcloud',
                                isPlaylist: false
                            }];
                        }
                    }
                } catch (scErr: any) {
                    try {
                        const results: any = await playDl.search(cleanQuery, { source: { soundcloud: 'tracks' }, limit: 1 });
                        if (results && results.length > 0) {
                            return results.map((r: any) => ({
                                title: r.name,
                                author: r.publisher?.name || r.user?.name || 'SoundCloud',
                                duration: this._formatDuration(Math.floor((r.durationInMs || 0) / 1000)),
                                durationMs: r.durationInMs || 0,
                                url: r.url,
                                thumbnail: r.thumbnail || null,
                                source: 'soundcloud',
                                isPlaylist: false
                            }));
                        }
                    } catch (scErr2: any) {}
                }
            }

            // 4. KELİME ARAMASI (METİN ARAMASI)
            // 4.1. Sanatçı Arama Kontrolü: Eğer sorgu doğrudan bir sanatçı ise, sanatçının popüler hitlerini ve resmi şarkılarını getir
            const detectedArtist = await this._detectArtist(cleanQuery);
            if (detectedArtist) {
                try {
                    const artistTracks = [];
                    // Deezer Artist Top Tracks çek (Sanatçının resmi popüler hitleri)
                    try {
                        const topRes = await fetch(`https://api.deezer.com/artist/${detectedArtist.id}/top?limit=15`, {
                            signal: AbortSignal.timeout(3000)
                        });
                        if (topRes.ok) {
                            const topData: any = await topRes.json();
                            const rawList = topData.data || [];
                            for (const t of rawList) {
                                const durSec = t.duration || 0;
                                artistTracks.push({
                                    title: t.title,
                                    author: t.artist?.name || detectedArtist.name,
                                    duration: this._formatDuration(durSec),
                                    durationMs: durSec * 1000,
                                    url: null,
                                    query: `${t.title} ${detectedArtist.name}`.trim(),
                                    thumbnail: t.album?.cover_xl || t.album?.cover_big || detectedArtist.picture || null,
                                    source: 'spotify',
                                    isPlaylist: false
                                });
                            }
                        }
                    } catch (e: any) {}

                    // Ayrıca YouTube üzerinden sanatçının resmi şarkılarını ara
                    try {
                        const ytSearch: any = require('yt-search');
                        const ytRes = await ytSearch(`${detectedArtist.name} şarkıları`);
                        if (ytRes && ytRes.videos && ytRes.videos.length > 0) {
                            const validVideos = ytRes.videos.filter((v: any) => v && v.videoId && !v.videoId.startsWith('UC') && (v.seconds > 0 || v.timestamp));
                            for (const v of validVideos.slice(0, 10)) {
                                const rawTitle = v.title;
                                const safeTitle = typeof rawTitle === 'string' ? rawTitle : (rawTitle?.name || rawTitle?.text || String(rawTitle || ''));
                                artistTracks.push({
                                    title: safeTitle,
                                    author: typeof v.author === 'string' ? v.author : (v.author?.name || detectedArtist.name),
                                    duration: v.timestamp || 'Canlı',
                                    durationMs: (v.seconds || 0) * 1000,
                                    url: `https://www.youtube.com/watch?v=${v.videoId}`,
                                    thumbnail: v.thumbnail || `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`,
                                    views: v.views || 0,
                                    source: 'youtube',
                                    isPlaylist: false
                                });
                            }
                        }
                    } catch (e: any) {}

                    if (artistTracks.length > 0) {
                        const ranked = this._rankAudioTracks(artistTracks, cleanQuery, detectedArtist.name);
                        // Sanatçıyla alakasız (başka bir şarkıcının söylediği) parçaları tamamen filtrele
                        const filtered = ranked.filter((t: any) => {
                            const authorLower = (t.author || '').toLowerCase();
                            const titleLower = (t.title || '').toLowerCase();
                            const artistLower = detectedArtist.name.toLowerCase();
                            return authorLower.includes(artistLower) || titleLower.includes(artistLower) || t.source === 'spotify';
                        });

                        const finalResults = (filtered.length >= limit ? filtered : ranked).slice(0, limit);
                        if (finalResults.length > 0) {
                            return finalResults;
                        }
                    }
                } catch (artistErr: any) {
                    console.error('Sanatçı arama hatası:', artistErr.message);
                }
            }

            // 1. Öncelikli Arama Yöntemi: yt-search — Son Derece Hızlı (~100ms), Doğrudan HTTP & Kararlı
            try {
                const ytSearch: any = require('yt-search');
                const r = await ytSearch(cleanQuery);
                if (r && r.videos && r.videos.length > 0) {
                    const validVideos = r.videos.filter((v: any) => v && v.videoId && !v.videoId.startsWith('UC') && (v.seconds > 0 || v.timestamp));
                    if (validVideos.length > 0) {
                        const mapped = validVideos.map((v: any) => {
                            const rawTitle = v.title;
                            const safeTitle = typeof rawTitle === 'string' ? rawTitle : (rawTitle?.name || rawTitle?.text || String(rawTitle || 'Bilinmeyen Şarkı'));
                            return {
                                title: safeTitle,
                                author: typeof v.author === 'string' ? v.author : (v.author?.name || 'Bilinmiyor'),
                                duration: v.timestamp || 'Canlı',
                                durationMs: (v.seconds || 0) * 1000,
                                url: `https://www.youtube.com/watch?v=${v.videoId}`,
                                thumbnail: v.thumbnail || `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`,
                                views: v.views || 0,
                                source: 'youtube',
                                isPlaylist: false
                            };
                        });
                        return this._rankAudioTracks(mapped, cleanQuery).slice(0, limit);
                    }
                }
            } catch (ytSearchErr: any) {}

            // 2. Arama Yöntemi: play-dl
            try {
                const results: any = await playDl.search(cleanQuery, { limit: Math.max(limit, 8), source: { youtube: 'video' } });
                if (results && results.length > 0) {
                    const validVideos = results.filter((v: any) => v && v.type === 'video' && v.id && !v.id.startsWith('UC') && /^[a-zA-Z0-9_-]{11}$/.test(v.id));
                    if (validVideos.length > 0) {
                        const mapped = validVideos.map((v: any) => ({
                            title: typeof v.title === 'string' ? v.title : (v.title?.name || String(v.title || '')),
                            author: v.channel?.name || 'Bilinmiyor',
                            duration: this._formatDuration(v.durationInSec),
                            durationMs: (v.durationInSec || 0) * 1000,
                            url: v.url,
                            thumbnail: v.thumbnails?.[0]?.url || null,
                            source: 'youtube',
                            isPlaylist: false
                        }));
                        return this._rankAudioTracks(mapped, cleanQuery).slice(0, limit);
                    }
                }
            } catch (ytError: any) {}

            // 3. Yedek Arama Yöntemi: yt-dlp (flat-playlist)
            try {
                const safeQuery = cleanQuery.replace(/[^\p{L}\p{N}\s\-_.]/gu, ' ').trim();
                if (!safeQuery) return [];
                const { exec } = require('youtube-dl-exec');
                const output = await exec(`ytsearch${Math.max(limit * 2, 12)}:${safeQuery}`, {
                    dumpSingleJson: true,
                    flatPlaylist: true,
                    noWarnings: true,
                    quiet: true,
                    defaultSearch: 'ytsearch'
                });
                const json = JSON.parse(output.stdout);
                const entries = json.entries || (json.title ? [json] : []);
                if (entries && entries.length > 0) {
                    const validVideos = entries.filter((e: any) => {
                        if (!e) return false;
                        if (e.ie_key === 'YoutubeTab' || e.ie_key === 'YoutubeChannel') return false;
                        if (e.id && e.id.startsWith('UC') && e.id.length > 15) return false;
                        if (e.url && (e.url.includes('/channel/') || e.url.includes('/@') || e.url.includes('/user/'))) return false;
                        const is11CharId = e.id && /^[a-zA-Z0-9_-]{11}$/.test(e.id);
                        const isWatchUrl = e.url && (e.url.includes('watch?v=') || e.url.includes('youtu.be/'));
                        return is11CharId || isWatchUrl;
                    });

                    if (validVideos.length > 0) {
                        const mapped = validVideos.map((e: any) => {
                            const is11CharId = e.id && /^[a-zA-Z0-9_-]{11}$/.test(e.id);
                            const videoId = is11CharId ? e.id : e.url;
                            const videoUrl = (videoId && videoId.startsWith('http')) ? videoId : `https://www.youtube.com/watch?v=${videoId}`;
                            const sec = typeof e.duration === 'number' ? e.duration : 0;
                            return {
                                title: e.title || 'Bilinmeyen Şarkı',
                                author: e.uploader || e.channel || 'Bilinmiyor',
                                duration: sec > 0 ? this._formatDuration(sec) : 'Canlı',
                                durationMs: sec * 1000,
                                url: videoUrl,
                                thumbnail: e.thumbnails?.[0]?.url || `https://i.ytimg.com/vi/${is11CharId ? e.id : 'default'}/hqdefault.jpg`,
                                source: 'youtube',
                                isPlaylist: false
                            };
                        });
                        return this._rankAudioTracks(mapped, cleanQuery).slice(0, limit);
                    }
                }
            } catch (ytdlpErr: any) {
                console.error('🎵 [Müzik] Tüm arama yöntemleri başarısız:', ytdlpErr.message);
                return [];
            }

        } catch (error: any) {
            console.error('🎵 [Müzik] Arama hatası:', error.message);
            return [];
        }
    }

    /**
     * Aranan sorgunun bir sanatçı adı olup olmadığını tespit eder
     * @param {string} query 
     * @returns {Promise<{ id: number, name: string, picture: string|null, tracklist: string|null }|null>}
     */
    async _detectArtist(query: any) {
        try {
            const cleanQ = String(query || '').trim().toLowerCase();
            if (!cleanQ || cleanQ.length < 2) return null;
            if (cleanQ.includes('http') || cleanQ.includes('/') || cleanQ.includes('.')) return null;

            const res = await fetch(`https://api.deezer.com/search/artist?q=${encodeURIComponent(cleanQ)}&limit=3`, {
                signal: AbortSignal.timeout(2500)
            });
            if (!res.ok) return null;
            const data: any = await res.json();
            const artists = data.data || [];
            if (artists.length === 0) return null;

            const normCleanQ = cleanQ.replace(/[^a-z0-9ğüşıöç]/gi, '').toLowerCase();

            for (const a of artists) {
                const aName = (a.name || '').toLowerCase().trim();
                const normAName = aName.replace(/[^a-z0-9ğüşıöç]/gi, '').toLowerCase();

                if (normAName === normCleanQ || aName === cleanQ) {
                    return {
                        id: a.id,
                        name: a.name,
                        picture: a.picture_xl || a.picture_big || a.picture_medium || null,
                        tracklist: a.tracklist || null
                    };
                }
            }

            const first = artists[0];
            const firstNorm = (first.name || '').toLowerCase().replace(/[^a-z0-9ğüşıöç]/gi, '');
            if (firstNorm === normCleanQ || (first.nb_fan > 500 && (firstNorm.startsWith(normCleanQ) || normCleanQ.startsWith(firstNorm)))) {
                return {
                    id: first.id,
                    name: first.name,
                    picture: first.picture_xl || first.picture_big || first.picture_medium || null,
                    tracklist: first.tracklist || null
                };
            }

            return null;
        } catch (e: any) {
            return null;
        }
    }

    /**
     * Çoklu Platform Arama Motoru (Spotify, YouTube, SoundCloud)
     * Verilen sorguyu eş zamanlı olarak 3 platformda arar ve her platform için 5'er adet sonuç döndürür.
     * @param {string} query - Şarkı arama sorgusu
     * @param {number} limit - Platform başına sonuç sayısı (Varsayılan: 5)
     * @returns {Promise<{ spotify: Object|null, youtube: Object|null, soundcloud: Object|null, spotifyResults: Array, youtubeResults: Array, soundcloudResults: Array, all: Array }>}
     */
    async searchMultiPlatform(query: any, limit = 5) {
        if (!query || typeof query !== 'string') {
            return {
                spotify: null,
                youtube: null,
                soundcloud: null,
                spotifyResults: [],
                youtubeResults: [],
                soundcloudResults: [],
                all: []
            };
        }

        const rawQ = query.trim();
        const isUrl = rawQ.includes('http://') || rawQ.includes('https://') || rawQ.includes('spotify.com') || rawQ.includes('soundcloud.com') || rawQ.includes('youtu');
        const cleanQ = isUrl
            ? rawQ
            : rawQ
                .replace(/[:;]-?[\)\(\[\]DdPpOo\|3><\/\\}{]+/g, ' ')
                .replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, ' ')
                .replace(/\s+/g, ' ')
                .trim();

        // 3 platformu eş zamanlı (paralel) ara
        const [ytRes, spRes, scRes] = await Promise.allSettled([
            // 1. YouTube Arama (5 Sonuç)
            (async () => {
                const results: any = await this.search(cleanQ, limit);
                if (results && results.length > 0) {
                    return results.slice(0, limit).map((top: any) => ({
                        title: top.title,
                        author: top.author || 'Bilinmiyor',
                        duration: top.duration || 'Canlı',
                        durationMs: top.durationMs || 0,
                        url: top.url,
                        thumbnail: top.thumbnail || null,
                        source: 'youtube',
                        platform: 'YouTube'
                    }));
                }
                return [];
            })(),

            // 2. Spotify Arama (Deezer & iTunes API - 5 Sonuç)
            (async () => {
                const spTracks = [];

                // Deezer API Arama
                try {
                    const detectedArtist = await this._detectArtist(cleanQ);
                    if (detectedArtist) {
                        const topRes = await fetch(`https://api.deezer.com/artist/${detectedArtist.id}/top?limit=${limit * 2}`, {
                            signal: AbortSignal.timeout(3500)
                        });
                        if (topRes.ok) {
                            const data: any = await topRes.json();
                            const tracks = data.data || [];
                            for (const t of tracks) {
                                const durSec = t.duration || 0;
                                spTracks.push({
                                    title: t.title,
                                    author: t.artist?.name || detectedArtist.name,
                                    duration: this._formatDuration(durSec),
                                    durationMs: durSec * 1000,
                                    url: null,
                                    query: `${t.title} ${detectedArtist.name}`.trim(),
                                    thumbnail: t.album?.cover_xl || t.album?.cover_big || t.album?.cover_medium || null,
                                    source: 'spotify',
                                    platform: 'Spotify'
                                });
                                if (spTracks.length >= limit) break;
                            }
                        }
                    }

                    if (spTracks.length < limit) {
                        const res = await fetch(`https://api.deezer.com/search?q=${encodeURIComponent(cleanQ)}&limit=${limit * 2}`, {
                            signal: AbortSignal.timeout(3500)
                        });
                        if (res.ok) {
                            const data: any = await res.json();
                            const tracks = data.data || [];
                            for (const t of tracks) {
                                const durSec = t.duration || 0;
                                const isDuplicate = spTracks.some(e => e.title.toLowerCase() === t.title.toLowerCase());
                                if (!isDuplicate) {
                                    spTracks.push({
                                        title: t.title,
                                        author: t.artist?.name || 'Bilinmiyor',
                                        duration: this._formatDuration(durSec),
                                        durationMs: durSec * 1000,
                                        url: null,
                                        query: `${t.title} ${t.artist?.name || ''}`.trim(),
                                        thumbnail: t.album?.cover_xl || t.album?.cover_big || t.album?.cover_medium || null,
                                        source: 'spotify',
                                        platform: 'Spotify'
                                    });
                                    if (spTracks.length >= limit) break;
                                }
                            }
                        }
                    }
                } catch (e: any) {}

                // Yedek / Tamamlayıcı: iTunes API Arama
                if (spTracks.length < limit) {
                    try {
                        const res = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(cleanQ)}&entity=song&limit=${limit * 2}`, {
                            signal: AbortSignal.timeout(3500)
                        });
                        if (res.ok) {
                            const data: any = await res.json();
                            const results = data.results || [];
                            for (const t of results) {
                                const durSec = Math.floor((t.trackTimeMillis || 0) / 1000);
                                const isDuplicate = spTracks.some(existing => 
                                    existing.title.toLowerCase() === t.trackName.toLowerCase()
                                );
                                if (!isDuplicate) {
                                    spTracks.push({
                                        title: t.trackName,
                                        author: t.artistName || 'Bilinmiyor',
                                        duration: this._formatDuration(durSec),
                                        durationMs: (t.trackTimeMillis || 0),
                                        url: null,
                                        query: `${t.trackName} ${t.artistName || ''}`.trim(),
                                        thumbnail: t.artworkUrl100 ? t.artworkUrl100.replace('100x100bb', '600x600bb') : null,
                                        source: 'spotify',
                                        platform: 'Spotify'
                                    });
                                    if (spTracks.length >= limit) break;
                                }
                            }
                        }
                    } catch (e: any) {}
                }

                return spTracks;
            })(),

            // 3. SoundCloud Arama (play-dl & scsearch - 5 Sonuç)
            (async () => {
                const scTracks = [];

                try {
                    const clientId = await playDl.getFreeClientID().catch(() => null);
                    if (clientId) {
                        await playDl.setToken({ soundcloud: { client_id: clientId } }).catch(() => {});
                    }
                    const scResults = await playDl.search(cleanQ, { source: { soundcloud: 'tracks' }, limit: limit * 2 }).catch(() => []);
                    if (scResults && scResults.length > 0) {
                        for (const t of scResults) {
                            const durSec = t.durationInSec || Math.floor((t.durationInMs || 0) / 1000);
                            scTracks.push({
                                title: t.name,
                                author: t.user?.name || t.publisher?.name || 'Bilinmiyor',
                                duration: this._formatDuration(durSec),
                                durationMs: durSec * 1000,
                                url: t.url,
                                thumbnail: t.thumbnail || null,
                                source: 'soundcloud',
                                platform: 'SoundCloud'
                            });
                            if (scTracks.length >= limit) break;
                        }
                    }
                } catch (e: any) {}

                // Yedek: yt-dlp scsearch
                if (scTracks.length < limit) {
                    try {
                        const safeScQuery = cleanQ.replace(/[^\p{L}\p{N}\s\-_.]/gu, ' ').trim();
                        if (safeScQuery) {
                            const { exec } = require('youtube-dl-exec');
                            const out = await exec(`scsearch${limit * 2}:${safeScQuery}`, { dumpSingleJson: true, flatPlaylist: true, quiet: true });
                            const json = JSON.parse(out.stdout);
                            const entries = json.entries || (json.title ? [json] : []);
                            for (const e of entries) {
                            const sec = Math.floor(e.duration || 0);
                            const isDuplicate = scTracks.some(existing => 
                                existing.title.toLowerCase() === (e.title || '').toLowerCase()
                            );
                            if (!isDuplicate) {
                                scTracks.push({
                                    title: e.title || 'SoundCloud Track',
                                    author: e.uploader || 'Bilinmiyor',
                                    duration: sec > 0 ? this._formatDuration(sec) : 'Canlı',
                                    durationMs: sec * 1000,
                                    url: e.url,
                                    thumbnail: e.thumbnail || null,
                                    source: 'soundcloud',
                                    platform: 'SoundCloud'
                                });
                                if (scTracks.length >= limit) break;
                            }
                        }
                        }
                    } catch (e: any) {}
                }

                return scTracks;
            })()
        ]);

        const youtubeResults = ytRes.status === 'fulfilled' ? (ytRes.value || []) : [];
        const spotifyResults = spRes.status === 'fulfilled' ? (spRes.value || []) : [];
        const soundcloudResults = scRes.status === 'fulfilled' ? (scRes.value || []) : [];

        const spotify = spotifyResults[0] || null;
        const youtube = youtubeResults[0] || null;
        const soundcloud = soundcloudResults[0] || null;

        const all = [...spotifyResults, ...youtubeResults, ...soundcloudResults];

        return {
            spotify,
            youtube,
            soundcloud,
            spotifyResults,
            youtubeResults,
            soundcloudResults,
            all
        };
    }

    /**
     * Stüdyo kalitesindeki ses kayıtlarını, Topic ve Audio parçalarını kliplerin önünde önceliklendirir
     * Sanatçı aramalarında aranan sanatçıyı ve onun şarkılarını üstte tutar; aynı isimli alakasız şarkıları eler.
     * @param {Array} tracks
     * @param {string} query
     * @param {string|null} detectedArtistName
     */
    _rankAudioTracks(tracks: any, query: any, detectedArtistName: any = null) {
        if (!Array.isArray(tracks) || tracks.length <= 1) return tracks;
        const cleanQ = String(query || '')
            .toLowerCase()
            .replace(/[:;]-?[\)\(\[\]DdPpOo\|3><\/\\}{]+/g, ' ')
            .replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, ' ')
            .replace(/\s+/g, ' ')
            .trim();
        const qWords = cleanQ.split(/\s+/).filter(w => w.length > 1);

        const artistTarget = detectedArtistName ? detectedArtistName.toLowerCase().trim() : null;
        const hasAuthorMatchingQuery = tracks.some(t => {
            const a = (t.author || '').toLowerCase();
            return a === cleanQ || a.includes(cleanQ) || (artistTarget && a.includes(artistTarget));
        });

        const isArtistSearch = !!artistTarget || hasAuthorMatchingQuery;
        const targetArtist = artistTarget || cleanQ;

        const cleanTrackMetadata = (str: any) => {
            return str
                .replace(/\[\s*(?:(?:official|resmi|music|video|audio|clip|visualizer|lyric\s*video|klip|canli|live|hd|hq|4k|8k|karaoke|remastered?|acoustic|akustik|slowed|reverb|speed\s*up|sped\s*up|nightcore|8d\s*audio|dance\s*video|special\s*dance\s*video|remix|mix)\s*[-+/&|,]?\s*)+\]/gi, '')
                .replace(/\(\s*(?:(?:official|resmi|music|video|audio|clip|visualizer|lyric\s*video|klip|canli|live|hd|hq|4k|8k|karaoke|remastered?|acoustic|akustik|slowed|reverb|speed\s*up|sped\s*up|nightcore|8d\s*audio|dance\s*video|special\s*dance\s*video|remix|mix)\s*[-+/&|,]?\s*)+\)/gi, '')
                .replace(/(?:\(|\[|\s)-(?:ft\.?|feat\.?|featuring|with)\s+.*?(?:\)|\]|$)/gi, '')
                .replace(/\b(?:ft\.?|feat\.?|featuring|with)\s+.*$/gi, '')
                .replace(/\|\s*(?:Official|4K|HD|HQ|202\d|Special|Dance).*$/gi, '')
                .replace(/\s+/g, ' ')
                .trim();
        };

        const getTrackPart = (fullTitle: any) => {
            const delims = [' - ', ' – ', ' — ', ' | '];
            for (const d of delims) {
                if (fullTitle.includes(d)) {
                    return fullTitle.split(d).slice(1).join(d).trim();
                }
            }
            return fullTitle;
        };

        return tracks.sort((a, b) => {
            const aTitle = (a.title || '').toLowerCase();
            const bTitle = (b.title || '').toLowerCase();
            const aAuthor = (a.author || '').toLowerCase();
            const bAuthor = (b.author || '').toLowerCase();

            const aRawTrack = getTrackPart(aTitle);
            const bRawTrack = getTrackPart(bTitle);

            const aCleanTrack = cleanTrackMetadata(aRawTrack).toLowerCase();
            const bCleanTrack = cleanTrackMetadata(bRawTrack).toLowerCase();

            let aScore = 0;
            let bScore = 0;

            // ═══ 0. SANATÇI / ŞARKI AYRIMI & FİLTRELEME ═══
            if (isArtistSearch) {
                const aIsByArtist = aAuthor.includes(targetArtist) || aTitle.includes(targetArtist);
                const bIsByArtist = bAuthor.includes(targetArtist) || bTitle.includes(targetArtist);

                if (aIsByArtist) aScore += 500;
                else aScore -= 600; // Sanatçıya ait olmayan başka şarkıcıların parçalarına sert ceza

                if (bIsByArtist) bScore += 500;
                else bScore -= 600;

                // Eğer şarkı adı sanatçı adıyla aynı ama yazar BAŞKA biri ise (Örn: Sanatçı "Motive" ama şarkı Ariana Grande - Motive)
                if (aCleanTrack === targetArtist && !aAuthor.includes(targetArtist)) {
                    aScore -= 800;
                }
                if (bCleanTrack === targetArtist && !bAuthor.includes(targetArtist)) {
                    bScore -= 800;
                }
            }

            // 0. Arama Kelimelerinin Tamamı Başlık veya Sanatçıda Geçiyor mu? (Keyword Coverage Check)
            const aCollapsed = (aTitle + ' ' + aAuthor).replace(/\s+/g, '');
            const bCollapsed = (bTitle + ' ' + bAuthor).replace(/\s+/g, '');
            let aMatchedWords = 0;
            let bMatchedWords = 0;
            for (const w of qWords) {
                if (aTitle.includes(w) || aAuthor.includes(w) || aCollapsed.includes(w)) aMatchedWords++;
                if (bTitle.includes(w) || bAuthor.includes(w) || bCollapsed.includes(w)) bMatchedWords++;
            }

            if (qWords.length > 0) {
                if (aMatchedWords === qWords.length) aScore += 150;
                else aScore -= (qWords.length - aMatchedWords) * 200;

                if (bMatchedWords === qWords.length) bScore += 150;
                else bScore -= (qWords.length - bMatchedWords) * 200;
            }

            // Tam Normalize Karşılaştırma & Bütünlük Kontrolü
            const aNormFull = aTitle.replace(/[^a-z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
            const bNormFull = bTitle.replace(/[^a-z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
            const qNorm = cleanQ.replace(/[^a-z0-9]/g, ' ').replace(/\s+/g, ' ').trim();

            const aIsExactMatch = aNormFull === qNorm || (cleanTrackMetadata(aTitle).replace(/[^a-z0-9]/g, ' ').trim() === qNorm);
            const bIsExactMatch = bNormFull === qNorm || (cleanTrackMetadata(bTitle).replace(/[^a-z0-9]/g, ' ').trim() === qNorm);

            // Başlık tam eşleşme, başlama veya kapsama puanı (Örn: "qimp 2" tam arandığında direkt #1 sıraya)
            if (aIsExactMatch || aCleanTrack === cleanQ) aScore += 1200;
            else if (aNormFull.startsWith(qNorm) || aCleanTrack.startsWith(cleanQ)) aScore += 700;
            else if (aNormFull.includes(qNorm) || aCleanTrack.includes(cleanQ)) aScore += 400;

            if (bIsExactMatch || bCleanTrack === cleanQ) bScore += 1200;
            else if (bNormFull.startsWith(qNorm) || bCleanTrack.startsWith(cleanQ)) bScore += 700;
            else if (bNormFull.includes(qNorm) || bCleanTrack.includes(cleanQ)) bScore += 400;

            // Başlık tam eşleşme ek bonusu
            if (!isArtistSearch || aAuthor.includes(targetArtist)) {
                if (aIsExactMatch) aScore += 250;
            }
            if (!isArtistSearch || bAuthor.includes(targetArtist)) {
                if (bIsExactMatch) bScore += 250;
            }

            // Ekstra yabancı kelimeler varsa ceza
            const allowedMeta = new Set(['official', 'music', 'video', 'audio', 'clip', 'lyrics', 'sozleri', 'visualizer', 'hd', 'hq', '4k', 'prod', 'ft', 'feat', 'live']);
            const aWords = aNormFull.split(' ').filter((w: any) => w.length > 1);
            const bWords = bNormFull.split(' ').filter((w: any) => w.length > 1);
            const aExtraWords = aWords.filter((w: any) => !qWords.includes(w) && !allowedMeta.has(w)).length;
            const bExtraWords = bWords.filter((w: any) => !qWords.includes(w) && !allowedMeta.has(w)).length;

            aScore -= aExtraWords * 50;
            bScore -= bExtraWords * 50;

            // Sanatçı adının sorguyla eşleşmesi
            const qWordsSet = new Set(qWords);
            const aAuthorWords = aAuthor.split(/\s+/).filter((w: any) => w.length > 1);
            const bAuthorWords = bAuthor.split(/\s+/).filter((w: any) => w.length > 1);
            if (aAuthorWords.some((w: any) => qWordsSet.has(w))) aScore += 120;
            if (bAuthorWords.some((w: any) => qWordsSet.has(w))) bScore += 120;

            // 1. Şarkı adı tam olarak aranan kelimeye eşitse
            if (aCleanTrack === cleanQ && (!isArtistSearch || aAuthor.includes(targetArtist))) aScore += 120;
            if (bCleanTrack === cleanQ && (!isArtistSearch || bAuthor.includes(targetArtist))) bScore += 120;

            // 2. Şarkı adı kısmında aranan kelimeler geçiyorsa
            for (const w of qWords) {
                if (aCleanTrack.includes(w)) aScore += 35;
                if (bCleanTrack.includes(w)) bScore += 35;

                if (aTitle.includes(w)) aScore += 10;
                if (bTitle.includes(w)) bScore += 10;

                if (aAuthor.includes(w)) aScore += 20;
                if (bAuthor.includes(w)) bScore += 20;
            }

            // 3. Hem Sanatçıda Hem Şarkı Adında Geçiyorsa
            const aHasBoth = (aTitle.includes(cleanQ) || aAuthor.includes(cleanQ)) && aCleanTrack.includes(cleanQ);
            const bHasBoth = (bTitle.includes(cleanQ) || bAuthor.includes(cleanQ)) && bCleanTrack.includes(cleanQ);
            if (aHasBoth) aScore += 60;
            if (bHasBoth) bScore += 60;

            // 4. Official Music Video & Resmi Klip Önceliği
            const isOfficialVideoA = aTitle.includes('official music video') || aTitle.includes('official video') || aTitle.includes('official dance video') || aTitle.includes('official clip') || aTitle.includes('resmi müzik video') || aTitle.includes('resmi klip');
            const isOfficialVideoB = bTitle.includes('official music video') || bTitle.includes('official video') || bTitle.includes('official dance video') || bTitle.includes('official clip') || bTitle.includes('resmi müzik video') || bTitle.includes('resmi klip');
            if (isOfficialVideoA && aMatchedWords === qWords.length) aScore += 110;
            if (isOfficialVideoB && bMatchedWords === qWords.length) bScore += 110;

            const isVideoClipA = aTitle.includes('music video') || aTitle.includes('video klip') || aTitle.includes('official visualizer');
            const isVideoClipB = bTitle.includes('music video') || bTitle.includes('video klip') || bTitle.includes('official visualizer');
            if (isVideoClipA && aMatchedWords === qWords.length) aScore += 75;
            if (isVideoClipB && bMatchedWords === qWords.length) bScore += 75;

            // 5. Topic / Vevo / Official kayıt önceliği
            if (aTitle.includes('official audio') || aTitle.includes('audio') || aTitle.includes('ses')) aScore += 50;
            if (bTitle.includes('official audio') || bTitle.includes('audio') || bTitle.includes('ses')) bScore += 50;

            if (aAuthor.includes('topic') || aAuthor.includes('vevo')) aScore += 180;
            if (bAuthor.includes('topic') || bAuthor.includes('vevo')) bScore += 180;

            if (aAuthor.includes('official') || aAuthor.includes('müzik') || aAuthor.includes('music') || aAuthor.includes('records')) aScore += 90;
            if (bAuthor.includes('official') || bAuthor.includes('müzik') || bAuthor.includes('music') || bAuthor.includes('records')) bScore += 90;

            // Doğrulanmış ve Yüksek İzlenmeli Orijinal Parça Önceliği
            const aViews = Number(a.views || 0);
            const bViews = Number(b.views || 0);

            if (aViews > 1000000) aScore += 300;
            else if (aViews > 100000) aScore += 180;
            else if (aViews > 20000) aScore += 90;
            else if (aViews < 3000 && bViews > 50000) aScore -= 250;

            if (bViews > 1000000) bScore += 300;
            else if (bViews > 100000) bScore += 180;
            else if (bViews > 20000) bScore += 90;
            else if (bViews < 3000 && aViews > 50000) bScore -= 250;

            if (aTitle.includes('lyric video') || aTitle.includes('lyrics') || aTitle.includes('sözleri')) aScore += 40;
            if (bTitle.includes('lyric video') || bTitle.includes('lyrics') || bTitle.includes('sözleri')) bScore += 40;

            // 6. Düşük kaliteli içerik cezası
            const isLowQuality = (t: any) => {
                return t.includes('vlog') || t.includes('podcast') || t.includes('reaction') || t.includes('tepki') || t.includes('cover') || t.includes('röportaj') || t.includes('1 hour') || t.includes('1 saat') || t.includes('8d audio') || t.includes('slowed') || t.includes('reverb') || t.includes('sped up') || t.includes('speed up') || t.includes('nightcore');
            };
            if (isLowQuality(aTitle) && !cleanQ.includes('hour') && !cleanQ.includes('slowed')) aScore -= 250;
            if (isLowQuality(bTitle) && !cleanQ.includes('hour') && !cleanQ.includes('slowed')) bScore -= 250;

            return bScore - aScore;
        });
    }

    /**
     * Spotify Embed sayfasını çekerek API anahtarı olmadan playlist/albüm şarkılarını getirir
     */
    async parseSpotifyEmbed(url: any) {
        try {
            const match = url.match(/(playlist|album|track)\/([a-zA-Z0-9]+)/);
            if (!match) return null;

            const type = match[1];
            const id = match[2];

            const embedUrl = `https://open.spotify.com/embed/${type}/${id}`;
            const res = await fetch(embedUrl, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, Gecko) Chrome/122.0.0.0 Safari/537.36',
                    'Accept-Language': 'tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7'
                }
            });

            if (!res.ok) return null;
            const html = await res.text();

            let tracks = [];
            let playlistTitle = 'Spotify Playlist';
            let thumbnail: any = null;

            // Script tagleri içindeki JSON verisini ayıkla
            const scriptMatch = html.match(/<script id="(?:resource|__NEXT_DATA__|initial-state)"[^>]*>([\s\S]*?)<\/script>/i) 
                             || html.match(/<script[^>]*>([\s\S]*?entity[\s\S]*?)<\/script>/i);

            if (scriptMatch && scriptMatch[1]) {
                try {
                    const data = JSON.parse(scriptMatch[1].trim());
                    const pageState = data.props?.pageProps?.state?.data;
                    const entity = pageState?.entity || data.entity || data;

                    if (entity) {
                        playlistTitle = entity.name || entity.title || 'Spotify Playlist';
                        thumbnail = entity.coverArt?.sources?.[0]?.url || entity.images?.[0]?.url || entity.visuals?.avatarImage?.sources?.[0]?.url || null;

                        const rawTracks = entity.trackList || entity.tracks?.items || entity.tracks || [];

                        for (let idx = 0; idx < rawTracks.length; idx++) {
                            const item = rawTracks[idx];
                            const t = item.track || item;
                            if (t && (t.name || t.title)) {
                                const songTitle = t.name || t.title;
                                const artistName = Array.isArray(t.artists) 
                                    ? t.artists.map((a: any) => typeof a === 'string' ? a : a.name).join(', ')
                                    : (t.artist || t.subtitle || 'Bilinmiyor');

                                const durMs = t.duration_ms || t.duration || t.durationInMs || 0;

                                tracks.push({
                                    index: idx + 1,
                                    title: songTitle,
                                    author: artistName,
                                    duration: this._formatDuration(Math.floor(durMs / 1000)),
                                    durationMs: durMs,
                                    url: null,
                                    query: `${songTitle} ${artistName}`,
                                    thumbnail: t.album?.images?.[0]?.url || thumbnail,
                                    source: 'spotify'
                                });
                            }
                        }
                    }
                } catch (jsonErr: any) {
                    console.error('🎵 [Müzik] Spotify Embed JSON ayrıştırma uyarısı:', jsonErr.message);
                }
            }

            // Fallback Regex ile HTML'den şarkı adları ayıklama
            if (tracks.length === 0) {
                const titleMatch = html.match(/<title>(.*?)<\/title>/i);
                if (titleMatch) {
                    playlistTitle = titleMatch[1].replace(' | Spotify', '').replace('Spotify – ', '').trim();
                }

                const imgMatch = html.match(/meta property="og:image" content="(.*?)"/i);
                if (imgMatch) thumbnail = imgMatch[1];

                const songMatches = [...html.matchAll(/"name":"([^"]+)".*?"artists":\[{"name":"([^"]+)"/g)];
                songMatches.forEach((m, idx) => {
                    tracks.push({
                        index: idx + 1,
                        title: m[1],
                        author: m[2],
                        duration: 'Canlı',
                        durationMs: 0,
                        url: null,
                        query: `${m[1]} ${m[2]}`,
                        thumbnail: thumbnail,
                        source: 'spotify'
                    });
                });
            }

            if (tracks.length > 0) {
                return {
                    title: playlistTitle,
                    author: 'Spotify',
                    thumbnail: thumbnail,
                    source: 'spotify',
                    tracks: tracks
                };
            }
        } catch (e: any) {
            console.error('🎵 [Müzik] parseSpotifyEmbed hatası:', e.message);
        }
        return null;
    }

    /**
     * Playlist / Album linkinden tüm şarkı bilgilerini getirir (Spotify / YouTube / SoundCloud)
     */
    async fetchPlaylistInfo(url: any) {
        try {
            const cleanUrl = String(url || '').trim();
            if (!cleanUrl) return null;

            // 1. SPOTIFY PLAYLIST / ALBUM / TRACK
            if (cleanUrl.includes('spotify.com')) {
                const embedData = await this.parseSpotifyEmbed(cleanUrl);
                if (embedData && embedData.tracks && embedData.tracks.length > 0) {
                    return embedData;
                }
            }

            // 2. SOUNDCLOUD PLAYLIST / SET
            if (cleanUrl.includes('soundcloud.com') || cleanUrl.includes('on.soundcloud.com')) {
                try {
                    const scData: any = await playDl.soundcloud(cleanUrl);
                    if (scData) {
                        if (scData.type === 'playlist' && scData.tracks && scData.tracks.length > 0) {
                            return {
                                title: scData.name || 'SoundCloud Playlist',
                                author: scData.user?.name || 'SoundCloud',
                                thumbnail: scData.thumbnail || scData.tracks[0]?.thumbnail || null,
                                source: 'soundcloud',
                                tracks: scData.tracks.map((t: any, idx: any) => ({
                                    index: idx + 1,
                                    title: t.name || 'SoundCloud Şarkısı',
                                    author: t.user?.name || scData.user?.name || 'SoundCloud',
                                    duration: this._formatDuration(t.durationInSec || Math.floor((t.durationInMs || 0) / 1000)),
                                    durationMs: (t.durationInSec ? t.durationInSec * 1000 : t.durationInMs) || 0,
                                    url: t.url || cleanUrl,
                                    query: `${t.name} ${t.user?.name || ''}`,
                                    thumbnail: t.thumbnail || scData.thumbnail || null,
                                    source: 'soundcloud'
                                }))
                            };
                        } else {
                            // Tek SoundCloud Şarkısı
                            return {
                                title: scData.name || 'SoundCloud Şarkısı',
                                author: scData.user?.name || 'SoundCloud',
                                thumbnail: scData.thumbnail || null,
                                source: 'soundcloud',
                                tracks: [{
                                    index: 1,
                                    title: scData.name || 'SoundCloud Şarkısı',
                                    author: scData.user?.name || 'SoundCloud',
                                    duration: this._formatDuration(scData.durationInSec || Math.floor((scData.durationInMs || 0) / 1000)),
                                    durationMs: (scData.durationInSec ? scData.durationInSec * 1000 : scData.durationInMs) || 0,
                                    url: scData.url || cleanUrl,
                                    query: `${scData.name} ${scData.user?.name || ''}`,
                                    thumbnail: scData.thumbnail || null,
                                    source: 'soundcloud'
                                }]
                            };
                        }
                    }
                } catch (scErr: any) {}
            }

            // 3. YOUTUBE PLAYLIST
            const ytPlaylistRegex = /[?&]list=([a-zA-Z0-9_-]{12,})/i;
            const ytPlaylistMatch = cleanUrl.match(ytPlaylistRegex);

            if (ytPlaylistMatch) {
                const playlistId = ytPlaylistMatch[1];
                if (!playlistId.startsWith('RD')) {
                    // 1. play-dl ile dene
                    try {
                        const playlist = await playDl.playlist_info(cleanUrl, { incomplete: true });
                        const videos = await playlist.all_videos();
                        if (videos && videos.length > 0) {
                            return {
                                title: playlist.title || 'YouTube Playlist',
                                author: playlist.channel?.name || 'YouTube',
                                thumbnail: playlist.thumbnail?.url || videos[0]?.thumbnails?.[0]?.url || null,
                                source: 'youtube',
                                tracks: videos.map((v, idx) => ({
                                    index: idx + 1,
                                    title: v.title,
                                    author: v.channel?.name || 'Bilinmiyor',
                                    duration: this._formatDuration(v.durationInSec),
                                    durationMs: (v.durationInSec || 0) * 1000,
                                    url: v.url,
                                    query: v.url,
                                    thumbnail: v.thumbnails?.[0]?.url || null,
                                    source: 'youtube'
                                }))
                            };
                        }
                    } catch (plErr: any) {}

                    // 2. yt-search ile dene
                    try {
                        const ytSearch: any = require('yt-search');
                        const plResult = await ytSearch({ listId: playlistId });
                        if (plResult && plResult.videos && plResult.videos.length > 0) {
                            return {
                                title: plResult.title || 'YouTube Playlist',
                                author: plResult.author?.name || 'YouTube',
                                thumbnail: plResult.thumbnail || plResult.videos[0]?.thumbnail || null,
                                source: 'youtube',
                                tracks: plResult.videos.map((v: any, idx: any) => ({
                                    index: idx + 1,
                                    title: v.title,
                                    author: v.author?.name || 'Bilinmiyor',
                                    duration: v.timestamp || 'Canlı',
                                    durationMs: (v.seconds || 0) * 1000,
                                    url: `https://www.youtube.com/watch?v=${v.videoId}`,
                                    query: `https://www.youtube.com/watch?v=${v.videoId}`,
                                    thumbnail: v.thumbnail || null,
                                    source: 'youtube'
                                }))
                            };
                        }
                    } catch (ytErr: any) {}
                }
            }

            // 4. TEKİL YOUTUBE VİDEOSU
            const ytVideoRegex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/i;
            const ytVideoMatch = cleanUrl.match(ytVideoRegex);
            if (ytVideoMatch) {
                const videoId = ytVideoMatch[1];
                const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;
                const searchResults = await this.search(canonicalUrl, 1);
                if (searchResults && searchResults.length > 0) {
                    const track = searchResults[0];
                    return {
                        title: track.title,
                        author: track.author,
                        thumbnail: track.thumbnail,
                        source: 'youtube',
                        tracks: [{
                            index: 1,
                            title: track.title,
                            author: track.author,
                            duration: track.duration,
                            durationMs: track.durationMs,
                            url: track.url,
                            query: track.url,
                            thumbnail: track.thumbnail,
                            source: 'youtube'
                        }]
                    };
                }
            }
        } catch (err: any) {
            console.error('🎵 [Müzik] fetchPlaylistInfo hatası:', err.message);
        }
        return null;
    }

    /**
     * Kullanıcının halka açık Spotify profilindeki playlistleri çeker
     */
    async fetchUserSpotifyPlaylists(spotifyInput: any) {
        try {
            if (!spotifyInput) return null;
            
            let username = spotifyInput.trim();
            if (username.includes('open.spotify.com/user/')) {
                const m = username.match(/user\/([a-zA-Z0-9._-]+)/);
                if (m) username = m[1];
            } else if (username.includes('open.spotify.com/playlist/')) {
                const pl = await this.fetchPlaylistInfo(spotifyInput);
                if (pl) {
                    return {
                        username: pl.author || 'Spotify Playlist',
                        profileUrl: spotifyInput,
                        playlists: [{ id: 'direct', title: pl.title, url: spotifyInput, trackCount: pl.tracks?.length || 0, thumbnail: pl.thumbnail }]
                    };
                }
            }

            const profileUrl = `https://open.spotify.com/user/${encodeURIComponent(username)}`;
            const res = await fetch(profileUrl, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, Gecko) Chrome/122.0.0.0 Safari/537.36',
                    'Accept-Language': 'tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7'
                }
            });

            if (!res.ok) {
                const embedRes = await fetch(`https://open.spotify.com/embed/user/${encodeURIComponent(username)}`, {
                    headers: { 'User-Agent': 'Mozilla/5.0' }
                });
                if (!embedRes.ok) return null;
            }

            const html = await res.text();
            let playlists = [];
            let displayName = username;

            const scriptMatch = html.match(/<script id="(?:resource|__NEXT_DATA__|initial-state)"[^>]*>([\s\S]*?)<\/script>/i) 
                             || html.match(/<script[^>]*>([\s\S]*?entity[\s\S]*?)<\/script>/i);

            if (scriptMatch && scriptMatch[1]) {
                try {
                    const data = JSON.parse(scriptMatch[1].trim());
                    const pageState = data.props?.pageProps?.state?.data;
                    const entity = pageState?.entity || data.entity || data;

                    if (entity) {
                        displayName = entity.name || entity.displayName || username;
                        const rawPls = entity.publicPlaylists || entity.playlists?.items || entity.playlists || [];

                        for (const item of rawPls) {
                            const pl = item.playlist || item;
                            if (pl && (pl.name || pl.title)) {
                                const plId = pl.id || pl.uri?.split(':')?.[2];
                                const plUrl = pl.url || (plId ? `https://open.spotify.com/playlist/${plId}` : null);
                                if (plUrl) {
                                    playlists.push({
                                        id: plId,
                                        title: pl.name || pl.title,
                                        url: plUrl,
                                        trackCount: pl.numberOfTracks || pl.tracks?.total || 0,
                                        thumbnail: pl.images?.[0]?.url || pl.coverArt?.sources?.[0]?.url || null
                                    });
                                }
                            }
                        }
                    }
                } catch (e: any) {}
            }

            if (playlists.length === 0) {
                const matches = [...html.matchAll(/href="\/playlist\/([a-zA-Z0-9]+)"[^>]*>.*?<span[^>]*>(.*?)<\/span>/gi)];
                const seen = new Set();
                for (const m of matches) {
                    const id = m[1];
                    const name = m[2].replace(/<[^>]+>/g, '').trim();
                    if (id && name && !seen.has(id)) {
                        seen.add(id);
                        playlists.push({
                            id,
                            title: name,
                            url: `https://open.spotify.com/playlist/${id}`,
                            trackCount: 0,
                            thumbnail: null
                        });
                    }
                }
            }

            return {
                username: displayName,
                profileUrl: profileUrl,
                playlists: playlists
            };

        } catch (err: any) {
            console.error('🎵 [Müzik] fetchUserSpotifyPlaylists hatası:', err.message);
            return null;
        }
    }

    /**
     * Tüm playlist'i tek seferde (atomik) sıraya yükler.
     * Eğer halihazırda çalan bir müzik/playlist varsa, 2. kişinin müziği bölmesini engeller.
     */
    async playPlaylist(guild: any, voiceChannel: any, tracks: any, textChannel: any, requestedBy: any, options: any = {}) {
        if (!tracks || tracks.length === 0) {
            return { success: false, reason: 'EMPTY' };
        }

        let queue = this.queues.get(guild.id);

        // Eğer şu an aktif olarak bir müzik veya playlist çalınıyorsa
        if (queue && queue.isPlaying) {
            return {
                success: false,
                reason: 'ALREADY_PLAYING',
                owner: queue.playlistOwner || queue.current?.requestedBy || null
            };
        }

        if (!queue) {
            queue = new MusicQueue(guild.id);
            this.queues.set(guild.id, queue);
        }

        queue.textChannel = textChannel;
        queue.playlistOwner = requestedBy;

        const playlistName = options.playlistName || tracks[0]?.fromPlaylist || null;
        queue.currentPlaylistName = playlistName;

        if (playlistName) {
            void pgDb.incrementPlaylistPlayCount(requestedBy.id, playlistName);
        }

        const formattedTracks = tracks.map((t: any) => ({
            ...t,
            fromPlaylist: t.fromPlaylist || playlistName,
            requestedBy
        }));

        const firstTrack = formattedTracks[0];
        const remainingTracks = formattedTracks.slice(1);

        // Sıradaki tüm şarkıları tek hamlede sıraya yükle (atomik)
        queue.tracks = remainingTracks;
        queue._isPreparingTrack = true;

        // İlk şarkıyı başlat
        await this.play(guild, voiceChannel, firstTrack, textChannel, requestedBy, { silent: true });

        return {
            success: true,
            count: formattedTracks.length,
            firstTrack
        };
    }

    /**
     * Ses kanalına bağlanır ve şarkıyı çalar
     */
    async play(guild: any, voiceChannel: any, track: any, textChannel: any, requestedBy: any, options: any = {}) {
        let queue = this.queues.get(guild.id);

        if (!queue) {
            queue = new MusicQueue(guild.id);
            queue.textChannel = textChannel;
            this.queues.set(guild.id, queue);
        } else {
            queue.textChannel = textChannel;
        }

        // Ses kanalı bilgisini sakla (Voice Channel Status için)
        queue.voiceChannel = voiceChannel;
        queue.voiceChannelId = voiceChannel.id;

        // Track'e requestedBy bilgisi ekle
        track.requestedBy = requestedBy;

        // Bot halihazırda bir kanalda ise, ancak komutu kullanan kişi farklı bir kanaldaysa, bot kullanıcının yanına gitsin
        if (queue.connection && queue.connection.joinConfig.channelId !== voiceChannel.id && queue.connection.state.status !== VoiceConnectionStatus.Destroyed) {
            queue.connection = joinVoiceChannel({
                channelId: voiceChannel.id,
                guildId: guild.id,
                adapterCreator: guild.voiceAdapterCreator,
                selfDeaf: true
            });
        }

        // Track URL kontrolü - eğer direkt oynatılabilir URL değilse (Spotify / SoundCloud API vb.) YouTube'da çöz
        if (!track.url || (!track.url.startsWith('http://') && !track.url.startsWith('https://')) || track.url.includes('spotify.com') || track.source === 'spotify' || track.url.includes('api.soundcloud.com')) {
            try {
                const searchQuery = track.query || `${track.title} ${track.author || ''}`.trim();
                const searchResults = await this.search(searchQuery, 1);
                if (searchResults && searchResults.length > 0) {
                    const found = searchResults[0];
                    track.url = found.url;
                    if (!track.thumbnail) track.thumbnail = found.thumbnail;
                    if (!track.duration || track.duration === 'Canlı') track.duration = found.duration;
                }
            } catch (e: any) {
                console.error('[Müzik] Track arama hatası:', e.message);
            }
        }

        // Eğer şu an bir şarkı çalıyorsa, sıraya ekle
        if (queue.isPlaying) {
            queue.tracks.push(track);
            if (!options.silent) {
                this._sendAddedToQueue(queue, track);
            }
            return;
        }

        // İlk şarkı — bağlan ve çal
        queue.current = track;

        try {
            // Ses kanalına bağlan
            if (!queue.connection || queue.connection.state.status === VoiceConnectionStatus.Destroyed) {
                let connected = false;
                let attempts = 0;
                
                while (!connected && attempts < 3) {
                    attempts++;
                    try {
                        queue.connection = joinVoiceChannel({
                            channelId: voiceChannel.id,
                            guildId: guild.id,
                            adapterCreator: guild.voiceAdapterCreator,
                            selfDeaf: true
                        });

                        // Bağlantı kopma/yeniden bağlanma yönetimi
                        queue.connection.on('stateChange', (oldState: any, newState: any) => {
                            if (newState.status === VoiceConnectionStatus.Disconnected) {
                                try {
                                    Promise.race([
                                        entersState(queue.connection, VoiceConnectionStatus.Signalling, 1500),
                                        entersState(queue.connection, VoiceConnectionStatus.Connecting, 1500)
                                    ]).catch(() => {
                                        console.log(`[Müzik] 🔊 Bot ses kanalından ayrıldı/atıldı (${guild.name}). Sıra ve oynatma listesi sonlandırıldı.`);
                                        this.stop(guild.id);
                                    });
                                } catch (e: any) {
                                    console.log(`[Müzik] 🔊 Bot ses kanalından ayrıldı/atıldı (${guild.name}). Sıra ve oynatma listesi sonlandırıldı.`);
                                    this.stop(guild.id);
                                }
                            } else if (newState.status === VoiceConnectionStatus.Destroyed) {
                                this.stop(guild.id);
                            }
                        });

                        // Bağlantının hazır olmasını bekle
                        await entersState(queue.connection, VoiceConnectionStatus.Ready, 20000);
                        connected = true;
                    } catch (err: any) {
                        console.error(`[Müzik] Bağlantı denemesi ${attempts} başarısız oldu:`, err.message);
                        if (queue.connection && queue.connection.state.status !== VoiceConnectionStatus.Destroyed) {
                            try { queue.connection.destroy(); } catch (e: any) {}
                        }
                        if (attempts >= 3) throw err;
                        // 1 saniye bekle ve tekrar dene
                        await new Promise(r => setTimeout(r, 1000));
                    }
                }
            }

            // Audio player oluştur
            if (!queue.audioPlayer) {
                queue.audioPlayer = createAudioPlayer({
                    behaviors: {
                        noSubscriber: NoSubscriberBehavior.Play
                    }
                });

                // Player event'leri
                queue.audioPlayer.on('stateChange', (oldState: any, newState: any) => {
                    console.log(`[Müzik] Player durumu (${guild.name}): ${oldState.status} -> ${newState.status}`);
                    // Şarkı aktif olarak çalmaya başladığında hazırlık modunu sonlandır ve zamanlayıcıyı başlat
                    if (newState.status === AudioPlayerStatus.Playing) {
                        queue._isPreparingTrack = false;
                        queue._trackStartTime = Date.now();
                        queue._totalPausedMs = 0;
                        if (queue.current && queue.current.title) {
                            this._updateVoiceChannelStatus(queue, `🎵 ${queue.current.title}`);
                        }
                    }

                    // Şarkı tamamen bittiğinde (Playing -> Idle) sonraki şarkıya geç veya sırayı bitir
                    if (oldState.status === AudioPlayerStatus.Playing && newState.status === AudioPlayerStatus.Idle) {
                        if (!queue._destroyed && queue.isPlaying && !queue._isPreparingTrack) {
                            this._handleTrackEnd(guild.id);
                        }
                    }
                });

                queue.audioPlayer.on('error', (error: any) => {
                    console.error(`❌ [Müzik] Çalma hatası (${guild.name}):`, error.message);
                    if (!queue._destroyed) {
                        this._sendError(queue, `Şarkı çalınırken hata oluştu: ${error.message}`);
                    }
                });
            }

            // Player'ı bağlantıya abone et (Her şarkı başlangıcında ses aboneliğini garanti et)
            if (queue.connection && queue.audioPlayer) {
                queue.connection.subscribe(queue.audioPlayer);
            }

            // Şarkıyı stream et
            await this._streamTrack(queue);

        } catch (error: any) {
            console.error(`❌ [Müzik] Bağlantı hatası (${guild.name}):`, error.message);
            this._sendError(queue, `Ses kanalına bağlanırken hata: ${error.message}`);
            this._cleanup(guild.id);
        }
    }

    /**
     * Oynatılan playlistin dinlenme süresini hesaplayıp veritabanına kaydeder
     */
    _recordPlaylistListening(guildId: any) {
        const queue = this.queues.get(guildId);
        if (!queue || !queue.current || !queue._trackStartTime) return;

        const playlistName = queue.current.fromPlaylist || queue.currentPlaylistName;
        const ownerId = queue.playlistOwner?.id || queue.current.requestedBy?.id;

        if (!playlistName || !ownerId) {
            queue._trackStartTime = Date.now();
            queue._totalPausedMs = 0;
            return;
        }

        const now = Date.now();
        let elapsedMs = now - queue._trackStartTime - (queue._totalPausedMs || 0);
        if (elapsedMs < 0) elapsedMs = 0;

        // Parça süresinin 1.5 katını aşmayacak şekilde sınırla
        const trackDurationSec = queue.current.durationMs ? Math.floor(queue.current.durationMs / 1000) : 0;
        let elapsedSec = Math.floor(elapsedMs / 1000);
        if (trackDurationSec > 0 && elapsedSec > trackDurationSec * 1.5) {
            elapsedSec = trackDurationSec;
        }

        if (elapsedSec > 0) {
            void pgDb.addPlaylistListenTime(ownerId, playlistName, elapsedSec);
        }

        queue._trackStartTime = Date.now();
        queue._totalPausedMs = 0;
    }

    /**
     * Bir şarkıyı gerçek zamanlı stream eder (FredBoat/Lavalink mantığı)
     * 1. Track URL'si yoksa YouTube'da arar ve URL'yi çözer
     * 2. yt-dlp ile doğrudan ses akışını (stdout pipe) çeker
     * 3. FFmpeg ile saf 48000Hz stereo OggOpus akışına çevirir (Sıfır CPU yükü, stüdyo netliği)
     * 4. Discord'a StreamType.OggOpus olarak gönderir
     */
    _resolveYtdlpPath(): string {
        const path = require('path');
        const fs = require('fs');
        const candidates = process.platform === 'win32'
            ? [
                path.join(__dirname, '..', '..', 'node_modules', 'youtube-dl-exec', 'bin', 'yt-dlp.exe'),
                'yt-dlp.exe',
            ]
            : [
                // Dockerfile'da pip3 install -U yt-dlp ile kurulan güncel sürümü önce tercih et
                '/usr/local/bin/yt-dlp',
                '/usr/bin/yt-dlp',
                path.join(__dirname, '..', '..', 'node_modules', 'youtube-dl-exec', 'bin', 'yt-dlp'),
                'yt-dlp',
            ];
        for (const p of candidates) {
            if (p.includes(path.sep) || p.includes('/')) {
                if (fs.existsSync(p)) return p;
            } else {
                return p;
            }
        }
        return process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp';
    }

    _resolveFfmpegPath(): string {
        const fs = require('fs');
        if (process.platform !== 'win32') {
            for (const p of ['/usr/bin/ffmpeg', '/usr/local/bin/ffmpeg']) {
                if (fs.existsSync(p)) return p;
            }
        }
        try {
            const staticPath = require('ffmpeg-static');
            if (staticPath && fs.existsSync(staticPath)) return staticPath;
        } catch {}
        return 'ffmpeg';
    }

    _resolveYtdlpCookiesPath(): string | null {
        const fs = require('fs');
        const path = require('path');
        const os = require('os');
        const envPath = process.env.YT_DLP_COOKIES_PATH;
        if (envPath && fs.existsSync(envPath)) return envPath;
        const rawCookies = process.env.YT_DLP_COOKIES;
        if (rawCookies && rawCookies.trim().length > 0) {
            const tmpPath = path.join(os.tmpdir(), 'nexusmusic-yt-cookies.txt');
            try {
                fs.writeFileSync(tmpPath, rawCookies, 'utf8');
                return tmpPath;
            } catch (e: any) {
                console.error('[Müzik] Cookie dosyası yazılamadı:', e.message);
            }
        }
        return null;
    }

    _buildYtdlpArgs(url: string, playerClient?: string): string[] {
        const args = [
            url,
            '-f', 'bestaudio/best',
            '-o', '-',
            '-q',
            '--no-warnings',
            '--no-playlist',
        ];
        // Güncel yt-dlp (Linux/Railway Docker) YouTube formatlarını çözmek için Node.js JS runtime gerektirir
        if (process.platform !== 'win32') {
            args.push('--js-runtimes', 'node', '--remote-components', 'ejs:github');
        }
        if (playerClient) {
            args.push('--extractor-args', `youtube:player_client=${playerClient}`);
        }
        const cookiesPath = this._resolveYtdlpCookiesPath();
        if (cookiesPath) {
            args.push('--cookies', cookiesPath);
        }
        return args;
    }

    _buildSoundcloudFallbackQueries(track: any): string[] {
        const rawTitle = String(track?.title || '')
            .replace(/[\(\[\{][^\)\]\}]*(official|video|klip|audio|lyric|söz|soz|prod|visualizer|mv|hd|4k)[^\)\]\}]*[\)\]\}]/gi, ' ')
            .replace(/\bprod\.?\s*(?:by\s+)?[^\-\(\[\|]+/gi, ' ')
            .replace(/\s*\|\s*.*$/g, ' ')
            .replace(/[^\p{L}\p{N}\s\-]/gu, ' ')
            .replace(/\s+/g, ' ')
            .trim();
        const rawAuthor = String(track?.author || '')
            .replace(/\s*-\s*Topic$/i, '')
            .replace(/[^\p{L}\p{N}\s]/gu, ' ')
            .replace(/\s+/g, ' ')
            .trim();
        const isGenericChannel = /lyrics?|music|studio|records|muzik|müzik|production|entertainment|vevo|official|channel|kanal|tv|topic/i.test(rawAuthor);

        const queries: string[] = [];
        const add = (q: string) => {
            const clean = q.replace(/\s+/g, ' ').trim();
            if (clean.length >= 2 && !queries.includes(clean)) queries.push(clean);
        };

        // 1. Önce temiz başlık (örn: "UZI - NEON" veya "TAI X KILLOKI - CH DENIM")
        if (rawTitle) {
            add(rawTitle);
            const normTitle = rawTitle.toLowerCase();
            const authorFirstWord = rawAuthor.split(' ')[0]?.toLowerCase() || '';
            if (!isGenericChannel && rawAuthor && authorFirstWord.length >= 2 && !normTitle.includes(authorFirstWord)) {
                add(`${rawAuthor} ${rawTitle}`);
            }
        }

        // 2. "Sanatçı - Şarkı" formatında sadeleştirilmiş varyasyonlar
        if (rawTitle.includes(' - ')) {
            const parts = rawTitle.split(' - ').map((p) => p.trim()).filter(Boolean);
            if (parts.length >= 2) {
                const artistPart = parts[0];
                const songPart = parts.slice(1).join(' ');
                const firstArtist = artistPart.split(/\s+(?:x|&|and|ve|ft\.?|feat\.?)\s+/i)[0]?.trim();
                if (firstArtist) add(`${firstArtist} ${songPart}`);
                add(songPart);
            }
        }

        return queries.slice(0, 3);
    }

    async _resolveSoundcloudUrls(query: string, targetDurationSec = 0): Promise<string[]> {
        const { execFile } = require('child_process');
        const ytdlPath = this._resolveYtdlpPath();

        // 1. Önce yt-dlp scsearch5 (err olsa bile stdout içindeki geçerli JSON satırlarını koru!)
        const ytDlpUrls: string[] = await new Promise((resolve) => {
            execFile(
                ytdlPath,
                [`scsearch5:${query}`, '--dump-json', '--flat-playlist', '--ignore-errors', '--no-warnings'],
                { timeout: 12000, maxBuffer: 4 * 1024 * 1024 },
                (err: any, stdout: string, stderr: string) => {
                    if (err && (!stdout || !stdout.trim())) {
                        console.warn(`[Müzik] SoundCloud yt-dlp arama hatası ("${query}"): ${(stderr || err.message || '').trim()}`);
                        return resolve([]);
                    }
                    const urls: string[] = [];
                    const lines = String(stdout || '').trim().split(/\r?\n/);
                    for (const line of lines) {
                        if (!line.startsWith('{')) continue;
                        try {
                            const j = JSON.parse(line);
                            const url = j?.url || j?.webpage_url;
                            const dur = Number(j?.duration || 0);
                            if (!url) continue;
                            // 30 sn'lik SoundCloud Go+ önizlemelerini atla
                            if (targetDurationSec >= 60 && dur > 0 && dur < 45) continue;
                            urls.push(url);
                        } catch {}
                    }
                    resolve(urls);
                }
            );
        });

        if (ytDlpUrls.length > 0) return ytDlpUrls;

        // 2. Yedek: play-dl ile SoundCloud araması
        try {
            const scResults: any[] = await playDl.search(query, { source: { soundcloud: 'tracks' }, limit: 5 }).catch(() => []);
            const urls: string[] = [];
            for (const t of scResults || []) {
                // play-dl yeni sürümlerde t.url olarak api.soundcloud.com döner; gerçek çalınabilir URL t.permalink'tir
                const permalink = t?.permalink || t?.permalink_url;
                const rawUrl = String(t?.url || '');
                const url = permalink || (rawUrl.includes('soundcloud.com/') && !rawUrl.includes('api.soundcloud.com') ? rawUrl : '');
                const dur = Number(t?.durationInSec || Math.floor((t?.durationInMs || 0) / 1000) || 0);
                if (!url) continue;
                if (targetDurationSec >= 60 && dur > 0 && dur < 45) continue;
                urls.push(url);
            }
            if (urls.length > 0) return urls;
        } catch (e: any) {
            console.warn(`[Müzik] SoundCloud play-dl arama hatası ("${query}"): ${e.message}`);
        }

        return [];
    }

    async _streamFromSoundcloud(queue: any, track: any, query: string | string[], directUrls?: string[]): Promise<void> {
        if (!queue || queue._destroyed || !queue.audioPlayer) {
            throw new Error('Kuyruk aktif değil');
        }

        let urlsToTry = Array.isArray(directUrls) ? [...directUrls] : [];
        let remainingQueries = Array.isArray(query) ? [...query] : [query];
        const targetDurSec = track?.durationMs ? Math.round(track.durationMs / 1000) : 0;

        // Eğer doğrudan aday URL listesi yoksa önce scsearch5 ile URL'leri çöz
        while (urlsToTry.length === 0 && remainingQueries.length > 0) {
            const nextQuery = String(remainingQueries.shift() || '')
                .replace(/[^\p{L}\p{N}\s\-_.]/gu, ' ')
                .replace(/\s+/g, ' ')
                .trim();
            if (nextQuery.length < 2) continue;
            const found = await this._resolveSoundcloudUrls(nextQuery, targetDurSec);
            if (found.length > 0) {
                urlsToTry = found;
                break;
            }
            console.warn(`[Müzik] SoundCloud araması boş döndü: "${nextQuery}"`);
        }

        if (urlsToTry.length === 0) {
            queue._streamFailed = true;
            this._sendEmbed(
                queue,
                0xF59E0B,
                `${EMOJIS.WARN} YouTube bu sunucu IP'sinden doğrulama istiyor (bot engeli) ve SoundCloud'da da çalınabilir eşleşme bulunamadı. Doğrudan YouTube çalmak için Railway Variables'a \`YT_DLP_COOKIES\` tanımlanmalıdır.`
            );
            return;
        }

        const activeUrl = urlsToTry.shift()!;

        queue.killProcess();
        queue._streamFailed = false;
        queue.isPlaying = true;
        queue._isPreparingTrack = true;

        const { spawn } = require('child_process');
        const ffmpegPath = this._resolveFfmpegPath();
        const ytdlPath = this._resolveYtdlpPath();

        const ytdlProc = spawn(ytdlPath, [
            activeUrl,
            '-f', 'bestaudio/best',
            '-o', '-',
            '-q',
            '--no-warnings',
            '--no-playlist',
        ], { stdio: ['ignore', 'pipe', 'pipe'] });

        const ff = spawn(ffmpegPath, [
            '-i', 'pipe:0',
            '-analyzeduration', '0',
            '-loglevel', 'error',
            '-c:a', 'libopus',
            '-b:a', '128k',
            '-ar', '48000',
            '-ac', '2',
            '-f', 'opus',
            'pipe:1'
        ], { stdio: ['pipe', 'pipe', 'pipe'] });

        let ytdlStderr = '';
        let gotData = false;
        ytdlProc.stdout.once('data', () => { gotData = true; });
        ytdlProc.stderr.on('data', (d: any) => { ytdlStderr += d.toString(); });
        ytdlProc.on('close', (code: any) => {
            if (queue._destroyed || !queue.currentProcesses.includes(ytdlProc)) return;
            if ((code && code !== 0) || !gotData) {
                console.warn(`[Müzik] SoundCloud adayı atlandı (${activeUrl}, kod=${code}): ${ytdlStderr.trim() || 'boş akış'}`);
                if ((urlsToTry.length > 0 || remainingQueries.length > 0) && queue.current === track) {
                    this._streamFromSoundcloud(queue, track, remainingQueries, urlsToTry).catch(() => {});
                    return;
                }
                queue._streamFailed = true;
                this._sendEmbed(
                    queue,
                    0xF59E0B,
                    `${EMOJIS.WARN} YouTube bu sunucu IP'sinden doğrulama istiyor (bot engeli) ve SoundCloud'da da çalınabilir eşleşme bulunamadı. Doğrudan YouTube çalmak için Railway Variables'a \`YT_DLP_COOKIES\` tanımlanmalıdır.`
                );
            }
        });

        ytdlProc.stdout.on('error', () => {});
        ytdlProc.on('error', (err: any) => console.error(`[Müzik] SoundCloud yt-dlp hata: ${err.message}`));
        ff.stdin.on('error', () => {});
        ff.stdout.on('error', () => {});
        ff.on('error', (err: any) => console.error(`[Müzik] SoundCloud FFmpeg hata: ${err.message}`));

        ytdlProc.stdout.pipe(ff.stdin);
        queue.currentProcesses = [ytdlProc, ff];
        queue.currentProcess = ff;

        const resource = createAudioResource(ff.stdout, {
            inputType: StreamType.OggOpus,
            inlineVolume: false
        });
        queue.audioPlayer.play(resource);
    }

    async _streamTrack(queue: any, attempt = 0) {
        if (!queue || queue._destroyed) return;
        const track = queue.current;
        if (!track) {
            queue._isPreparingTrack = false;
            return;
        }

        // Önceki çalışan süreçleri temizle
        queue.killProcess();
        queue._streamFailed = false;

        try {
            queue.isPlaying = true;
            queue._isPreparingTrack = true;

            // URL çözümleme — Spotify veya doğrudan URL'si olmayan track'ler için
            if (!track.url || (!track.url.startsWith('http://') && !track.url.startsWith('https://')) || track.url.includes('spotify.com') || track.source === 'spotify' || track.url.includes('api.soundcloud.com')) {
                try {
                    const searchQuery = track.query || `${track.title} ${track.author || ''}`.trim();
                    console.log(`🎵 [Müzik] Şarkı bağlantısı çözümleniyor: "${track.title}" → Aranıyor: "${searchQuery}"`);
                    const searchResults = await this.search(searchQuery, 1);
                    if (searchResults && searchResults.length > 0) {
                        const found = searchResults[0];
                        track.url = found.url;
                        if (!track.thumbnail) track.thumbnail = found.thumbnail;
                        if (!track.duration || track.duration === 'Canlı') track.duration = found.duration;
                        console.log(`🎵 [Müzik] Şarkı bağlantısı çözümlendi: "${track.title}" → ${track.url}`);
                    } else {
                        console.error(`❌ [Müzik] Şarkı bağlantısı çözümlenemedi: "${track.title}"`);
                        this._sendError(queue, `"${track.title}" için oynatılabilir kaynak bulunamadı.`);
                        queue._isPreparingTrack = false;
                        this._skipToNextInStream(queue);
                        return;
                    }
                } catch (e: any) {
                    console.error(`❌ [Müzik] Şarkı arama hatası: ${e.message}`);
                    this._sendError(queue, `"${track.title}" aranırken hata: ${e.message}`);
                    queue._isPreparingTrack = false;
                    this._skipToNextInStream(queue);
                    return;
                }
            }

            if (queue._destroyed || !queue.connection || queue.connection.state.status === VoiceConnectionStatus.Destroyed) {
                return;
            }

            const { spawn } = require('child_process');
            const ffmpegPath = this._resolveFfmpegPath();
            const ytdlPath = this._resolveYtdlpPath();

            // YouTube player_client fallback profilleri
            // Cookie varsa önce cookie destekleyen varsayılan istemciyi kullan (android cookie reddeder)
            const hasCookies = Boolean(this._resolveYtdlpCookiesPath());
            const clientProfiles = hasCookies
                ? [undefined, 'web,mweb', 'tv']
                : ['tv,web', 'android,web', undefined];
            const selectedClient = clientProfiles[Math.min(attempt, clientProfiles.length - 1)];

            let resource;

            // 1. Aşama: yt-dlp stdout pipe -> FFmpeg native OggOpus (Stüdyo Kalitesi, Sıfır Gecikme, Sıfır CPU Yükü)
            try {
                const ytdlArgs = this._buildYtdlpArgs(track.url, selectedClient);
                const ytdlProc = spawn(ytdlPath, ytdlArgs, { stdio: ['ignore', 'pipe', 'pipe'] });

                const ff = spawn(ffmpegPath, [
                    '-i', 'pipe:0',
                    '-analyzeduration', '0',
                    '-loglevel', 'error',
                    '-c:a', 'libopus',
                    '-b:a', '128k',
                    '-ar', '48000',
                    '-ac', '2',
                    '-f', 'opus',
                    'pipe:1'
                ], { stdio: ['pipe', 'pipe', 'pipe'] });

                let ytdlStderr = '';
                let ffStderr = '';
                let ytdlGotData = false;
                ytdlProc.stdout.once('data', () => { ytdlGotData = true; });
                ytdlProc.stderr.on('data', (d: any) => { ytdlStderr += d.toString(); });
                ff.stderr.on('data', (d: any) => { ffStderr += d.toString(); });
                ytdlProc.on('close', (code: any) => {
                    if (queue._destroyed || !queue.currentProcesses.includes(ytdlProc)) return;
                    if ((code && code !== 0) || !ytdlGotData) {
                        const errText = ytdlStderr.trim() || 'boş akış / veri alınamadı';
                        console.error(`[Müzik] yt-dlp başarısız (deneme ${attempt + 1}, client=${selectedClient || 'default'}, kod=${code}, ${track.title}): ${errText}`);
                        if (!ytdlGotData) {
                            queue._streamFailed = true;
                            const isBotBlock = /sign in to confirm|not a bot|cookies/i.test(errText);
                            // Cookie yokken bot engeli geldiyse diğer YouTube client profilleriyle vakit kaybetmeden doğrudan SoundCloud'a geç
                            if (!(isBotBlock && !hasCookies) && attempt + 1 < clientProfiles.length && queue.current === track) {
                                console.warn(`[Müzik] Alternatif YouTube istemcisiyle yeniden deneniyor (deneme ${attempt + 2})...`);
                                this._streamTrack(queue, attempt + 1).catch(() => {});
                                return;
                            }
                            // YouTube herhangi bir nedenle akış vermezse önce SoundCloud yedeğini dene
                            const alreadySoundcloud = String(track.url || '').includes('soundcloud.com') || String(track.url || '').startsWith('scsearch');
                            if (!alreadySoundcloud && !track._scFallbackTried && queue.current === track) {
                                track._scFallbackTried = true;
                                const fallbackQueries = this._buildSoundcloudFallbackQueries(track);
                                console.warn(`[Müzik] YouTube akışı başarısız (${isBotBlock ? 'bot engeli' : 'akış hatası'}), SoundCloud yedeği deneniyor:`, fallbackQueries);
                                this._streamFromSoundcloud(queue, track, fallbackQueries).catch(() => {
                                    this._sendError(queue, `Ses akışı başlatılamadı (\`${track.title}\`).`);
                                });
                                return;
                            }
                            if (isBotBlock) {
                                this._sendEmbed(
                                    queue,
                                    0xF59E0B,
                                    `${EMOJIS.WARN} YouTube bu sunucu IP'sinden doğrulama istiyor (bot engeli). Çalabilmek için sunucuya \`YT_DLP_COOKIES\` tanımlanmalıdır.`
                                );
                            } else {
                                const shortErr = errText.replace(/\r?\n/g, ' ').slice(0, 180);
                                this._sendError(queue, `Ses akışı başlatılamadı (\`${track.title}\`).\n> Detay: \`${shortErr}\``);
                            }
                        }
                    }
                });
                ff.on('close', (code: any) => {
                    if (code && code !== 0 && !queue._destroyed && queue.currentProcesses.includes(ff) && !queue._streamFailed) {
                        console.error(`[Müzik] FFmpeg çıkış kodu ${code} (${track.title}): ${ffStderr.trim() || 'bilinmeyen hata'}`);
                    }
                });

                // Pipe ve stream hata yakalayıcıları (EPIPE & process crash engelleme)
                ytdlProc.stdout.on('error', () => {});
                ytdlProc.on('error', (err: any) => console.error(`[Müzik] yt-dlp hata: ${err.message}`));
                ff.stdin.on('error', () => {});
                ff.stdout.on('error', () => {});
                ff.stdout.once('data', (chunk: any) => {
                    console.log(`[Müzik] FFmpeg ses verisi alındı (${track.title}): ${chunk?.length || 0} byte`);
                });
                ff.on('error', (err: any) => console.error(`[Müzik] FFmpeg hata: ${err.message}`));

                ytdlProc.stdout.pipe(ff.stdin);

                queue.currentProcesses = [ytdlProc, ff];
                queue.currentProcess = ff;

                resource = createAudioResource(ff.stdout, {
                    inputType: StreamType.OggOpus,
                    inlineVolume: false
                });
            } catch (err1: any) {
                console.warn(`⚠️ [Müzik] 1. Aşama doğrudan yt-dlp akışı başarısız (${err1.message}), 2. Aşama deneniyor...`);

                // 2. Aşama: yt-search ile arayıp taze URL ile dene
                try {
                    const ytSearch: any = require('yt-search');
                    const sr = await ytSearch(track.title + ' ' + (track.author || ''));
                    const freshUrl = sr?.videos?.[0]?.url || track.url;

                    const ytdlProc2 = spawn(ytdlPath, this._buildYtdlpArgs(freshUrl, 'android,web'), { stdio: ['ignore', 'pipe', 'pipe'] });

                    const ff2 = spawn(ffmpegPath, [
                        '-i', 'pipe:0',
                        '-analyzeduration', '0',
                        '-loglevel', 'error',
                        '-c:a', 'libopus',
                        '-b:a', '128k',
                        '-ar', '48000',
                        '-ac', '2',
                        '-f', 'opus',
                        'pipe:1'
                    ], { stdio: ['pipe', 'pipe', 'pipe'] });

                    let ytdl2Err = '';
                    let ff2Err = '';
                    ytdlProc2.stderr.on('data', (d: any) => { ytdl2Err += d.toString(); });
                    ff2.stderr.on('data', (d: any) => { ff2Err += d.toString(); });
                    ytdlProc2.on('close', (code: any) => {
                        if (code && code !== 0 && !queue._destroyed) {
                            console.error(`[Müzik] yt-dlp 2 çıkış kodu ${code} (${track.title}): ${ytdl2Err.trim() || 'bilinmeyen hata'}`);
                        }
                    });
                    ff2.on('close', (code: any) => {
                        if (code && code !== 0 && !queue._destroyed) {
                            console.error(`[Müzik] FFmpeg 2 çıkış kodu ${code} (${track.title}): ${ff2Err.trim() || 'bilinmeyen hata'}`);
                        }
                    });

                    ytdlProc2.stdout.on('error', () => {});
                    ytdlProc2.on('error', (err: any) => console.error(`[Müzik] yt-dlp 2 hata: ${err.message}`));
                    ff2.stdin.on('error', () => {});
                    ff2.stdout.on('error', () => {});
                    ff2.on('error', (err: any) => console.error(`[Müzik] FFmpeg 2 hata: ${err.message}`));

                    ytdlProc2.stdout.pipe(ff2.stdin);

                    queue.currentProcesses = [ytdlProc2, ff2];
                    queue.currentProcess = ff2;

                    resource = createAudioResource(ff2.stdout, {
                        inputType: StreamType.OggOpus,
                        inlineVolume: false
                    });
                } catch (err2: any) {
                    console.error(`❌ [Müzik] 2. Aşama akış da başarısız:`, err2.message);
                    this._sendError(queue, `Ses kaynağı açılamadı: ${err2.message}`);
                    queue._isPreparingTrack = false;
                    this._skipToNextInStream(queue);
                    return;
                }
            }

            if (queue._destroyed || !queue.audioPlayer) {
                queue.killProcess();
                return;
            }

            // Çal!
            queue.audioPlayer.play(resource);

            // Yeniden deneme sırasında ikinci kez "Şimdi Çalıyor" kartı gönderme
            if (attempt === 0) {
                // Voice Channel Status'u şarkı adına güncelle
                this._updateVoiceChannelStatus(queue, `🎵 ${track.title}`);

                // "Şimdi Çalıyor" mesajı gönder
                this._sendNowPlaying(queue, track);
            }

        } catch (error: any) {
            console.error(`❌ [Müzik] Ses akış hatası:`, error.message);
            if (!queue._destroyed) {
                this._sendError(queue, `Şarkı yüklenirken hata: ${error.message}`);
                queue._isPreparingTrack = false;
                // Sonraki şarkıya geç
                this._skipToNextInStream(queue);
            }
        }
    }

    /**
     * _streamTrack içinden hata durumunda sonraki şarkıya geçer.
     * _handleTrackEnd'i çağırmaz çünkü _isHandlingEnd kilidi çakışabilir.
     */
    _skipToNextInStream(queue: any) {
        if (!queue || queue._destroyed) return;
        this._recordPlaylistListening(queue.guildId);
        if (queue.tracks.length > 0) {
            queue.current = queue.tracks.shift();
            this._streamTrack(queue).catch((err) => {
                console.error('❌ [Müzik] Sonraki şarkıya geçiş hatası:', err);
            });
        } else {
            // Sıra bitti
            queue.isPlaying = false;
            queue.current = null;
            queue.playlistOwner = null;
            this._updateVoiceChannelStatus(queue, '');
            this._sendEmbed(queue, 0xFF6B6B, `${EMOJIS.INFO} Sıradaki tüm şarkılar çalındı! Yeni şarkı eklemek için \`/play\` komutunu kullan.`);

            setTimeout(() => {
                const q = this.queues.get(queue.guildId);
                if (q && !q.isPlaying) {
                    this.stop(queue.guildId);
                }
            }, 60000);
        }
    }

    /**
     * Şarkı bittiğinde sonraki şarkıya geç
     */
    _handleTrackEnd(guildId: any) {
        const queue = this.queues.get(guildId);
        if (!queue || queue._destroyed || !queue.isPlaying) return;
        if (!queue.connection || queue.connection.state.status === VoiceConnectionStatus.Destroyed || queue.connection.state.status === VoiceConnectionStatus.Disconnected) {
            this.stop(guildId);
            return;
        }

        // Dinlenme süresini kaydet
        this._recordPlaylistListening(guildId);

        if (queue._streamFailed && queue.tracks.length === 0) {
            queue.isPlaying = false;
            queue.current = null;
            queue.playlistOwner = null;
            this._updateVoiceChannelStatus(queue, '');
            return;
        }

        // Çift tetiklenmeyi ve şarkı atlamasını engellemek için kilit kontrolü
        if (queue._isHandlingEnd) return;
        queue._isHandlingEnd = true;

        const unlock = () => {
            if (queue) queue._isHandlingEnd = false;
        };

        try {
            // Tekrar modu — aynı şarkıyı tekrar çal
            if (queue.loop && queue.current) {
                this._streamTrack(queue).catch(() => {}).finally(unlock);
                return;
            }

            // Sıra tekrar modu — biteni sıraya geri ekle
            if (queue.loopQueue && queue.current) {
                queue.tracks.push(queue.current);
            }

            // Sıradaki şarkıya geç
            if (queue.tracks.length > 0) {
                queue.current = queue.tracks.shift();
                this._streamTrack(queue).catch(() => {}).finally(unlock);
            } else {
                // Sıra bitti
                queue.isPlaying = false;
                queue.current = null;
                queue.playlistOwner = null;
                unlock();

                // Voice Channel Status'u temizle
                this._updateVoiceChannelStatus(queue, '');

                this._sendEmbed(queue, 0xFF6B6B, `${EMOJIS.INFO} Sıradaki tüm şarkılar çalındı! Yeni şarkı eklemek için \`/play\` komutunu kullan.`);

                // 60 saniye sonra kanaldan ayrıl
                setTimeout(() => {
                    const q = this.queues.get(guildId);
                    if (q && !q.isPlaying) {
                        this.stop(guildId);
                    }
                }, 60000);
            }
        } catch (err: any) {
            unlock();
            console.error('🎵 _handleTrackEnd hatası:', err);
        }
    }

    // ——————————————————————————————————————————————
    //  KONTROL FONKSİYONLARI
    // ——————————————————————————————————————————————

    /** Şarkıyı atla */
    skip(guildId: any) {
        const queue = this.queues.get(guildId);
        if (!queue || !queue.audioPlayer || queue._destroyed) return false;
        this._recordPlaylistListening(guildId);
        queue.previousTrack = queue.current;
        queue._isHandlingEnd = false; // Manuel atlamada kilidi kaldır
        queue.audioPlayer.stop(); // Idle event'i tetikler → sonraki şarkıya geçer
        return true;
    }

    /** Duraklat */
    pause(guildId: any) {
        const queue = this.queues.get(guildId);
        if (!queue || !queue.audioPlayer || queue._destroyed) return false;
        queue.audioPlayer.pause();
        return true;
    }

    /** Devam ettir */
    resume(guildId: any) {
        const queue = this.queues.get(guildId);
        if (!queue || !queue.audioPlayer || queue._destroyed) return false;
        queue.audioPlayer.unpause();
        return true;
    }

    /**
     * Şarkıyı belirtilen saniyeye anında sar (sıfır gecikmeli FFmpeg OggOpus motoru)
     * @param {string} guildId - Sunucu ID
     * @param {number} seekSeconds - Sarılacak hedef saniye (0 = en başa sar)
     * @returns {boolean} Başarılı mı
     */
    async seek(guildId: any, seekSeconds: any) {
        const queue = this.queues.get(guildId);
        if (!queue || !queue.audioPlayer || !queue.current || queue._destroyed) return false;

        const track = queue.current;
        if (!track.url) return false;

        // Toplam süre kontrolü
        const totalSec = track.durationMs ? Math.floor(track.durationMs / 1000) : 0;
        seekSeconds = Math.max(0, Math.floor(seekSeconds));
        if (totalSec > 0 && seekSeconds >= totalSec) seekSeconds = Math.max(0, totalSec - 2);

        const { spawn } = require('child_process');
        const ffmpegPath = this._resolveFfmpegPath();
        const ytdlPath = this._resolveYtdlpPath();

        try {
            queue.killProcess();

            const ytdlProc = spawn(ytdlPath, this._buildYtdlpArgs(track.url), { stdio: ['ignore', 'pipe', 'pipe'] });

            const ff = spawn(ffmpegPath, [
                '-ss', String(seekSeconds),
                '-i', 'pipe:0',
                '-analyzeduration', '0',
                '-loglevel', 'error',
                '-c:a', 'libopus',
                '-b:a', '128k',
                '-ar', '48000',
                '-ac', '2',
                '-f', 'opus',
                'pipe:1'
            ], { stdio: ['pipe', 'pipe', 'pipe'] });

            let ytdlStderr = '';
            let ffStderr = '';
            ytdlProc.stderr.on('data', (d: any) => { ytdlStderr += d.toString(); });
            ff.stderr.on('data', (d: any) => { ffStderr += d.toString(); });
            ytdlProc.on('close', (code: any) => {
                if (code && code !== 0 && !queue._destroyed && queue.currentProcesses.includes(ytdlProc)) {
                    console.error(`[Müzik] yt-dlp seek çıkış kodu ${code} (${track.title}): ${ytdlStderr.trim() || 'bilinmeyen hata'}`);
                }
            });
            ff.on('close', (code: any) => {
                if (code && code !== 0 && !queue._destroyed && queue.currentProcesses.includes(ff)) {
                    console.error(`[Müzik] FFmpeg seek çıkış kodu ${code} (${track.title}): ${ffStderr.trim() || 'bilinmeyen hata'}`);
                }
            });

            ytdlProc.stdout.on('error', () => {});
            ytdlProc.on('error', (err: any) => console.error(`[Müzik] yt-dlp seek hata: ${err.message}`));
            ff.stdin.on('error', () => {});
            ff.stdout.on('error', () => {});
            ff.on('error', (err: any) => console.error(`[Müzik] FFmpeg Seek Hata: ${err.message}`));

            ytdlProc.stdout.pipe(ff.stdin);

            queue.currentProcesses = [ytdlProc, ff];
            queue.currentProcess = ff;

            const resource = createAudioResource(ff.stdout, {
                inputType: StreamType.OggOpus,
                inlineVolume: false
            });

            queue._seekOffsetMs = seekSeconds * 1000;
            queue.audioPlayer.play(resource);
            console.log(`⚡ [Müzik] "${track.title}" şarkısı ${seekSeconds}. saniyeye sarıldı!`);
            return true;
        } catch (err: any) {
            console.error(`❌ [Müzik] Seek hatası (${seekSeconds}s):`, err.message);
            return false;
        }
    }

    /** Durdur ve kanaldan ayrıl */
    stop(guildId: any) {
        const queue = this.queues.get(guildId);
        if (queue) {
            this._recordPlaylistListening(guildId);
            // Voice Channel Status'u temizle
            this._updateVoiceChannelStatus(queue, '');
            queue._destroyed = true;
            queue.isPlaying = false;
            queue.tracks = [];
            queue.current = null;
            queue.playlistOwner = null;
            queue.killProcess();

            if (queue.audioPlayer) {
                try {
                    queue.audioPlayer.stop(true);
                } catch (e: any) {}
            }
            if (queue.connection && queue.connection.state.status !== VoiceConnectionStatus.Destroyed) {
                try {
                    queue.connection.destroy();
                } catch (e: any) {}
            }
        }
        try {
            const conn = getVoiceConnection(guildId);
            if (conn && conn.state.status !== VoiceConnectionStatus.Destroyed) {
                conn.destroy();
            }
        } catch (e: any) {}
        this._cleanup(guildId);
        return true;
    }

    /** Sırayı getir */
    getQueue(guildId: any) {
        return this.queues.get(guildId) || null;
    }

    /** Tekrar modunu aç/kapat */
    toggleLoop(guildId: any) {
        const queue = this.queues.get(guildId);
        if (!queue) return null;
        queue.loop = !queue.loop;
        if (queue.loop) queue.loopQueue = false;
        return queue.loop;
    }

    /** Sıra tekrar modunu aç/kapat */
    toggleLoopQueue(guildId: any) {
        const queue = this.queues.get(guildId);
        if (!queue) return null;
        queue.loopQueue = !queue.loopQueue;
        if (queue.loopQueue) queue.loop = false;
        return queue.loopQueue;
    }

    /** Sıradaki bir şarkıyı kaldır */
    removeTrack(guildId: any, index: any) {
        const queue = this.queues.get(guildId);
        if (!queue || index < 0 || index >= queue.tracks.length) return null;
        return queue.tracks.splice(index, 1)[0];
    }

    /** Sırayı karıştır */
    shuffle(guildId: any) {
        const queue = this.queues.get(guildId);
        if (!queue || queue.tracks.length < 2) return false;
        for (let i = queue.tracks.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [queue.tracks[i], queue.tracks[j]] = [queue.tracks[j], queue.tracks[i]];
        }
        return true;
    }

    /** Sırayı temizle */
    clearQueue(guildId: any) {
        const queue = this.queues.get(guildId);
        if (!queue) return false;
        queue.tracks = [];
        return true;
    }

    // ——————————————————————————————————————————————
    //  HASSAS VE DOĞRULANMIŞ ŞARKI SÖZÜ MOTORU
    // ——————————————————————————————————————————————

    _normalizeBasic(str: any) {
        if (!str) return '';
        return str
            .toLowerCase()
            .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/İ/g, 'i')
            .replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u')
            .replace(/[^a-z0-9\s]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    _levenshtein(a: any, b: any) {
        const matrix = [];
        for (let i = 0; i <= b.length; i++) matrix[i] = [i];
        for (let j = 0; j <= a.length; j++) matrix[0][j] = j;
        for (let i = 1; i <= b.length; i++) {
            for (let j = 1; j <= a.length; j++) {
                if (b.charAt(i - 1) === a.charAt(j - 1)) {
                    matrix[i][j] = matrix[i - 1][j - 1];
                } else {
                    matrix[i][j] = Math.min(
                        matrix[i - 1][j - 1] + 1,
                        matrix[i][j - 1] + 1,
                        matrix[i - 1][j] + 1
                    );
                }
            }
        }
        return matrix[b.length][a.length];
    }

    _stringSimilarity(s1: any, s2: any) {
        const n1 = this._normalizeBasic(s1);
        const n2 = this._normalizeBasic(s2);
        if (!n1 || !n2) return 0;
        if (n1 === n2) return 1.0;
        
        const words1 = n1.split(' ').filter(Boolean);
        const words2 = n2.split(' ').filter(Boolean);
        if (words1.join('') === words2.join('')) return 1.0;

        // Ana Sanatçı (Primary Artist) / Featuring karşılaştırması
        const primary1 = n1.split(/\s+(?:feat|ft|with|prod|and|ve|x)\s+/i)[0].trim();
        const primary2 = n2.split(/\s+(?:feat|ft|with|prod|and|ve|x)\s+/i)[0].trim();
        if (primary1 && primary2 && primary1 === primary2) {
            return 0.95;
        }

        const maxLen = Math.max(n1.length, n2.length);
        const dist = this._levenshtein(n1, n2);
        const levScore = Math.max(0, 1 - (dist / maxLen));
        
        const set1 = new Set(words1);
        const set2 = new Set(words2);
        let intersection = 0;
        for (const w of set1) {
            if (set2.has(w)) intersection++;
        }
        const union = new Set([...words1, ...words2]).size;
        const jaccard = union > 0 ? intersection / union : 0;

        let containmentScore = 0;
        const minLen = Math.min(n1.length, n2.length);
        const lengthRatio = minLen / maxLen;
        if (n1.length >= 3 && n2.length >= 3 && lengthRatio >= 0.6) {
            if (n1.startsWith(n2) || n2.startsWith(n1) || n1.includes(n2) || n2.includes(n1)) {
                containmentScore = 0.85 * lengthRatio;
            }
        }
        
        return Math.max(levScore, jaccard, containmentScore);
    }

    _parseTitleAndArtist(rawTitle: any, rawAuthor = '') {
        const KNOWN_PUBLISHERS = new Set([
            'netd muzik', 'netd', 'vevo', 'topic', 'records', 'entertainment', 'music', 'label', 
            'official', 'channel', 'tv', 'media', 'sound', 'audio', 'studio', 'trap nation', 
            'trap city', 'grm daily', 'lyrical lemonade', 'spinnin records', 'sony music', 
            'warner music', 'universal music', 'ultra records', 'atlantic records', '3 adim muzik', 
            'dmc', 'avrupa muzik', 'poll production', 'dokuzsekiz muzik', 'wovie', 'hypers music', 
            'ghetto muzik', 'pasaj muzik', 'dmc muzik', 'bkm', 'kalan muzik', 'elenor muzik',
            'esen muzik', 'yeni dunya muzik', 'fa muzik', 'seyhan muzik', 'fontana', 'interscope',
            'columbia', 'republic records', 'def jam', 'rca records', 'epic records', 'parlophone',
            'virgin records', 'capitol records', 'geffen records', 'island records', 'polydor'
        ]);

        let title = String(rawTitle || '').trim();
        let author = String(rawAuthor || '').trim();

        author = author
            .replace(/\s*-\s*Topic$/i, '')
            .replace(/VEVO$/i, '')
            .replace(/Official\s*(?:Channel|Artist|Music)?$/i, '')
            .trim();

        const normAuthor = this._normalizeBasic(author);
        const isAuthorPublisher = KNOWN_PUBLISHERS.has(normAuthor) || 
            normAuthor.includes('records') || 
            normAuthor.includes('muzik') || 
            normAuthor.includes('production') || 
            normAuthor.includes('entertainment') ||
            normAuthor.includes('vevo') ||
            normAuthor === 'bilinmiyor' ||
            !author;

        let cleaned = title
            .replace(/[:;]-?[\)\(\[\]DdPpOo\|3><\/\\}{]+/g, ' ')
            .replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, ' ')
            .replace(/\[\s*(?:(?:official|resmi|music|video|audio|clip|visualizer|lyric\s*video|klip|canli|live|hd|hq|4k|8k|karaoke|remastered?|acoustic|akustik|slowed|reverb|speed\s*up|sped\s*up|nightcore|8d\s*audio|turkce\s*sozleri|altyazili|lyrics?|sozleri|sozler)\s*[-+/&|,]?\s*)+\]/gi, '')
            .replace(/\(\s*(?:(?:official|resmi|music|video|audio|clip|visualizer|lyric\s*video|klip|canli|live|hd|hq|4k|8k|karaoke|remastered?|acoustic|akustik|slowed|reverb|speed\s*up|sped\s*up|nightcore|8d\s*audio|turkce\s*sozleri|altyazili|lyrics?|sozleri|sozler)\s*[-+/&|,]?\s*)+\)/gi, '')
            .replace(/\(\s*(?:Clip\s*Officiel|Video\s*Oficial|Video\s*Clip|Music\s*Video)\s*\)/gi, '')
            .replace(/\[\s*(?:Clip\s*Officiel|Video\s*Oficial|Video\s*Clip|Music\s*Video)\s*\]/gi, '')
            .replace(/\(\s*(?:Prod\.?|prod\.?|produced by|beat by|mixed by|remix by|edit by)\s*(?:by)?\s*.*?\)/gi, '')
            .replace(/\[\s*(?:Prod\.?|prod\.?|produced by|beat by|mixed by|remix by|edit by)\s*(?:by)?\s*.*?\]/gi, '')
            // Parantez dışındaki "prod. X", "produced by X", "beat by X" eklerini de temizle
            .replace(/\s+(?:prod\.?|produced\s+by|beat\s+by|mixed\s+by)\s+[^\-\(\[\|]+$/gi, '')
            .replace(/【.*?】/g, '')
            .replace(/「.*?」/g, '')
            .replace(/『.*?』/g, '')
            .replace(/［.*?］/g, '')
            .replace(/\|\s*(?:Official|4K|HD|HQ|202\d).*$/gi, '')
            .replace(/\s*-\s*Topic$/gi, '')
            .replace(/\s+/g, ' ')
            .trim();

        const delimiters = [' - ', ' – ', ' — ', ' | ', ' • ', ' // '];
        let extractedArtist = '';
        let extractedTitle = cleaned;

        for (const delim of delimiters) {
            if (cleaned.includes(delim)) {
                const parts = cleaned.split(delim);
                if (parts.length >= 2) {
                    extractedArtist = parts[0].trim();
                    extractedTitle = parts.slice(1).join(delim).trim();
                    break;
                }
            }
        }

        // Eğer standart ayraç yoksa ama başlıkta 2+ boşluk varsa
        if (!extractedArtist && /\s{2,}/.test(title)) {
            const spaceParts = title.split(/\s{2,}/).map(s => s.trim()).filter(Boolean);
            if (spaceParts.length >= 2) {
                extractedArtist = spaceParts[0];
                extractedTitle = spaceParts.slice(1).join(' ');
            }
        }

        let cleanArtist = '';
        let cleanTitle = '';

        if (extractedArtist) {
            cleanArtist = extractedArtist;
            cleanTitle = extractedTitle;
        } else {
            cleanArtist = isAuthorPublisher ? '' : author;
            cleanTitle = cleaned;
        }

        const cleanFeaturing = (str: any) => {
            return str
                .replace(/\((?:ft\.?|feat\.?|featuring|duet)\s+.*?\)/gi, '')
                .replace(/\[(?:ft\.?|feat\.?|featuring|duet)\s+.*?\]/gi, '')
                .replace(/(?:ft\.?|feat\.?|featuring|duet)\s+.*$/gi, '')
                .replace(/\s+/g, ' ')
                .trim();
        };

        return {
            cleanTitle: cleanTitle.replace(/\(\s*\)/g, '').replace(/\[\s*\]/g, '').trim(),
            cleanArtist: cleanArtist.replace(/\(\s*\)/g, '').replace(/\[\s*\]/g, '').trim(),
            searchTitle: cleanFeaturing(cleanTitle).replace(/\(\s*\)/g, '').replace(/\[\s*\]/g, '').trim(),
            rawAuthor: author
        };
    }

    /**
     * Şarkı başlığı ve video yazarından akıllı alternatif arama varyasyonları üretir
     */
    _generateLyricsCandidates(rawTitle: any, rawAuthor = '') {
        const parsed = this._parseTitleAndArtist(rawTitle, rawAuthor);
        const { cleanTitle, cleanArtist, searchTitle } = parsed;
        const candidates: any[] = [];
        const seen = new Set();

        const addCandidate = (title: any, artist: any, note = '') => {
            const t = String(title || '').trim().replace(/\(\s*\)/g, '').replace(/\[\s*\]/g, '').trim();
            const a = String(artist || '').trim().replace(/\(\s*\)/g, '').replace(/\[\s*\]/g, '').trim();
            if (!t || t.length < 1) return;
            const key = `${t.toLowerCase()}:::${a.toLowerCase()}`;
            if (!seen.has(key)) {
                seen.add(key);
                candidates.push({ title: t, artist: a, note });
            }
        };

        // 1. Birincil temizlenmiş başlık ve sanatçı
        addCandidate(cleanTitle, cleanArtist, 'Birincil');

        // 1b. Çoklu sanatçı varsa ("TAI X KILLOKI", "A & B", "A, B") ilk/tekil sanatçılarla dene
        const splitArtists = cleanArtist
            .split(/\s+(?:x|×|&|and|ve|ft\.?|feat\.?|featuring)\s+|,\s*/i)
            .map((a) => a.trim())
            .filter((a) => a.length >= 2 && a.toLowerCase() !== cleanArtist.toLowerCase());
        for (const singleArtist of splitArtists) {
            addCandidate(cleanTitle, singleArtist, 'Tekil Sanatçı');
            if (searchTitle && searchTitle !== cleanTitle) {
                addCandidate(searchTitle, singleArtist, 'Tekil Sanatçı (Düetsiz)');
            }
        }

        // 2. Düetsiz/Featsiz sade başlık
        if (searchTitle && searchTitle !== cleanTitle) {
            addCandidate(searchTitle, cleanArtist, 'Düetsiz');
        }

        // 3. Parantez içi temizlenmiş başlık (örn: "ŞEHRİM BEREKETLİ (Ba Sing Se)" -> "ŞEHRİM BEREKETLİ")
        const strippedParentheses = cleanTitle.replace(/[\(\[\{][^\)\]\}]*[\)\]\}]/g, '').replace(/\s+/g, ' ').trim();
        if (strippedParentheses && strippedParentheses !== cleanTitle && strippedParentheses.length > 2) {
            addCandidate(strippedParentheses, cleanArtist, 'Parantezsiz');
        }

        // 4. Parantez içi alt başlık (örn: "(Ba Sing Se)" -> "Ba Sing Se")
        const parenMatch = cleanTitle.match(/[\(\[\{]([^\)\]\}]+)[\)\]\}]/);
        if (parenMatch && parenMatch[1]) {
            const subTitle = parenMatch[1].trim();
            if (subTitle.length > 2 && !/official|video|klip|remix|edit|prod|lyric/i.test(subTitle)) {
                addCandidate(subTitle, cleanArtist, 'Alt Başlık');
            }
        }

        // 5. Ters kombinasyon ("Şarkı - Sanatçı" ters girilmişse)
        if (cleanArtist && cleanArtist.toLowerCase() !== 'bilinmiyor' && cleanArtist.length > 1) {
            addCandidate(cleanArtist, cleanTitle, 'Ters Sıralama');
            if (strippedParentheses && strippedParentheses !== cleanTitle) {
                addCandidate(cleanArtist, strippedParentheses, 'Ters Sıralama (Parantezsiz)');
            }
        }

        // 6. Ham Video Yazarından (Kanal/Sanatçı) türetme
        if (rawAuthor && rawAuthor.toLowerCase() !== 'bilinmiyor' && rawAuthor.toLowerCase() !== cleanArtist.toLowerCase()) {
            const normAuth = this._normalizeBasic(rawAuthor);
            const isGeneric = normAuth.includes('records') || normAuth.includes('muzik') || normAuth.includes('production') || normAuth.includes('entertainment');
            if (!isGeneric) {
                addCandidate(cleanTitle, rawAuthor, 'Kanal/Sanatçı');
                if (strippedParentheses) {
                    addCandidate(strippedParentheses, rawAuthor, 'Kanal/Sanatçı (Parantezsiz)');
                }
            }
        }

        // 7. Sanatçısız serbest arama (Fuzzy / Global arama için)
        addCandidate(cleanTitle, '', 'Sadece Şarkı Adı');
        if (strippedParentheses && strippedParentheses !== cleanTitle) {
            addCandidate(strippedParentheses, '', 'Sadece Temiz Başlık');
        }

        return candidates;
    }

    _scoreLyricsCandidate(candidate: any, targetTitle: any, targetArtist: any, targetDurationSec = 0) {
        const cTitle = candidate.trackName || candidate.title || candidate.name || '';
        const cArtist = candidate.artistName || candidate.artist || candidate.artists?.[0]?.name || candidate.artist_name || candidate.artist_names || candidate.primary_artist?.name || '';
        const cDuration = candidate.duration || candidate.durationSec || candidate.lrcDuration || 0;

        // Başlık parantez temizleme (örn: "Manifest (Arem" -> "Manifest")
        const cleanCandTitle = cTitle.replace(/[\(\[\{].*$/g, '').trim() || cTitle;
        const cleanTargTitle = targetTitle.replace(/[\(\[\{].*$/g, '').trim() || targetTitle;

        const rawTitleSim = this._stringSimilarity(targetTitle, cTitle);
        const cleanTitleSim = this._stringSimilarity(cleanTargTitle, cleanCandTitle);
        
        // Kelime bazlı kapsama kontrolü (Containment)
        const targNorm = this._normalizeBasic(cleanTargTitle);
        const candNorm = this._normalizeBasic(cleanCandTitle);
        const containsScore = (targNorm && candNorm && (targNorm.includes(candNorm) || candNorm.includes(targNorm))) ? 0.85 : 0;

        const titleSim = Math.max(rawTitleSim, cleanTitleSim, containsScore);
        
        let artistSim = 1.0;
        if (targetArtist && targetArtist.toLowerCase() !== 'bilinmiyor' && targetArtist.trim().length > 0) {
            artistSim = this._stringSimilarity(targetArtist, cArtist);
            const targetWords = this._normalizeBasic(targetArtist).split(' ').filter((w: any) => w.length > 2 && w !== 'and');
            const cWords = this._normalizeBasic(cArtist).split(' ').filter((w: any) => w.length > 2 && w !== 'and');
            const hasCommonWord = targetWords.some((tw: any) => cWords.includes(tw));
            if (hasCommonWord && artistSim < 0.6) {
                artistSim = 0.80;
            }
            if (this._normalizeBasic(cArtist).includes(this._normalizeBasic(targetArtist)) || this._normalizeBasic(targetArtist).includes(this._normalizeBasic(cArtist))) {
                artistSim = Math.max(artistSim, 0.85);
            }
        } else {
            artistSim = 0.75;
        }

        let durationScore = 1.0;
        if (targetDurationSec > 30 && cDuration > 30) {
            const diff = Math.abs(cDuration - targetDurationSec);
            if (diff <= 5) durationScore = 1.0;
            else if (diff <= 15) durationScore = 0.9;
            else if (diff <= 35) durationScore = 0.75;
            else if (diff <= 60) durationScore = 0.45;
            else durationScore = 0.1;
        }

        // Katı Doğrulama: Başlık benzerliği yetersizse veya sanatçı biliniyorken eşleşmiyorsa doğrudan reddet
        if (titleSim < 0.50) return 0;
        if (targetArtist && targetArtist.toLowerCase() !== 'bilinmiyor' && artistSim < 0.30) return 0;

        const syncedBonus = candidate.syncedLyrics ? 5 : 0;

        return (titleSim * 50) + (artistSim * 35) + (durationScore * 15) + syncedBonus;
    }

    /**
     * Şarkı sözlerini çeker — Çoklu Web Sitesi (Genius, LRCLIB, Musixmatch, lyrics.ovh) ve Akıllı Alternatif Arama Motoru
     */
    async fetchLyrics(rawTitle: any, rawAuthor = '', durationSec = 0) {
        if (!rawTitle) return null;

        const searchCandidates = this._generateLyricsCandidates(rawTitle, rawAuthor);
        const dur = Math.round(durationSec || 0);

        // ——— 1. LRCLIB Motoru ———
        const fetchFromLRCLIB = async (tTitle: any, tArtist: any) => {
            try {
                const queries = [];
                if (tArtist) {
                    if (dur > 30) queries.push(`https://lrclib.net/api/get?artist_name=${encodeURIComponent(tArtist)}&track_name=${encodeURIComponent(tTitle)}&duration=${dur}`);
                    queries.push(`https://lrclib.net/api/get?artist_name=${encodeURIComponent(tArtist)}&track_name=${encodeURIComponent(tTitle)}`);
                    queries.push(`https://lrclib.net/api/search?track_name=${encodeURIComponent(tTitle)}&artist_name=${encodeURIComponent(tArtist)}`);
                    queries.push(`https://lrclib.net/api/search?q=${encodeURIComponent(tArtist + ' ' + tTitle)}`);
                }
                queries.push(`https://lrclib.net/api/search?q=${encodeURIComponent(tTitle)}`);

                let bestMatch: any = null;
                let highestScore = 0;

                for (const url of queries) {
                    try {
                        const res = await fetch(url, { headers: { 'User-Agent': 'NexusMusic Bot v2.0' }, signal: AbortSignal.timeout(3500) });
                        if (!res.ok) continue;
                        const data: any = await res.json();
                        const items = Array.isArray(data) ? data : (data ? [data] : []);

                        for (const item of items) {
                            if (!item || (!item.syncedLyrics && !item.plainLyrics)) continue;
                            const score = this._scoreLyricsCandidate(item, tTitle, tArtist, dur);
                            if (score >= 60 && score > highestScore) {
                                highestScore = score;
                                bestMatch = {
                                    title: item.trackName || tTitle,
                                    artist: item.artistName || tArtist || 'Bilinmiyor',
                                    lyrics: item.plainLyrics ? item.plainLyrics.trim() : item.syncedLyrics.trim(),
                                    syncedLyrics: item.syncedLyrics ? item.syncedLyrics.trim() : null,
                                    lrcDuration: item.duration || 0,
                                    source: item.syncedLyrics ? 'LRCLIB (Canlı Senkronize)' : 'LRCLIB',
                                    isSynced: !!item.syncedLyrics,
                                    score
                                };
                                if (score >= 90 && bestMatch.syncedLyrics) return bestMatch;
                            }
                        }
                        if (bestMatch && bestMatch.syncedLyrics && bestMatch.score >= 80) return bestMatch;
                    } catch (e: any) {}
                }
                return bestMatch;
            } catch (e: any) {
                return null;
            }
        };

        // ——— 2. Musixmatch Motoru ———
        const fetchFromMusixmatch = async (tTitle: any, tArtist: any) => {
            try {
                const mxToken = process.env.MUSIXMATCH_TOKEN;
                if (!mxToken) return null;
                const searchUrl = `https://apic-desktop.musixmatch.com/ws/1.1/macro.subtitles.get?format=json&q_track=${encodeURIComponent(tTitle)}&q_artist=${encodeURIComponent(tArtist || '')}&user_language=tr&namespace=lyrics_richsynched&app_id=web-desktop-app-v1.0&usertoken=${encodeURIComponent(mxToken)}`;
                const res = await fetch(searchUrl, {
                    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
                    signal: AbortSignal.timeout(3500)
                });
                if (res.ok) {
                    const data: any = await res.json();
                    const body = data?.message?.body?.macro_calls;
                    if (body) {
                        const trackData = body['matcher.track.get']?.message?.body?.track;
                        const lyricsData = body['track.lyrics.get']?.message?.body?.lyrics;
                        const subtitlesData = body['track.subtitles.get']?.message?.body?.subtitle_list?.[0]?.subtitle;

                        if (trackData && (subtitlesData?.subtitle_body || lyricsData?.lyrics_body)) {
                            const score = this._scoreLyricsCandidate({ trackName: trackData.track_name, artistName: trackData.artist_name, duration: trackData.track_length }, tTitle, tArtist, dur);
                            if (score < 60) return null;

                            const subtitleBody = subtitlesData?.subtitle_body;
                            const plainText = lyricsData?.lyrics_body?.trim().replace(/\*{7}.*$/s, '').trim();

                            let syncedLrc = null;
                            if (subtitleBody) {
                                try {
                                    const subtitleJson = JSON.parse(subtitleBody);
                                    if (Array.isArray(subtitleJson) && subtitleJson.length > 0) {
                                        syncedLrc = subtitleJson.map(line => {
                                            const totalSec = line.time?.total || 0;
                                            const min = Math.floor(totalSec / 60);
                                            const sec = Math.floor(totalSec % 60);
                                            const ms = Math.floor((totalSec % 1) * 100);
                                            const timeTag = `[${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(ms).padStart(2, '0')}]`;
                                            return `${timeTag}${line.text || ''}`;
                                        }).join('\n');
                                    }
                                } catch (jsonErr: any) {}
                            }

                            return {
                                title: trackData.track_name || tTitle,
                                artist: trackData.artist_name || tArtist || 'Bilinmiyor',
                                lyrics: plainText || subtitleBody,
                                syncedLyrics: syncedLrc,
                                source: syncedLrc ? 'Musixmatch (Canlı Senkronize)' : 'Musixmatch',
                                isSynced: !!syncedLrc,
                                score
                            };
                        }
                    }
                }
            } catch (e: any) {}
            return null;
        };

        // ——— 3. Genius Motoru ———
        const fetchFromGenius = async (tTitle: any, tArtist: any) => {
            try {
                const queries = [];
                if (tArtist) queries.push(`${tArtist} ${tTitle}`);
                queries.push(tTitle);

                for (const q of queries) {
                    const endpoint = `https://genius.com/api/search/multi?q=${encodeURIComponent(q)}`;
                    const res = await fetch(endpoint, {
                        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36' },
                        signal: AbortSignal.timeout(3500)
                    });
                    if (!res.ok) continue;
                    const data: any = await res.json();
                    const hits = data.response?.sections?.find((s: any) => s.type === 'song')?.hits || [];
                    
                    for (const h of hits) {
                        const song = h.result;
                        if (!song) continue;
                        const isTrans = song.title?.toLowerCase().includes('(english translation)') || song.primary_artist?.name === 'Genius English Translations';
                        if (isTrans) continue;

                        const score = this._scoreLyricsCandidate(song, tTitle, tArtist, dur);
                        if (score < 60) continue;

                        const htmlRes = await fetch(song.url, {
                            headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
                            signal: AbortSignal.timeout(3500)
                        });
                        if (!htmlRes.ok) continue;
                        const html = await htmlRes.text();
                        
                        const containerIndices = [];
                        const regexContainer = /<div[^>]*data-lyrics-container="true"[^>]*>/g;
                        let cMatch;
                        while ((cMatch = regexContainer.exec(html)) !== null) {
                            containerIndices.push(cMatch.index);
                        }

                        const containerTexts = [];
                        for (const startIndex of containerIndices) {
                            let depth = 0;
                            let pos = startIndex;
                            let containerEnd = -1;
                            while (pos < html.length) {
                                const nextOpen = html.indexOf('<div', pos);
                                const nextClose = html.indexOf('</div>', pos);
                                if (nextClose === -1) break;
                                if (nextOpen !== -1 && nextOpen < nextClose) {
                                    depth++;
                                    pos = nextOpen + 4;
                                } else {
                                    depth--;
                                    pos = nextClose + 6;
                                    if (depth === 0) {
                                        containerEnd = pos;
                                        break;
                                    }
                                }
                            }
                            if (containerEnd !== -1) {
                                containerTexts.push(html.substring(startIndex, containerEnd));
                            }
                        }

                        if (containerTexts.length > 0) {
                            let lyricsText = containerTexts.join('\n')
                                .replace(/<br\s*\/?>/gi, '\n')
                                .replace(/<[^>]+>/g, '')
                                .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ')
                                .trim();

                            lyricsText = lyricsText
                                .replace(/^\d+\s+Contributors?.*?\n/gi, '')
                                .replace(/^.*Contributors.*?Lyrics\n?/gi, '')
                                .replace(/\d*Embed$/gi, '')
                                .replace(/You might also like/gi, '')
                                .trim();

                            if (lyricsText.length > 20) {
                                return {
                                    title: song.title || tTitle,
                                    artist: song.artist_names || song.primary_artist?.name || tArtist || 'Bilinmiyor',
                                    lyrics: lyricsText,
                                    syncedLyrics: null,
                                    source: 'Genius',
                                    isSynced: false,
                                    score
                                };
                            }
                        }
                    }
                }
                return null;
            } catch (e: any) {
                return null;
            }
        };

        // ——— 4. lyrics.ovh Motoru ———
        const fetchFromLyricsOvh = async (tTitle: any, tArtist: any) => {
            try {
                if (!tArtist || tArtist.toLowerCase() === 'bilinmiyor') return null;
                const res = await fetch(`https://api.lyrics.ovh/v1/${encodeURIComponent(tArtist)}/${encodeURIComponent(tTitle)}`, { signal: AbortSignal.timeout(3000) });
                if (res.ok) {
                    const data: any = await res.json();
                    if (data && data.lyrics && data.lyrics.trim().length > 20) {
                        return {
                            title: tTitle,
                            artist: tArtist,
                            lyrics: data.lyrics.trim(),
                            syncedLyrics: null,
                            source: 'lyrics.ovh',
                            isSynced: false,
                            score: 75
                        };
                    }
                }
            } catch (e: any) {}
            return null;
        };

        // ——— TÜM ADAYLARI SIRAYLA AKILLI ARAMA İLE DENEME ———
        for (let i = 0; i < searchCandidates.length; i++) {
            const cand = searchCandidates[i];
            if (i > 0) {
                console.log(`🎵 [Şarkı Sözü] 🔄 Alternatif arama deneniyor (${cand.note}): "${cand.title}" — "${cand.artist}"`);
            }

            const [lrclibRes, musixmatchRes, geniusRes, ovhRes] = await Promise.allSettled([
                fetchFromLRCLIB(cand.title, cand.artist),
                fetchFromMusixmatch(cand.title, cand.artist),
                fetchFromGenius(cand.title, cand.artist),
                fetchFromLyricsOvh(cand.title, cand.artist)
            ]);

            const lrclibResult = lrclibRes.status === 'fulfilled' ? lrclibRes.value : null;
            const musixmatchResult = musixmatchRes.status === 'fulfilled' ? musixmatchRes.value : null;
            const geniusResult = geniusRes.status === 'fulfilled' ? geniusRes.value : null;
            const ovhResult = ovhRes.status === 'fulfilled' ? ovhRes.value : null;

            // 1. ÖNCELİK: GENIUS (Doğrulanmış Sözler)
            if (geniusResult && geniusResult.lyrics && geniusResult.score >= 60) {
                const syncedLrc = lrclibResult?.syncedLyrics || musixmatchResult?.syncedLyrics || null;
                const lrcDur = lrclibResult?.lrcDuration || 0;
                console.log(`🎵 [Şarkı Sözü] ✅ GENIUS Doğrulandı: "${geniusResult.title}" — "${geniusResult.artist}" (Skor: ${geniusResult.score.toFixed(1)}${syncedLrc ? ' + Canlı Senkronize' : ''})`);
                return {
                    title: geniusResult.title,
                    artist: geniusResult.artist,
                    lyrics: geniusResult.lyrics,
                    syncedLyrics: syncedLrc,
                    lrcDuration: lrcDur,
                    source: syncedLrc ? 'Genius (Canlı Senkronize)' : 'Genius',
                    isSynced: !!syncedLrc,
                    score: geniusResult.score
                };
            }

            // 2. ÖNCELİK: LRCLIB (Tam Senkronize / Düz Metin)
            if (lrclibResult && (lrclibResult.syncedLyrics || lrclibResult.lyrics) && lrclibResult.score >= 60) {
                console.log(`🎵 [Şarkı Sözü] ✅ LRCLIB Bulundu: "${lrclibResult.title}" — "${lrclibResult.artist}" (Skor: ${lrclibResult.score.toFixed(1)})`);
                return lrclibResult;
            }

            // 3. ÖNCELİK: Musixmatch
            if (musixmatchResult && (musixmatchResult.syncedLyrics || musixmatchResult.lyrics) && musixmatchResult.score >= 60) {
                console.log(`🎵 [Şarkı Sözü] ✅ Musixmatch Bulundu: "${musixmatchResult.title}" — "${musixmatchResult.artist}" (Skor: ${musixmatchResult.score.toFixed(1)})`);
                return musixmatchResult;
            }

            // 4. ÖNCELİK: lyrics.ovh
            if (ovhResult && ovhResult.lyrics) {
                console.log(`🎵 [Şarkı Sözü] ✅ lyrics.ovh Bulundu: "${ovhResult.title}" — "${ovhResult.artist}"`);
                return ovhResult;
            }
        }

        console.log(`🎵 [Şarkı Sözü] ℹ️ Eşleşen şarkı sözü bulunamadı: "${rawTitle}" (${rawAuthor})`);
        return null;
    }

    /** Önceki şarkıya geç veya başa sar */
    previous(guildId: any) {
        const queue = this.queues.get(guildId);
        if (!queue || !queue.audioPlayer) return false;
        if (queue.previousTrack) {
            if (queue.current) queue.tracks.unshift(queue.current);
            queue.current = queue.previousTrack;
            queue.previousTrack = null;
            queue._isHandlingEnd = false;
            this._streamTrack(queue);
            return true;
        } else if (queue.current) {
            queue._isHandlingEnd = false;
            this._streamTrack(queue);
            return true;
        }
        return false;
    }

    async _sendNowPlaying(queue: any, track: any) {
        const { ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType, MessageFlags } = require('discord.js');
        const { AudioPlayerStatus } = require('@discordjs/voice');
        const { createNowPlayingBannerAttachment, createLyricsBannerAttachment, parseLrc, createEstimatedLrc, formatLiveLyricsEmbed, calculateAutoSyncOffset, parseDurationMs } = require('../utils/lyricsRenderer');

        // Şimdi Çalıyor Banner GIF oluştur
        let bannerAttachment = null;
        try {
            bannerAttachment = await createNowPlayingBannerAttachment(track.title, track.author, track.duration, track.fromPlaylist, track.thumbnail, track.requestedBy?.username);
        } catch (e: any) {
            console.error('Nowplaying banner GIF hatası:', e);
        }

        // Şarkı sözleri banner'ını arka planda önbelleğe al (Kullanıcı bastığında 0ms bekleme ve 0 ses kesintisi)
        createLyricsBannerAttachment(track.title, track.author, track.thumbnail).catch(() => {});

        // Sıradaki şarkının banner GIF'lerini şimdiden üret: geçişte GIF anında hazır olur.
        try {
            const nextTrack = Array.isArray(queue.tracks) ? queue.tracks[0] : null;
            if (nextTrack && nextTrack.title) {
                createNowPlayingBannerAttachment(
                    nextTrack.title,
                    nextTrack.author,
                    nextTrack.duration,
                    nextTrack.fromPlaylist,
                    nextTrack.thumbnail,
                    nextTrack.requestedBy?.username
                ).catch(() => {});
                createLyricsBannerAttachment(nextTrack.title, nextTrack.author, nextTrack.thumbnail).catch(() => {});
            }
        } catch (e: any) {}

        const isPaused = queue.audioPlayer?.state?.status === 'paused' || queue.audioPlayer?.state?.status === AudioPlayerStatus?.Paused;

        const embed = new EmbedBuilder()
            .setColor(0x1DB954)
            .setAuthor({ name: track.fromPlaylist ? `NexusMusic  •  Playlistten Çalınıyor (${track.fromPlaylist})` : 'NexusMusic  •  Şimdi Çalıyor', iconURL: this.client.user.displayAvatarURL() })
            .setTitle(`🎶 ${track.title}`)
            .setFooter({ text: track.fromPlaylist ? `NexusMusic Studio  •  📁 ${track.fromPlaylist}` : 'NexusMusic Studio ✨' })
            .setTimestamp();

        if (track.url && (track.url.startsWith('http://') || track.url.startsWith('https://'))) {
            embed.setURL(track.url);
        }

        if (bannerAttachment) {
            embed.setImage('attachment://nowplaying_banner.gif');
        } else if (track.thumbnail) {
            embed.setThumbnail(track.thumbnail);
        }

        // Duraklat/Devam, Şarkı Sözleri ve Playliste Ekle Butonları
        const pauseResumeBtn = new ButtonBuilder()
            .setCustomId('btn_np_pause_resume')
            .setLabel(isPaused ? 'Devam Et' : 'Duraklat')
            .setEmoji(isPaused ? `${EMOJIS.PLAY}` : `${EMOJIS.PAUSE}`)
            .setStyle(isPaused ? ButtonStyle.Success : ButtonStyle.Secondary);

        const lyricsBtn = new ButtonBuilder()
            .setCustomId('btn_nowplaying_lyrics')
            .setLabel('Şarkı Sözleri')
            .setEmoji(`${EMOJIS.LYRICS}`)
            .setStyle(ButtonStyle.Secondary);

        // Playliste Ekle Butonu (Şarkıyı açan kişinin listesinde zaten varsa butonu gösterme)
        const requesterId = track.requestedBy?.id;
        let isAlreadySaved = false;
        if (requesterId) {
            isAlreadySaved = await pgDb.isSongInAnyPlaylist(requesterId, track.title, track.author || 'Bilinmiyor', track.url);
        }

        const controlComponents = [pauseResumeBtn, lyricsBtn];

        if (!isAlreadySaved) {
            const addToPlaylistBtn = new ButtonBuilder()
                .setCustomId('btn_nowplaying_add_playlist')
                .setLabel('Playliste Ekle')
                .setEmoji(`${EMOJIS.SAVE}`)
                .setStyle(ButtonStyle.Secondary);
            controlComponents.push(addToPlaylistBtn);
        }

        const row = new ActionRowBuilder().addComponents(controlComponents);

        if (queue.textChannel) {
            try {
                const msgPayload: any = { embeds: [embed], components: [row] };
                if (bannerAttachment) msgPayload.files = [bannerAttachment];

                const msg = await queue.textChannel.send(msgPayload);
                
                const collector = msg.createMessageComponentCollector({
                    componentType: ComponentType.Button,
                    time: (track.durationMs && track.durationMs > 0) ? Math.min(track.durationMs, 300000) : 180000
                });

                collector.on('collect', async (i: any) => {
                    // Playliste Ekle Butonu
                    if (i.customId === 'btn_nowplaying_add_playlist') {
                        const userId = i.user.id;
                        const alreadyInLists = await pgDb.getPlaylistNamesContainingSong(userId, track.title, track.author || 'Bilinmiyor', track.url);
                        const playlistNames = await pgDb.getUserPlaylistNames(userId);

                        // Eğer kullanıcının tüm listelerinde bu şarkı zaten varsa
                        if (playlistNames.length > 0 && alreadyInLists.length >= playlistNames.length) {
                            return i.reply({
                                content: `${EMOJIS.WARN} **"${track.title}"** zaten tüm oynatma listelerinizde (${alreadyInLists.map((l: any) => '`' + l + '`').join(', ')}) kayıtlı!`,
                                flags: MessageFlags.Ephemeral
                            });
                        }

                        const createBtn = new ButtonBuilder()
                            .setCustomId('btn_open_playing_modal')
                            .setLabel('Özel İsimli Playlist Oluştur')
                            .setEmoji(`${EMOJIS.SPARKLE}`)
                            .setStyle(ButtonStyle.Success);

                        const showPlayingModal = async (interaction: any) => {
                            const modalId = `modal_playing_pl_${Date.now()}`;
                            const modal = new ModalBuilder()
                                .setCustomId(modalId)
                                .setTitle('✨ Yeni Playlist Oluştur');

                            const nameInput = new TextInputBuilder()
                                .setCustomId('txt_pl_name')
                                .setLabel('Playlistinizin Adı Nedir?')
                                .setPlaceholder('Örn: Türkçe Rap, Gece Şarkıları, Favoriler...')
                                .setStyle(TextInputStyle.Short)
                                .setMinLength(1)
                                .setMaxLength(32)
                                .setRequired(true);

                            modal.addComponents(new ActionRowBuilder().addComponents(nameInput));

                            await interaction.showModal(modal);

                            const submitted = await interaction.awaitModalSubmit({
                                filter: (mi: any) => mi.customId === modalId && mi.user.id === userId,
                                time: 120000
                            }).catch(() => null);

                            if (!submitted) return null;

                            const newName = submitted.fields.getTextInputValue('txt_pl_name').trim();
                            if (!newName) {
                                return submitted.reply({ content: `${EMOJIS.ERROR} Geçersiz playlist adı!`, flags: MessageFlags.Ephemeral });
                            }

                            await pgDb.addSongToPlaylist(userId, newName, {
                                title: track.title,
                                author: track.author || 'Bilinmiyor',
                                url: track.url || track.query || track.title,
                                duration: track.duration || 'Canlı',
                                thumbnail: track.thumbnail || null,
                            });

                            const newEmbed = new EmbedBuilder()
                                .setColor(0x1DB954)
                                .setTitle('✨ Yeni Playlist Oluşturuldu!')
                                .setDescription(`**${track.title}** şarkısı yeni oluşturulan **"${newName}"** listenize kaydedildi.\n\n> ${EMOJIS.USER} \`${track.author || 'Bilinmiyor'}\`  ·  ${EMOJIS.TIME} \`${track.duration || 'Canlı'}\`\n\n${EMOJIS.QUEUE} Dinlemek için: \`/playlist cal liste_adi:${newName}\` veya \`/playlist liste\``)
                                .setFooter({ text: 'NexusMusic • Kişisel Playlist Sistemi' })
                                .setTimestamp();

                            if (track.thumbnail) newEmbed.setThumbnail(track.thumbnail);

                            return submitted.reply({ embeds: [newEmbed], flags: MessageFlags.Ephemeral });
                        };

                        if (playlistNames.length === 0) {
                            const favBtn = new ButtonBuilder()
                                .setCustomId('btn_add_fav_playing_direct')
                                .setLabel('"Favoriler" Listesine Ekle')
                                .setEmoji('⭐')
                                .setStyle(ButtonStyle.Primary);

                            const btnRow = new ActionRowBuilder().addComponents(favBtn, createBtn);

                            await i.reply({
                                content: `${EMOJIS.QUEUE} **"${track.title}"** şarkısını kaydetmek için bir seçenek belirleyin:`,
                                components: [btnRow],
                                flags: MessageFlags.Ephemeral
                            });

                            const replyMsg = await i.fetchReply();

                            let actionTaken = false;
                            const btnCollector = replyMsg.createMessageComponentCollector({ time: 120000 });

                            btnCollector.on('collect', async (bi: any) => {
                                if (bi.customId === 'btn_open_playing_modal') {
                                    actionTaken = true;
                                    btnCollector.stop('modal');
                                    return await showPlayingModal(bi);
                                }

                                if (bi.customId === 'btn_add_fav_playing_direct') {
                                    actionTaken = true;
                                    await pgDb.addSongToPlaylist(userId, 'Favoriler', {
                                        title: track.title,
                                        author: track.author || 'Bilinmiyor',
                                        url: track.url || track.query || track.title,
                                        duration: track.duration || 'Canlı',
                                        thumbnail: track.thumbnail || null,
                                    });

                                    const successEmbed = new EmbedBuilder()
                                        .setColor(0x1DB954)
                                        .setTitle('💾 Playliste Eklendi!')
                                        .setDescription(`**${track.title}** şarkısı **"Favoriler"** listenize kaydedildi.\n\n> ${EMOJIS.USER} \`${track.author || 'Bilinmiyor'}\`  ·  ${EMOJIS.TIME} \`${track.duration || 'Canlı'}\`\n\n${EMOJIS.QUEUE} Listenizi görmek için: \`/playlist liste\``)
                                        .setFooter({ text: 'NexusMusic • Kişisel Playlist' })
                                        .setTimestamp();

                                    if (track.thumbnail) successEmbed.setThumbnail(track.thumbnail);

                                    await bi.update({ content: null, embeds: [successEmbed], components: [] });
                                    btnCollector.stop('added');
                                }
                            });

                            btnCollector.on('end', (collected: any, reason: any) => {
                                if (!actionTaken && reason === 'time') {
                                    i.editReply({ content: `${EMOJIS.ERROR} Süre dolduğu için playlist seçimi iptal edildi.`, components: [] }).catch(() => {});
                                }
                            });
                            return;
                        }

                        const options = playlistNames.slice(0, 25).map((name: any) => ({
                            label: name,
                            description: `"${name}" listesine ekle`,
                            value: `existing_${name}`,
                            emoji: `${EMOJIS.QUEUE}`
                        }));

                        const selectMenu = new StringSelectMenuBuilder()
                            .setCustomId('select_playing_playlist_for_add')
                            .setPlaceholder('💾 Kayıtlı bir playlist seçin...')
                            .addOptions(options);

                        const selectRow = new ActionRowBuilder().addComponents(selectMenu);
                        const buttonRow = new ActionRowBuilder().addComponents(createBtn);

                        await i.reply({
                            content: `${EMOJIS.QUEUE} **"${track.title}"** şarkısını hangi playliste eklemek istiyorsunuz?`,
                            components: [selectRow, buttonRow],
                            flags: MessageFlags.Ephemeral
                        });

                        const selectMsg = await i.fetchReply();

                        let actionTaken = false;
                        const selectCollector = selectMsg.createMessageComponentCollector({ time: 120000 });

                        selectCollector.on('collect', async (si: any) => {
                            if (si.isButton() && si.customId === 'btn_open_playing_modal') {
                                actionTaken = true;
                                selectCollector.stop('modal');
                                return await showPlayingModal(si);
                            }

                            if (si.isStringSelectMenu() && si.customId === 'select_playing_playlist_for_add') {
                                actionTaken = true;
                                const playlistName = si.values[0].replace('existing_', '');

                                const existing = await pgDb.hasSongInPlaylist(userId, playlistName, track.title, track.author || 'Bilinmiyor');

                                if (existing) {
                                    await si.update({ content: `${EMOJIS.WARN} **"${track.title}"** zaten **"${playlistName}"** listenizde mevcut!`, embeds: [], components: [] });
                                    selectCollector.stop('exists');
                                    return;
                                }

                                await pgDb.addSongToPlaylist(userId, playlistName, {
                                    title: track.title,
                                    author: track.author || 'Bilinmiyor',
                                    url: track.url || track.query || track.title,
                                    duration: track.duration || 'Canlı',
                                    thumbnail: track.thumbnail || null,
                                });

                                const addedEmbed = new EmbedBuilder()
                                    .setColor(0x1DB954)
                                    .setTitle('💾 Playliste Eklendi!')
                                    .setDescription(`**${track.title}** şarkısı **"${playlistName}"** listenize kaydedildi.\n\n> ${EMOJIS.USER} \`${track.author || 'Bilinmiyor'}\`  ·  ${EMOJIS.TIME} \`${track.duration || 'Canlı'}\`\n\n${EMOJIS.QUEUE} Listenizi görmek için: \`/playlist liste liste_adi:${playlistName}\``)
                                    .setFooter({ text: 'NexusMusic • Kişisel Playlist' })
                                    .setTimestamp();

                                if (track.thumbnail) addedEmbed.setThumbnail(track.thumbnail);

                                await si.update({ content: null, embeds: [addedEmbed], components: [] });
                                selectCollector.stop('added');
                            }
                        });

                        selectCollector.on('end', (collected: any, reason: any) => {
                            if (!actionTaken && reason === 'time') {
                                i.editReply({ content: `${EMOJIS.ERROR} Süre dolduğu için playlist seçimi iptal edildi.`, components: [] }).catch(() => {});
                            }
                        });
                        return;
                    }

                    const requesterId = track.requestedBy?.id;
                    if (requesterId && i.user.id !== requesterId && i.customId !== 'btn_nowplaying_lyrics' && i.customId !== 'btn_nowplaying_add_playlist') {
                        return i.reply({ content: `${EMOJIS.ERROR} Bu şarkıyı yalnızca şarkıyı açan kişi (<@${requesterId}>) duraklatabilir!`, flags: MessageFlags.Ephemeral });
                    }

                    const q = this.queues.get(queue.guildId);

                    // Duraklat / Devam Et (Play/Pause Toggle)
                    if (i.customId === 'btn_np_pause_resume') {
                        const currentlyPaused = q?.audioPlayer?.state?.status === 'paused' || q?.audioPlayer?.state?.status === AudioPlayerStatus?.Paused;
                        
                        if (currentlyPaused) {
                            this.resume(queue.guildId);
                            pauseResumeBtn.setLabel('Duraklat').setEmoji('⏸️').setStyle(ButtonStyle.Secondary);
                            return await i.update({ components: [row] }).catch(() => {});
                        } else {
                            this.pause(queue.guildId);
                            pauseResumeBtn.setLabel('Devam Et').setEmoji('▶️').setStyle(ButtonStyle.Success);
                            return await i.update({ components: [row] }).catch(() => {});
                        }
                    }
                    // Şarkı Sözleri (Lyrics)
                    if (i.customId === 'btn_nowplaying_lyrics') {
                        await i.deferReply({ flags: MessageFlags.Ephemeral });

                        const totalDurationMs = parseDurationMs(track.duration, track.durationMs);
                        const lyricsData = await this.fetchLyrics(track.title, track.author, totalDurationMs / 1000);

                        if (!lyricsData || !lyricsData.lyrics) {
                            return i.editReply({ content: `${EMOJIS.ERROR} **"${track.title}"** için şarkı sözleri bulunamadı.` });
                        }

                        // Senkronize satırları ayrıştır
                        let parsedLines = [];
                        if (lyricsData.syncedLyrics) {
                            parsedLines = parseLrc(lyricsData.syncedLyrics);
                        }
                        if (parsedLines.length === 0) {
                            parsedLines = createEstimatedLrc(lyricsData.lyrics, totalDurationMs);
                        }

                        // Şarkı kapağı temalı animasyonlu GIF banner'ı hazırla (Yalnızca 1 kere yüklenir)
                        const bannerAttachment = await createLyricsBannerAttachment(lyricsData.title, lyricsData.artist, track.thumbnail);

                        // Başlangıç çalma konumunu al
                        let startMs = 0;
                        const playerStatus = queue.audioPlayer?.state?.status;
                        const isPlayerPaused = playerStatus === 'paused';
                        if (queue.audioPlayer?.state?.resource) {
                            startMs = (queue._seekOffsetMs || 0) + (queue.audioPlayer.state.resource.playbackDuration || 0);
                        }

                        // Akıllı Otomatik Senkronizasyon: LRCLIB stüdyo süresi vs YouTube video süresi farkından ofset hesapla
                        const autoOffsetMs = calculateAutoSyncOffset(totalDurationMs, lyricsData.lrcDuration || 0, parsedLines);

                        const initialDescription = formatLiveLyricsEmbed(parsedLines, startMs, totalDurationMs, autoOffsetMs, isPlayerPaused);

                        const lyricsEmbed = new EmbedBuilder()
                            .setColor(0x1DB954)
                            .setAuthor({ name: 'NexusMusic  •  Canlı Şarkı Sözleri (Spotify Senkronize)', iconURL: this.client.user.displayAvatarURL() })
                            .setTitle(`🎶 ${lyricsData.title} — ${lyricsData.artist}`)
                            .setImage('attachment://lyrics_banner.gif')
                            .setDescription(initialDescription)
                            .setFooter({ text: `Kaynak: ${lyricsData.source}  •  NexusMusic • ${isPlayerPaused ? 'Duraklatıldı ⏸️' : 'Canlı Takip 🎶'}` })
                            .setTimestamp();

                        if (track.thumbnail) lyricsEmbed.setThumbnail(track.thumbnail);

                        const { createSeekButtons } = require('../utils/lyricsRenderer');
                        const seekButtonsRow = createSeekButtons(isPlayerPaused);

                        const replyMsg = await i.editReply({ embeds: [lyricsEmbed], files: [bannerAttachment], components: [seekButtonsRow] });

                        // Lyrics içi kontrol collector'ı
                        const lyricsCollector = replyMsg.createMessageComponentCollector({
                            time: 240000
                        });

                        lyricsCollector.on('collect', async (subInt: any) => {
                            const requesterId = track.requestedBy?.id;
                            if (requesterId && subInt.user.id !== requesterId) {
                                return subInt.reply({ content: `${EMOJIS.ERROR} Bu şarkıyı yalnızca şarkıyı açan kişi (<@${requesterId}>) sarabilir veya duraklatabilir!`, flags: MessageFlags.Ephemeral });
                            }

                            const q = this.getQueue(queue.guildId);
                            if (!q || !q.isPlaying) {
                                return subInt.reply({ content: `${EMOJIS.ERROR} Şu anda çalan aktif bir şarkı yok!`, flags: MessageFlags.Ephemeral });
                            }

                            const isCurPaused = q.audioPlayer?.state?.status === 'paused' || q.audioPlayer?.state?.status === 'Paused';

                            if (subInt.customId === 'btn_seek_rewind_15') {
                                const curNowMs = (q._seekOffsetMs || 0) + (q.audioPlayer?.state?.resource?.playbackDuration || 0);
                                const targetSec = Math.max(0, Math.floor(curNowMs / 1000) - 10);
                                await subInt.deferUpdate().catch(() => {});
                                await this.seek(queue.guildId, targetSec);
                            } else if (subInt.customId === 'btn_seek_forward_15') {
                                const curNowMs = (q._seekOffsetMs || 0) + (q.audioPlayer?.state?.resource?.playbackDuration || 0);
                                const targetSec = Math.floor(curNowMs / 1000) + 10;
                                await subInt.deferUpdate().catch(() => {});
                                await this.seek(queue.guildId, targetSec);
                            } else if (subInt.customId === 'btn_seek_start') {
                                await subInt.deferUpdate().catch(() => {});
                                await this.seek(queue.guildId, 0);
                            } else if (subInt.customId === 'btn_seek_pause_resume') {
                                if (isCurPaused) {
                                    this.resume(queue.guildId);
                                } else {
                                    this.pause(queue.guildId);
                                }
                                const updatedButtons = createSeekButtons(!isCurPaused);
                                await subInt.update({ components: [updatedButtons] }).catch(() => {});
                            }
                        });

                        // Canlı Takip Döngüsü — Dosya yeniden yüklemeden 0ms kırpışmasız metin güncelleme
                        let lastRenderedText = initialDescription;
                        let liveInterval = setInterval(async () => {
                            try {
                                const q = this.getQueue(queue.guildId);
                                if (!q || !q.isPlaying || !q.current || q.current.title !== track.title) {
                                    clearInterval(liveInterval);
                                    lyricsCollector.stop();
                                    return;
                                }

                                const curStatus = q.audioPlayer?.state?.status;
                                const isPausedNow = curStatus === 'paused';

                                if (q.audioPlayer?.state?.resource) {
                                    const nowMs = (q._seekOffsetMs || 0) + (q.audioPlayer.state.resource.playbackDuration || 0);
                                    const newDescription = formatLiveLyricsEmbed(parsedLines, nowMs, totalDurationMs, autoOffsetMs, isPausedNow);

                                    if (newDescription !== lastRenderedText) {
                                        lastRenderedText = newDescription;
                                        const updatedEmbed = EmbedBuilder.from(lyricsEmbed)
                                            .setDescription(newDescription)
                                            .setFooter({ text: `Kaynak: ${lyricsData.source}  •  NexusMusic • ${isPausedNow ? 'Duraklatıldı ⏸️' : 'Canlı Takip 🟢'}` })
                                            .setTimestamp();

                                        await i.editReply({ embeds: [updatedEmbed] }).catch(() => {
                                            clearInterval(liveInterval);
                                        });
                                    }
                                }
                            } catch (err: any) {
                                clearInterval(liveInterval);
                            }
                        }, 250);

                        setTimeout(() => {
                            clearInterval(liveInterval);
                            lyricsCollector.stop();
                        }, 240000);
                    }
                });

                collector.on('end', () => {
                    msg.edit({ components: [] }).catch(() => {});
                });
            } catch (e: any) {
                console.error('🎵 _sendNowPlaying hatası:', e.message);
            }
        }
    }

    _sendAddedToQueue(queue: any, track: any) {
        const embed = new EmbedBuilder()
            .setColor(0x1DB954)
            .setDescription(`${EMOJIS.SUCCESS} **[${track.title}](${track.url})** sıraya eklendi!\n\n${EMOJIS.TIME} Süre: \`${track.duration}\` | ${EMOJIS.QUEUE} Sıradaki pozisyon: **#${queue.tracks.length}**`)
            .setFooter({ text: `🎧 İsteyen: ${track.requestedBy?.username || 'Bilinmiyor'}` });

        if (track.thumbnail) embed.setThumbnail(track.thumbnail);

        if (queue.textChannel) {
            queue.textChannel.send({ embeds: [embed] }).catch(() => {});
        }
    }

    _sendEmbed(queue: any, color: any, description: any) {
        const embed = new EmbedBuilder()
            .setColor(color)
            .setDescription(description)
            .setTimestamp();

        if (queue.textChannel) {
            queue.textChannel.send({ embeds: [embed] }).catch(() => {});
        }
    }

    _sendError(queue: any, message: any) {
        this._sendEmbed(queue, 0xFF6B6B, `${EMOJIS.WARN} ${message}\nSonraki şarkıya geçiliyor...`);
    }

    // ——————————————————————————————————————————————
    //  YARDIMCI FONKSİYONLAR
    // ——————————————————————————————————————————————

    _cleanup(guildId: any) {
        const queue = this.queues.get(guildId);
        if (queue) {
            // Voice Channel Status'u temizle
            this._updateVoiceChannelStatus(queue, '');
            if (queue._aloneTimeout) {
                clearTimeout(queue._aloneTimeout);
                queue._aloneTimeout = null;
            }
            if (queue._inactivityTimeout) {
                clearTimeout(queue._inactivityTimeout);
                queue._inactivityTimeout = null;
            }
            queue._destroyed = true;
            queue.isPlaying = false;
            queue.tracks = [];
            queue.current = null;
            queue.playlistOwner = null;
        }
        this.queues.delete(guildId);
    }

    _formatDuration(seconds: any) {
        if (!seconds || seconds <= 0) return 'Canlı';
        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = seconds % 60;
        if (h > 0) {
            return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
        }
        return `${m}:${String(s).padStart(2, '0')}`;
    }

    /**
     * Tüm bağlantıları kes — bot kapatılırken çağrılır
     */
    destroy() {
        for (const [guildId, queue] of this.queues) {
            this.stop(guildId);
        }
        this.queues.clear();
        console.log('🎵 MusicHandler temizlendi.');
    }
}

export = MusicHandler;
