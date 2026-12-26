'use client';

import { useAuth } from '@/components/providers/AuthProvider';
import { Navbar } from '@/components/layout/Navbar';
import { Button } from '@/components/ui/Button';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';

// Custom inline minimal SVG icons
function ServerIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <rect x="2" y="2" width="20" height="8" rx="2" ry="2" />
      <rect x="2" y="14" width="20" height="8" rx="2" ry="2" />
      <line x1="6" y1="6" x2="6.01" y2="6" />
      <line x1="6" y1="18" x2="6.01" y2="18" />
    </svg>
  );
}

function MusicIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="16" r="3" />
    </svg>
  );
}

function DatabaseIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <ellipse cx="12" cy="5" rx="9" ry="3" />
      <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
      <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
    </svg>
  );
}

function LockIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

function ShieldCheckIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  );
}

function ActivityIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
    </svg>
  );
}

function CpuIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <rect x="9" y="9" width="6" height="6" />
      <line x1="9" y1="1" x2="9" y2="4" />
      <line x1="15" y1="1" x2="15" y2="4" />
      <line x1="9" y1="20" x2="9" y2="23" />
      <line x1="15" y1="20" x2="15" y2="23" />
      <line x1="20" y1="9" x2="23" y2="9" />
      <line x1="20" y1="14" x2="23" y2="14" />
      <line x1="1" y1="9" x2="4" y2="9" />
      <line x1="1" y1="14" x2="4" y2="14" />
    </svg>
  );
}

function ArrowRightIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <line x1="5" y1="12" x2="19" y2="12" />
      <polyline points="12 5 19 12 12 19" />
    </svg>
  );
}

function VolumeIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
    </svg>
  );
}

function DiscIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function DiscordLogo(props) {
  return (
    <svg viewBox="0 0 71 55" fill="currentColor" {...props}>
      <path d="M60.1045 4.8978C55.5792 2.8214 50.7265 1.2916 45.6527 0.41542C45.5603 0.39851 45.468 0.440769 45.4204 0.525289C44.7963 1.6353 44.105 3.0834 43.6209 4.2216C38.1637 3.4046 32.7345 3.4046 27.3892 4.2216C26.905 3.0581 26.1886 1.6353 25.5617 0.525289C25.5141 0.443589 25.4218 0.40133 25.3294 0.41542C20.2584 1.2888 15.4057 2.8186 10.8776 4.8978C10.8384 4.9147 10.8048 4.9429 10.7825 4.9795C1.57795 18.7309 -0.943561 32.1443 0.293408 45.3914C0.299005 45.4562 0.335386 45.5182 0.385761 45.5576C6.45866 50.0174 12.3413 52.7249 18.1147 54.5195C18.2071 54.5477 18.305 54.5139 18.3638 54.4378C19.7295 52.5728 20.9469 50.6063 21.9907 48.5383C22.0523 48.4172 21.9935 48.2735 21.8676 48.2256C19.9366 47.4931 18.0979 46.6 16.3292 45.5858C16.1893 45.5041 16.1781 45.304 16.3068 45.2082C16.679 44.9293 17.0513 44.6391 17.4067 44.3461C17.471 44.2926 17.5606 44.2813 17.6362 44.3151C29.2558 49.6202 41.8354 49.6202 53.3179 44.3151C53.3836 44.2785 53.4831 44.2898 53.5502 44.3433C53.9057 44.6363 54.2779 44.9293 54.6529 45.2082C54.7816 45.304 54.7732 45.5041 54.6333 45.5858C52.8646 46.6197 51.0259 47.4931 49.0921 48.2228C48.9662 48.2707 48.9102 48.4172 48.9718 48.5383C50.038 50.6034 51.2554 52.5699 52.5959 54.435C52.6519 54.5139 52.7526 54.5477 52.845 54.5195C58.6464 52.7249 64.529 50.0174 70.6019 45.5576C70.6551 45.5182 70.6887 45.459 70.6943 45.3942C72.1747 30.0791 68.2147 16.7757 60.1968 4.9823C60.1772 4.9429 60.1437 4.9147 60.1045 4.8978ZM23.7259 37.3253C20.2276 37.3253 17.3451 34.1136 17.3451 30.1693C17.3451 26.225 20.1717 23.0133 23.7259 23.0133C27.308 23.0133 30.1626 26.2532 30.1066 30.1693C30.1066 34.1136 27.28 37.3253 23.7259 37.3253ZM47.3178 37.3253C43.8196 37.3253 40.9371 34.1136 40.9371 30.1693C40.9371 26.225 43.7636 23.0133 47.3178 23.0133C50.9 23.0133 53.7545 26.2532 53.6986 30.1693C53.6986 34.1136 50.9 37.3253 47.3178 37.3253Z" />
    </svg>
  );
}

