'use client';

import { Navbar } from '@/components/layout/Navbar';
import { useAuth } from '@/components/providers/AuthProvider';
import { LoadingScreen } from '@/components/ui/Spinner';
import { WinterEffects } from '@/components/ui/WinterEffects';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';

function ShieldIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  );
}

function ServerIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <rect x="2" y="2" width="20" height="8" rx="2" ry="2" />
      <rect x="2" y="14" width="20" height="8" rx="2" ry="2" />
      <line x1="6" y1="6" x2="6.01" y2="6" />
      <line x1="6" y1="18" x2="6.01" y2="18" />
    </svg>
  );
}

function SearchIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}

function ExternalLinkIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <polyline points="15 3 21 3 21 9" />
      <line x1="10" y1="14" x2="21" y2="3" />
    </svg>
  );
}

export default function DashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const [guilds, setGuilds] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const router = useRouter();

  useEffect(() => {
    async function fetchGuilds() {
      try {
        const res = await fetch('/api/guilds', { cache: 'no-store' });
        const data = await res.json();
        if (data.guilds) {
          const sorted = data.guilds.sort((a, b) => {
            if (a.botPresent !== b.botPresent) return b.botPresent ? 1 : -1;
            return 0;
          });
          setGuilds(sorted);
        }
      } catch (error) {
        console.error('Failed to fetch guilds:', error);
      } finally {
        setLoading(false);
      }
    }

    if (user) {
      fetchGuilds();
    }
  }, [user]);

  if (authLoading || loading) {
    return <LoadingScreen text="Sunucularınız yükleniyor..." />;
  }

  const filteredGuilds = guilds.filter((g) =>
    g.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <>
      <Navbar />
      <WinterEffects density={80} showSanta />
      <main
        className="relative z-10 min-h-screen text-[#f5f3ef] pt-14"
        style={{
          background:
            'radial-gradient(ellipse 80% 45% at 50% 0%, #1c1622 0%, #10111a 52%, #090a10 100%)',
        }}
      >
        <div className="mx-auto max-w-4xl px-6 py-12">
          {/* Header */}
          <div className="mb-8">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2.5 rounded-xl bg-[#0e1b29]/85 border border-sky-300/20 text-sky-300">
                <ServerIcon className="h-5 w-5" />
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Sunucu Seçimi</h1>
            </div>
            <p className="text-xs sm:text-sm text-slate-300">
              Yönetici yetkinizin bulunduğu sunucuları seçerek yönetim paneline erişin.
            </p>
          </div>

          {/* Search */}
          {guilds.length > 3 && (
            <div className="relative mb-6">
              <SearchIcon className="absolute left-3.5 top-3 h-4 w-4 text-sky-300/60" />
              <input
                type="text"
                placeholder="Sunucu ara..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-xl bg-[#0e1b29]/80 backdrop-blur-md border border-sky-200/[0.12] pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-300/50 transition-colors"
              />
            </div>
          )}

          {/* Guild Grid */}
          {filteredGuilds.length === 0 ? (
            <div className="rounded-2xl border border-sky-200/[0.10] bg-[#0e1b29]/80 backdrop-blur-md p-12 text-center">
              <div className="mx-auto w-12 h-12 rounded-xl bg-sky-400/10 flex items-center justify-center mb-3 text-sky-300">
                <ShieldIcon className="h-6 w-6" />
              </div>
              <h2 className="text-base font-bold text-white">Sunucu Bulunamadı</h2>
              <p className="mt-1 text-xs text-slate-300">
                {search
                  ? 'Aramanızla eşleşen bir sunucu bulunamadı.'
                  : 'Yönetici yetkisine sahip olduğunuz aktif sunucu tespit edilemedi.'}
              </p>
            </div>
          ) : (
            <div className="grid gap-4 grid-cols-1 sm:grid-cols-2">
              {filteredGuilds.map((guild) => (
                <div
                  key={guild.id}
                  className={`rounded-2xl border bg-[#0e1b29]/80 backdrop-blur-md p-5 flex flex-col justify-between transition-all duration-150 ${
                    guild.botPresent
                      ? 'cursor-pointer border-sky-200/[0.12] hover:border-sky-300/45 hover:bg-[#132334]/90'
                      : 'border-sky-200/[0.08] opacity-80'
                  }`}
                  onClick={() => {
                    if (guild.botPresent) {
                      router.push(`/dashboard/${guild.id}/overview`);
                    }
                  }}
                >
                  <div className="flex items-center gap-3.5">
                    {guild.iconUrl ? (
                      <div className="relative">
                        <img
                          src={guild.iconUrl}
                          alt={guild.name}
                          className="h-12 w-12 rounded-xl object-cover border border-sky-200/15"
                        />
                        {guild.botPresent && (
                          <span className="absolute -bottom-1 -right-1 h-3.5 w-3.5 rounded-full bg-[#0e1b29] flex items-center justify-center">
                            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="relative flex h-12 w-12 items-center justify-center rounded-xl bg-[#132436] border border-sky-200/15 text-sky-100 text-sm font-bold">
                        {guild.name.charAt(0)}
                        {guild.botPresent && (
                          <span className="absolute -bottom-1 -right-1 h-3.5 w-3.5 rounded-full bg-[#0e1b29] flex items-center justify-center">
                            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                          </span>
                        )}
                      </div>
                    )}

                    <div className="flex-1 min-w-0">
                      <h3 className="text-sm font-bold text-white truncate">{guild.name}</h3>
                      <div className="mt-0.5 text-xs">
                        {guild.botPresent ? (
                          <span className="text-emerald-300 font-medium">Aktif ve Yönetilebilir</span>
                        ) : (
                          <span className="text-slate-400 font-medium">Bot Eklenmeli</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {!guild.botPresent && (
                    <div className="mt-4 pt-3 border-t border-sky-200/[0.08]">
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full text-xs h-8 rounded-lg border-sky-300/20 bg-[#132436] hover:bg-[#193047] text-sky-100 transition-colors flex items-center justify-center gap-1.5"
                        onClick={(e) => {
                          e.stopPropagation();
                          window.open(
                            `https://discord.com/oauth2/authorize?client_id=${process.env.NEXT_PUBLIC_DISCORD_CLIENT_ID}&permissions=8&integration_type=0&scope=bot%20applications.commands&guild_id=${guild.id}`,
                            '_blank'
                          );
                        }}
                      >
                        <ExternalLinkIcon className="h-3.5 w-3.5 text-sky-300" />
                        <span>Botu Sunucuya Davet Et</span>
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </>
  );
}
