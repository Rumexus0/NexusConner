'use client';

import { Navbar } from '@/components/layout/Navbar';
import { useAuth } from '@/components/providers/AuthProvider';
import { LoadingScreen } from '@/components/ui/Spinner';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import Link from 'next/link';

// Custom inline minimal SVG icons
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
  const [guilds, setGuilds] = useState([]);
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

  const filteredGuilds = guilds.filter(g => 
    g.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[#0c0f14] text-[#e8edf4] pt-14">
        <div className="mx-auto max-w-4xl px-6 py-12">
          
          {/* Header */}
          <div className="mb-8">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 rounded-lg bg-[#141a23] border border-white/[0.07] text-teal-300">
                <ServerIcon className="h-5 w-5" />
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-100">Sunucu Seçimi</h1>
            </div>
            <p className="text-xs sm:text-sm text-slate-400">
              Yönetici yetkinizin bulunduğu sunucuları aşağıdan seçerek yönetim paneline erişebilirsiniz.
            </p>
          </div>

          {/* Search */}
          {guilds.length > 3 && (
            <div className="relative mb-6">
              <SearchIcon className="absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
              <input
                type="text"
                placeholder="Sunucu ara..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-lg bg-[#141a23] border border-white/[0.07] pl-10 pr-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-teal-400/50 transition-colors"
              />
            </div>
          )}

          {/* Guild Grid (2 Columns) */}
          {filteredGuilds.length === 0 ? (
            <div className="rounded-xl border border-white/[0.07] bg-[#141a23] p-12 text-center">
              <div className="mx-auto w-12 h-12 rounded-lg bg-white/[0.04] flex items-center justify-center mb-3 text-slate-400">
                <ShieldIcon className="h-6 w-6" />
              </div>
              <h2 className="text-base font-bold text-slate-100">Sunucu Bulunamadı</h2>
              <p className="mt-1 text-xs text-slate-400">
                {search ? 'Aramanızla eşleşen bir sunucu bulunamadı.' : 'Yönetici yetkisine sahip olduğunuz aktif sunucu tespit edilemedi.'}
              </p>
            </div>
          ) : (
            <div className="grid gap-4 grid-cols-1 sm:grid-cols-2">
              {filteredGuilds.map((guild) => (
                <div
                  key={guild.id}
                  className={`rounded-xl border border-white/[0.07] bg-[#141a23] p-5 flex flex-col justify-between transition-colors ${
                    guild.botPresent
                      ? 'cursor-pointer hover:border-teal-400/30 hover:bg-[#18202b]'
                      : 'opacity-75'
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
                          className="h-11 w-11 rounded object-cover border border-white/[0.08]"
                        />
                        {guild.botPresent && (
                          <span className="absolute -bottom-1 -right-1 h-3 w-3 rounded-full bg-[#11131c] flex items-center justify-center">
                            <span className="h-2 w-2 rounded-full bg-emerald-400" />
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="relative flex h-11 w-11 items-center justify-center rounded bg-[#161926] border border-white/[0.08] text-zinc-300 text-sm font-bold">
                        {guild.name.charAt(0)}
                        {guild.botPresent && (
                          <span className="absolute -bottom-1 -right-1 h-3 w-3 rounded-full bg-[#11131c] flex items-center justify-center">
                            <span className="h-2 w-2 rounded-full bg-emerald-400" />
                          </span>
                        )}
                      </div>
                    )}

                    <div className="flex-1 min-w-0">
                      <h3 className="text-sm font-bold text-white truncate">{guild.name}</h3>
                      <div className="mt-0.5 text-xs">
                        {guild.botPresent ? (
                          <span className="text-emerald-400 font-medium">Aktif ve Yönetilebilir</span>
                        ) : (
                          <span className="text-zinc-500 font-medium">Bot Eklenmeli</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {!guild.botPresent && (
                    <div className="mt-4 pt-3 border-t border-white/[0.06]">
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full text-xs h-8 rounded border-white/[0.08] bg-[#161926] hover:bg-[#1c2030] text-zinc-200 transition-colors flex items-center justify-center gap-1.5"
                        onClick={(e) => {
                          e.stopPropagation();
                          window.open(
                            `https://discord.com/oauth2/authorize?client_id=${process.env.NEXT_PUBLIC_DISCORD_CLIENT_ID}&permissions=8&integration_type=0&scope=bot%20applications.commands&guild_id=${guild.id}`,
                            '_blank'
                          );
                        }}
                      >
                        <ExternalLinkIcon className="h-3.5 w-3.5 text-teal-300" />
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