function LandingContent() {
  const { user, loading, login } = useAuth();
  const searchParams = useSearchParams();
  const error = searchParams.get('error');
  const [mounted, setMounted] = useState(false);
  const [botStatus, setBotStatus] = useState({
    bot: { online: true, name: 'NexusConner', ping: '...' },
    servers: { count: 0, label: 'Bağlanıyor...' },
    database: { status: 'Aktif', engine: 'SQLite3 WAL' },
    audio: { status: 'Hazır', engine: '320kbps Opus' },
  });

  useEffect(() => {
    setMounted(true);

    async function loadBotStatus() {
      try {
        const res = await fetch('/api/bot/status', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          setBotStatus(data);
        }
      } catch (e) {
        console.error('Failed to load bot status:', e);
      }
    }

    loadBotStatus();
    const interval = setInterval(loadBotStatus, 15000);
    return () => clearInterval(interval);
  }, []);

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-canvas-mesh text-[#eceef2] flex flex-col pt-14 selection:bg-indigo-500/20 selection:text-indigo-200">
        
        {/* ─── Hero Section ─── */}
        <section className="relative border-b border-white/[0.08] px-6 py-20 lg:py-28">
          <div className="relative max-w-4xl mx-auto text-center">
            
            {/* Top Operational Pill */}
            <div className="inline-flex items-center gap-2.5 rounded-full border border-white/[0.12] bg-[#111420]/90 px-4 py-1.5 text-xs text-zinc-300 mb-8 shadow-sm">
              <span className={`h-2 w-2 rounded-full ${botStatus.bot.online ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
              <span className="font-mono text-[11px] text-zinc-400">v2.4.0</span>
              <span className="text-zinc-600">/</span>
              <span className="font-medium text-zinc-200">{botStatus.bot.name} Çekirdeği</span>
            </div>

            {/* Main Headline */}
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-[-0.035em] text-white leading-[1.08]">
              Discord Sunucu Güvenliği ve Müzik Yönetim Merkezi
            </h1>

            {/* Subtitle */}
            <p className="mt-6 text-sm sm:text-base text-zinc-400 max-w-2xl mx-auto leading-relaxed font-normal">
              NexusConner gelişmiş moderasyon araçları ile NexusMusic ses stüdyosunu tek merkezden yapılandırın.
            </p>

            {/* OAuth Error Feedback */}
            {error && (
              <div className="mt-6 max-w-md mx-auto rounded-lg border border-red-500/30 bg-[#191114] p-3 text-xs text-red-300 text-left">
                {error === 'access_denied' && 'Giriş işlemi kullanıcı tarafından iptal edildi.'}
                {error === 'oauth_failed' && 'OAuth2 oturumu açılamadı. Lütfen tekrar deneyin.'}
                {error === 'unauthorized' && 'Bu bölüme erişmek için giriş yapmalısınız.'}
                {error === 'session_expired' && 'Oturum süresi doldu, lütfen yeniden bağlanın.'}
                {!['access_denied', 'oauth_failed', 'unauthorized', 'session_expired'].includes(error) && 'Güvenlik doğrulaması gerçekleştirilemedi.'}
              </div>
            )}

            {/* Main Action Bar */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              {mounted && !user ? (
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <Button 
                    onClick={login}
                    isLoading={loading}
                    variant="discord"
                    size="lg"
                    className="h-11 px-7 rounded-lg text-xs font-bold tracking-wide flex items-center gap-2.5"
                  >
                    <DiscordLogo className="h-4 w-4" />
                    <span>Discord ile Giriş Yap</span>
                  </Button>
                </div>
              ) : mounted && user ? (
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <Link
                    href="/dashboard"
                    className="btn-tactile-primary h-11 px-6 rounded-lg text-xs font-bold text-white flex items-center gap-2"
                  >
                    <span>Yönetim Paneline Git</span>
                    <ArrowRightIcon className="h-3.5 w-3.5 text-indigo-300" />
                  </Link>

                  <Link
                    href="/music"
                    className="btn-tactile-secondary h-11 px-6 rounded-lg text-xs font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-2"
                  >
                    <span>NexusMusic</span>
                    <ArrowRightIcon className="h-3.5 w-3.5 text-emerald-400" />
                  </Link>
                </div>
              ) : (
                <div className="h-11 w-48 rounded-lg bg-white/[0.04] animate-pulse" />
              )}
            </div>

            {/* Telemetry Bar (4 Live Real-Time Cards) */}
            <div className="mt-14 pt-8 border-t border-white/[0.06] grid grid-cols-2 sm:grid-cols-4 gap-3 text-left">
              <div className="bg-[#10131d] border border-white/[0.08] hover:border-white/[0.14] p-3.5 rounded-lg transition-colors">
                <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500 uppercase tracking-wider">
                  <span>Bot Durumu</span>
                  <span className={`inline-block h-1.5 w-1.5 rounded-full ${botStatus.bot.online ? 'bg-emerald-400 animate-pulse' : 'bg-red-400'}`} />
                </div>
                <div className="text-xs font-semibold text-zinc-200 mt-1 flex items-center gap-1.5">
                  <span className={botStatus.bot.online ? 'text-emerald-400' : 'text-red-400'}>
                    {botStatus.bot.online ? 'Çevrimiçi' : 'Çevrimdışı'}
                  </span>
                  <span className="text-[10px] font-mono text-zinc-500">({botStatus.bot.ping})</span>
                </div>
              </div>

              <div className="bg-[#10131d] border border-white/[0.08] hover:border-white/[0.14] p-3.5 rounded-lg transition-colors">
                <div className="text-[11px] font-mono text-zinc-500 uppercase tracking-wider">Aktif Sunucular</div>
                <div className="text-xs font-semibold text-indigo-300 mt-1">
                  {botStatus.servers.count > 0 ? `${botStatus.servers.count} Sunucu` : 'Bağlı Sunucu'}
                </div>
              </div>

              <div className="bg-[#10131d] border border-white/[0.08] hover:border-white/[0.14] p-3.5 rounded-lg transition-colors">
                <div className="text-[11px] font-mono text-zinc-500 uppercase tracking-wider">Veritabanı</div>
                <div className="text-xs font-semibold text-zinc-200 mt-1">
                  {botStatus.database.engine}
                </div>
              </div>

              <div className="bg-[#10131d] border border-white/[0.08] hover:border-white/[0.14] p-3.5 rounded-lg transition-colors">
                <div className="text-[11px] font-mono text-zinc-500 uppercase tracking-wider">Ses Motoru</div>
                <div className="text-xs font-semibold text-emerald-400 mt-1">
                  {botStatus.audio.engine}
                </div>
              </div>
            </div>

          </div>
        </section>

        {/* ─── Dual Platform Architecture Showcase (2 Rich Columns) ─── */}
        <section className="border-b border-white/[0.08] px-6 py-20">
          <div className="max-w-5xl mx-auto">
            
            <div className="mb-10">
              <div className="text-xs font-mono uppercase tracking-wider text-indigo-400 mb-2">Platform Modülleri</div>
              <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Üç Bağımsız Sistemin Entegrasyonu</h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* Module 1: NexusConner */}
              <div className="bg-gradient-to-b from-[#121422] to-[#0c0e18] rounded-xl border border-indigo-500/25 p-7 flex flex-col justify-between hover:border-indigo-500/40 transition-all">
                <div>
                  <div className="flex items-center justify-between pb-5 mb-5 border-b border-white/[0.06]">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                        <ServerIcon className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-white">NexusConner</h3>
                        <p className="text-[11px] font-mono text-zinc-500">core.server-protection</p>
                      </div>
                    </div>
                    <span className="text-[11px] font-semibold text-indigo-300 bg-indigo-500/10 border border-indigo-500/20 px-2.5 py-1 rounded">
                      Sunucu Yönetimi
                    </span>
                  </div>

                  <p className="text-xs text-zinc-300 leading-relaxed">
                    Discord sunucunuzun güvenliğini, moderasyon süreçlerini, kayıt sistemini ve istatistiklerini web arayüzünden yapılandırın.
                  </p>

                  {/* Micro telemetry widgets */}
                  <div className="mt-6 space-y-2 border-t border-white/[0.04] pt-4">
                    <div className="flex items-center justify-between text-xs text-zinc-300 bg-[#090a12] p-2.5 rounded border border-white/[0.04]">
                      <span className="text-zinc-400">Güvenlik ve Oto-Mod</span>
                      <span className="font-mono text-indigo-400 text-[11px] font-semibold">6 Katmanlı Koruma</span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-zinc-300 bg-[#090a12] p-2.5 rounded border border-white/[0.04]">
                      <span className="text-zinc-400">Kayıt ve Karşılama</span>
                      <span className="font-mono text-zinc-300 text-[11px]">Otomatik Rol ve Buton</span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-zinc-300 bg-[#090a12] p-2.5 rounded border border-white/[0.04]">
                      <span className="text-zinc-400">Bilet ve Çekiliş Motoru</span>
                      <span className="font-mono text-zinc-300 text-[11px]">Özelleştirilebilir</span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-zinc-300 bg-[#090a12] p-2.5 rounded border border-white/[0.04]">
                      <span className="text-zinc-400">Ekonomi ve Seviye Sıralaması</span>
                      <span className="font-mono text-zinc-300 text-[11px]">Anlık İstatistik</span>
                    </div>
                  </div>
                </div>

                <div className="mt-8 pt-4 border-t border-white/[0.06]">
                  <Link
                    href={mounted && user ? '/dashboard' : '/api/auth/login'}
                    className="btn-tactile-primary w-full py-2.5 px-4 rounded-lg text-xs font-bold flex items-center justify-between"
                  >
                    <span>NexusConner Konsolunu Aç</span>
                    <ArrowRightIcon className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>

              {/* Module 2: NexusMusic */}
              <div className="bg-gradient-to-b from-[#0e1717] to-[#081011] rounded-xl border border-emerald-500/25 p-7 flex flex-col justify-between hover:border-emerald-500/40 transition-all">
                <div>
                  <div className="flex items-center justify-between pb-5 mb-5 border-b border-white/[0.06]">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                        <MusicIcon className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-white">NexusMusic</h3>
                        <p className="text-[11px] font-mono text-zinc-500">core.music-studio</p>
                      </div>
                    </div>
                    <span className="text-[11px] font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded">
                      Müzik Stüdyosu
                    </span>
                  </div>

                  <p className="text-xs text-zinc-300 leading-relaxed">
                    Kişisel müzik listeleri oluşturun, şarkı arayın, web üzerinden anlık dinleyin ve Discord ses kanalındaki botu yönetin.
                  </p>

                  {/* Micro telemetry widgets with live wave equalizer */}
                  <div className="mt-6 space-y-2 border-t border-white/[0.04] pt-4">
                    <div className="flex items-center justify-between text-xs text-zinc-300 bg-[#060c0d] p-2.5 rounded border border-white/[0.04]">
                      <span className="text-zinc-400">Çalma Listesi Deposu</span>
                      <span className="font-mono text-emerald-400 text-[11px] font-semibold">Özel SQLite DB</span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-zinc-300 bg-[#060c0d] p-2.5 rounded border border-white/[0.04]">
                      <span className="text-zinc-400">Arama Kaynakları</span>
                      <span className="font-mono text-zinc-300 text-[11px]">YouTube / Spotify</span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-zinc-300 bg-[#060c0d] p-2.5 rounded border border-white/[0.04]">
                      <span className="text-zinc-400">Ses İletim Kalitesi</span>
                      <span className="font-mono text-zinc-300 text-[11px]">320 kbps Opus</span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-zinc-300 bg-[#060c0d] p-2.5 rounded border border-white/[0.04]">
                      <span className="text-zinc-400">Web Canlı Dinleme</span>
                      <span className="font-mono text-emerald-400 text-[11px]">HTML5 Audio Engine</span>
                    </div>
                  </div>
                </div>

                <div className="mt-8 pt-4 border-t border-white/[0.06]">
                  <Link
                    href={mounted && user ? '/music' : '/api/auth/login'}
                    className="btn-tactile-secondary w-full py-2.5 px-4 rounded-lg text-xs font-bold text-emerald-400 hover:text-emerald-300 flex items-center justify-between"
                  >
                    <span>NexusMusic Stüdyosunu Aç</span>
                    <ArrowRightIcon className="h-3.5 w-3.5 text-emerald-400" />
                  </Link>
                </div>
              </div>

            </div>

          </div>
        </section>

        {/* ─── Technical Engine Details (2x2 Architecture Grid) ─── */}
        <section className="px-6 py-20">
          <div className="max-w-5xl mx-auto">
            
            <div className="mb-10">
              <div className="text-xs font-mono uppercase tracking-wider text-zinc-500 mb-2">Teknik Standartlar</div>
              <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Altyapı ve Veri İletişimi</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              
              <div className="bg-[#10131e] border border-white/[0.08] hover:border-white/[0.14] rounded-lg p-6 transition-colors">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                    <DatabaseIcon className="h-4 w-4" />
                  </div>
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider">01. SQLite Veri Mimarisi</h3>
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed font-normal">
                  Kullanıcı ayarları, log kayıtları ve çalma listeleri yerel veritabanında saklanır. Dış servis gecikmesi olmadan anlık okuma ve yazma sağlanır.
                </p>
              </div>

              <div className="bg-[#10131e] border border-white/[0.08] hover:border-white/[0.14] rounded-lg p-6 transition-colors">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                    <CpuIcon className="h-4 w-4" />
                  </div>
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider">02. Discord REST & Gateway</h3>
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed font-normal">
                  Discord API v10 üzerinden sunucu verileri, rol hiyerarşisi ve kanal yapılandırmaları dinamik olarak güncellenir.
                </p>
              </div>

              <div className="bg-[#10131e] border border-white/[0.08] hover:border-white/[0.14] rounded-lg p-6 transition-colors">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                    <LockIcon className="h-4 w-4" />
                  </div>
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider">03. Şifrelenmiş Oturum Katmanı</h3>
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed font-normal">
                  Kullanıcı oturumları güvenli HTTP-only çerezler ve mühürlü oturum şifreleme anahtarları ile korunur.
                </p>
              </div>

              <div className="bg-[#10131e] border border-white/[0.08] hover:border-white/[0.14] rounded-lg p-6 transition-colors">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    <VolumeIcon className="h-4 w-4" />
                  </div>
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider">04. Ses Çözümleme Hattı</h3>
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed font-normal">
                  Discord-player v7 motoru, play-dl ve ffmpeg entegrasyonu sayesinde YouTube ve Spotify bağlantılarını kayıpsız dönüştürür.
                </p>
              </div>

            </div>

          </div>
        </section>

        {/* ─── Footer ─── */}
        <footer className="mt-auto border-t border-white/[0.08] px-6 py-6 bg-[#07080d]">
          <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
            <div className="flex items-center gap-2.5">
              <img src="/logo.png" alt="Nexus" className="h-5 w-5 rounded object-cover" />
              <span className="font-semibold text-zinc-300">Nexus Platform</span>
              <span className="text-zinc-600">/</span>
              <span className="font-mono text-[11px]">Node.js 22 LTS</span>
            </div>
            <div className="flex items-center gap-4 text-[11px] font-mono text-zinc-400">
              <span className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Sistemler Aktif
              </span>
            </div>
          </div>
        </footer>

      </main>
    </>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={
      <div className="flex h-screen items-center justify-center bg-[#08090d]">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-zinc-700 border-t-indigo-500" />
      </div>
    }>
      <LandingContent />
    </Suspense>
  );
}
