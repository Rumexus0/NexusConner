'use client';

import { Music, Play, Square, SkipForward, Repeat, ListMusic, Sparkles, ExternalLink, Mic2, Disc3, Search, Database } from 'lucide-react';

const Q_BOT_ID = '1537093482303332453';
const Q_INVITE_URL = `https://discord.com/oauth2/authorize?client_id=${Q_BOT_ID}&permissions=36793344&scope=bot%20applications.commands`;

export default function MusicSystemPage() {
  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-fadeUp">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-emerald-500/20 bg-gradient-to-r from-emerald-950/40 via-panel to-panel p-8 shadow-xl">
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-semibold text-emerald-400">
              <Sparkles className="h-3.5 w-3.5" />
              NexusMusic Özel Müzik Motoru
            </div>

            <h1 className="text-3xl font-extrabold text-white flex items-center gap-3 tracking-tight">
              <Music className="h-8 w-8 text-emerald-400" />
              NexusMusic Sistemi
            </h1>
            <p className="max-w-2xl text-sm text-gray-300 leading-relaxed">
              <b>NexusMusic</b>, Discord sunucunuz için kesintisiz, yüksek kaliteli ve sıfır gecikmeli özel müzik botudur. 
              Doğrudan <b>YouTube, Spotify ve SoundCloud</b> bağlantılarını destekler, şarkı sözleri çekebilir ve kişisel oynatma listeleri oluşturmanıza olanak tanır.
            </p>
          </div>

          <div className="flex-shrink-0">
            <a
              href={Q_INVITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-semibold text-sm shadow-lg shadow-emerald-500/20 hover:shadow-emerald-500/30 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
            >
              <Music className="h-4 w-4" />
              <span>NexusMusic'i Ekle</span>
              <ExternalLink className="h-4 w-4 opacity-75" />
            </a>
          </div>
        </div>
      </div>

      {/* Highlights Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-white/10 bg-panel p-5 transition-all hover:border-emerald-500/30 hover:bg-white/[0.03]">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/20 rounded-lg">
              <Disc3 className="h-5 w-5 text-emerald-400" />
            </div>
            <h3 className="text-base font-semibold text-white">Çoklu Platform</h3>
          </div>
          <p className="text-xs text-gray-400 leading-relaxed">
            YouTube, Spotify (Albüm/Playlist) ve SoundCloud bağlantılarını veya düz arama terimlerini anında oynatır.
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-panel p-5 transition-all hover:border-purple-500/30 hover:bg-white/[0.03]">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2.5 bg-purple-500/10 border border-purple-500/20 rounded-lg">
              <Mic2 className="h-5 w-5 text-purple-400" />
            </div>
            <h3 className="text-base font-semibold text-white">Şarkı Sözü Engine</h3>
          </div>
          <p className="text-xs text-gray-400 leading-relaxed">
            Genius, LRCLIB ve Lyrics.ovh entegrasyonu ile çalan parçaların sözlerini ekranda gösterir.
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-panel p-5 transition-all hover:border-blue-500/30 hover:bg-white/[0.03]">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2.5 bg-blue-500/10 border border-blue-500/20 rounded-lg">
              <Database className="h-5 w-5 text-blue-400" />
            </div>
            <h3 className="text-base font-semibold text-white">Kişisel Playlistler</h3>
          </div>
          <p className="text-xs text-gray-400 leading-relaxed">
            Favori şarkılarınızı kaydedin veya Spotify playlistlerinizi tek tıkla veritabanınıza aktarıp çalın.
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-panel p-5 transition-all hover:border-amber-500/30 hover:bg-white/[0.03]">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2.5 bg-amber-500/10 border border-amber-500/20 rounded-lg">
              <Search className="h-5 w-5 text-amber-400" />
            </div>
            <h3 className="text-base font-semibold text-white">İnteraktif Arama</h3>
          </div>
          <p className="text-xs text-gray-400 leading-relaxed">
            FredBoat tarzı 5 seçenekli butonlu arama menüsü ile en doğru şarkıyı kolayca seçip dinleyin.
          </p>
        </div>
      </div>

      {/* Commands List */}
      <div className="rounded-xl border border-white/10 bg-panel p-6 shadow-md">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-xl font-bold text-white">Müzik Komutları</h2>
            <p className="text-xs text-gray-400 mt-1">NexusMusic botunun kullanıma hazır komut listesi.</p>
          </div>
          <span className="text-xs font-semibold px-3 py-1 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-full">
            13 Komut Mevcut
          </span>
        </div>
        
        <div className="grid grid-cols-1 gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-lg bg-background border border-white/5 hover:border-white/10 transition-colors">
            <div className="flex items-center gap-3 mb-2 sm:mb-0">
              <Play className="h-4 w-4 text-emerald-400 flex-shrink-0" />
              <div>
                <code className="text-emerald-400 font-mono bg-emerald-400/10 px-2 py-0.5 rounded text-xs font-semibold">/play [şarkı/link]</code>
              </div>
            </div>
            <span className="text-xs text-gray-400">Şarkı arar veya linki (YouTube, Spotify, SoundCloud) oynatır.</span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-lg bg-background border border-white/5 hover:border-white/10 transition-colors">
            <div className="flex items-center gap-3 mb-2 sm:mb-0">
              <Square className="h-4 w-4 text-rose-400 flex-shrink-0" />
              <div>
                <code className="text-rose-400 font-mono bg-rose-400/10 px-2 py-0.5 rounded text-xs font-semibold">/stop</code>
              </div>
            </div>
            <span className="text-xs text-gray-400">Müziği tamamen durdurur ve botu ses kanalından çıkarır.</span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-lg bg-background border border-white/5 hover:border-white/10 transition-colors">
            <div className="flex items-center gap-3 mb-2 sm:mb-0">
              <SkipForward className="h-4 w-4 text-sky-400 flex-shrink-0" />
              <div>
                <code className="text-sky-400 font-mono bg-sky-400/10 px-2 py-0.5 rounded text-xs font-semibold">/skip</code>
              </div>
            </div>
            <span className="text-xs text-gray-400">Çalmakta olan şarkıyı atlar ve sıradakine geçer.</span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-lg bg-background border border-white/5 hover:border-white/10 transition-colors">
            <div className="flex items-center gap-3 mb-2 sm:mb-0">
              <Play className="h-4 w-4 text-amber-400 flex-shrink-0" />
              <div>
                <code className="text-amber-400 font-mono bg-amber-400/10 px-2 py-0.5 rounded text-xs font-semibold">/pause | /resume</code>
              </div>
            </div>
            <span className="text-xs text-gray-400">Çalan şarkıyı duraklatır veya duraklatılan müziği devam ettirir.</span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-lg bg-background border border-white/5 hover:border-white/10 transition-colors">
            <div className="flex items-center gap-3 mb-2 sm:mb-0">
              <Disc3 className="h-4 w-4 text-teal-400 flex-shrink-0" />
              <div>
                <code className="text-teal-400 font-mono bg-teal-400/10 px-2 py-0.5 rounded text-xs font-semibold">/nowplaying</code>
              </div>
            </div>
            <span className="text-xs text-gray-400">Çalan şarkı detaylarını ve 📜 Şarkı Sözleri butonunu gösterir.</span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-lg bg-background border border-white/5 hover:border-white/10 transition-colors">
            <div className="flex items-center gap-3 mb-2 sm:mb-0">
              <Mic2 className="h-4 w-4 text-purple-400 flex-shrink-0" />
              <div>
                <code className="text-purple-400 font-mono bg-purple-400/10 px-2 py-0.5 rounded text-xs font-semibold">/lyrics [şarkı]</code>
              </div>
            </div>
            <span className="text-xs text-gray-400">Çalan veya aratılan şarkının sözlerini web kaynaklarından getirir.</span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-lg bg-background border border-white/5 hover:border-white/10 transition-colors">
            <div className="flex items-center gap-3 mb-2 sm:mb-0">
              <ListMusic className="h-4 w-4 text-indigo-400 flex-shrink-0" />
              <div>
                <code className="text-indigo-400 font-mono bg-indigo-400/10 px-2 py-0.5 rounded text-xs font-semibold">/queue [sayfa]</code>
              </div>
            </div>
            <span className="text-xs text-gray-400">Mevcut çalma listesini (kuyruğu) sayfalamalı olarak görüntüler.</span>
          </div>
          
          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-lg bg-background border border-white/5 hover:border-white/10 transition-colors">
            <div className="flex items-center gap-3 mb-2 sm:mb-0">
              <Repeat className="h-4 w-4 text-yellow-400 flex-shrink-0" />
              <div>
                <code className="text-yellow-400 font-mono bg-yellow-400/10 px-2 py-0.5 rounded text-xs font-semibold">/loop [off/track/queue]</code>
              </div>
            </div>
            <span className="text-xs text-gray-400">Tek şarkı veya tüm sıra için tekrar modunu ayarlar.</span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-lg bg-background border border-white/5 hover:border-white/10 transition-colors">
            <div className="flex items-center gap-3 mb-2 sm:mb-0">
              <Database className="h-4 w-4 text-emerald-400 flex-shrink-0" />
              <div>
                <code className="text-emerald-400 font-mono bg-emerald-400/10 px-2 py-0.5 rounded text-xs font-semibold">/playlist [liste/ekle/cal/sil]</code>
              </div>
            </div>
            <span className="text-xs text-gray-400">Kişisel ve Spotify playlistlerinizi yönetmenizi ve oynatmanızı sağlar.</span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-lg bg-background border border-white/5 hover:border-white/10 transition-colors">
            <div className="flex items-center gap-3 mb-2 sm:mb-0">
              <Music className="h-4 w-4 text-blue-400 flex-shrink-0" />
              <div>
                <code className="text-blue-400 font-mono bg-blue-400/10 px-2 py-0.5 rounded text-xs font-semibold">/music</code>
              </div>
            </div>
            <span className="text-xs text-gray-400">NexusMusic sisteminin tanıtım ve yardım kartını gösterir.</span>
          </div>
        </div>
      </div>
    </div>
  );
}

