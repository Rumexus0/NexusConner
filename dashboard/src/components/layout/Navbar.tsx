'use client';

import Link from 'next/link';
import { useAuth } from '../providers/AuthProvider';
import { Button } from '../ui/Button';
import { useState, useRef, useEffect } from 'react';
import { CategoryIcon } from '../commands/CategoryIcon';
import { CATEGORY_STYLES } from '@/lib/commands';

const NAVBAR_COMMAND_ITEMS = [
  {
    key: 'moderasyon',
    href: '/komutlar?kategori=moderasyon',
    title: 'Moderasyon Komutları',
    subtitle: 'Moderasyon komutları ve detayları!',
    color: 'emerald',
  },
  {
    key: 'log',
    href: '/komutlar?kategori=log',
    title: 'Log Komutları',
    subtitle: 'Log kanalları ve denetim ayarları!',
    color: 'cyan',
  },
  {
    key: 'sistemler',
    href: '/komutlar?kategori=sistemler',
    title: 'Ayarlar Komutları',
    subtitle: 'Ayarlar ve sistem kurulumları!',
    color: 'slate',
  },
  {
    key: 'eglence',
    href: '/komutlar?kategori=eglence',
    title: 'Eğlence Komutları',
    subtitle: 'Eğlence ve sosyal komutlar!',
    color: 'yellow',
  },
  {
    key: 'ekonomi',
    href: '/komutlar?kategori=ekonomi',
    title: 'Ekonomi Komutları',
    subtitle: 'Ekonomi komutları ve detayları!',
    color: 'amber',
  },
  {
    key: 'muzik',
    href: '/komutlar?kategori=muzik',
    title: 'Müzik Komutları',
    subtitle: 'NexusMusic ses ve çalma listeleri!',
    color: 'green',
  },
  {
    key: 'oyun',
    href: '/komutlar?kategori=oyun',
    title: 'Oyun Komutları',
    subtitle: 'Mini oyunlar ve etkinlikler!',
    color: 'orange',
  },
  {
    key: 'all',
    href: '/komutlar',
    title: 'Bütün Komutlar',
    subtitle: 'Bütün komutlar ve detayları!',
    color: 'indigo',
  },
];

// Custom inline minimal SVG icons
function MenuIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <line x1="4" x2="20" y1="12" y2="12" />
      <line x1="4" x2="20" y1="6" y2="6" />
      <line x1="4" x2="20" y1="18" y2="18" />
    </svg>
  );
}

function ChevronDownIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

function LogOutIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" x2="9" y1="12" y2="12" />
    </svg>
  );
}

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

export function Navbar({ onMenuClick = undefined }: any) {
  const { user, loading, login, logout } = useAuth();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [commandsOpen, setCommandsOpen] = useState(false);
  const dropdownRef = useRef(null);
  const commandsRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
      if (commandsRef.current && !commandsRef.current.contains(event.target)) {
        setCommandsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="fixed top-0 z-50 w-full border-b border-white/[0.06] bg-[#10151c]">
      <div className="flex h-14 items-center justify-between px-6 max-w-[1400px] mx-auto">

        <div className="flex items-center gap-4">
          {/* Mobile Menu Button */}
          {onMenuClick && (
            <button
              onClick={onMenuClick}
              className="lg:hidden p-1.5 -ml-2 text-zinc-400 hover:text-white transition-colors"
              aria-label="Menüyü Aç"
            >
              <MenuIcon className="h-5 w-5" />
            </button>
          )}

          {/* Logo */}
          <Link href="/" className="flex items-center gap-2.5">
            <img 
              src="/logo.png" 
              alt="Nexus Logo" 
              className="h-7 w-7 rounded object-cover"
            />
            <span className="text-sm font-bold tracking-tight text-white">
              Nexus
            </span>
          </Link>

          {/* Mobile quick link to Komutlar (visible for logged-out users too) */}
          <Link
            href="/komutlar"
            className="md:hidden px-2.5 py-1 text-xs font-medium text-zinc-200 hover:text-white rounded-md bg-white/[0.06] border border-white/[0.08] transition-colors"
          >
            Komutlar
          </Link>

          {/* Main Navigation */}
          <nav className="hidden md:flex items-center gap-1.5 pl-4">
            <div className="relative" ref={commandsRef}>
              <button
                type="button"
                onClick={() => setCommandsOpen((prev) => !prev)}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  commandsOpen
                    ? 'bg-white/[0.1] text-white'
                    : 'text-zinc-200 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                <span>Komutlar</span>
                <ChevronDownIcon
                  className={`h-3.5 w-3.5 text-zinc-400 transition-transform duration-150 ${
                    commandsOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {commandsOpen && (
                <div className="absolute left-0 mt-2.5 w-[520px] max-w-[90vw] rounded-2xl border border-white/[0.1] bg-[#14131b]/95 backdrop-blur-xl p-2.5 shadow-2xl shadow-black/60 z-50">
                  <div className="grid grid-cols-2 gap-2">
                    {NAVBAR_COMMAND_ITEMS.map((item) => {
                      const st = CATEGORY_STYLES[item.color] || CATEGORY_STYLES.slate;
                      return (
                        <Link
                          key={item.key}
                          href={item.href}
                          onClick={() => setCommandsOpen(false)}
                          className={`flex items-center gap-3 rounded-xl border bg-[#1b1924]/70 hover:bg-[#221f2d] px-3 py-2.5 transition-all ${st.cardBorder} ${st.borderHover}`}
                        >
                          <div
                            className={`h-9 w-9 rounded-lg shrink-0 flex items-center justify-center border border-white/[0.06] ${st.iconBg} ${st.iconText}`}
                          >
                            <CategoryIcon categoryKey={item.key} className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white truncate">
                              {item.title}
                            </div>
                            <div className="text-[11px] text-zinc-400 truncate">
                              {item.subtitle}
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <Link
              href="/dashboard"
              className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-teal-200 hover:text-white rounded-md bg-teal-500/10 border border-teal-400/15 hover:bg-teal-500/15 transition-colors"
            >
              <ServerIcon className="h-3.5 w-3.5 text-teal-300" />
              <span>Sunucu Yönetimi</span>
            </Link>
          </nav>
        </div>

        {/* Right Section */}
        <div className="flex items-center gap-3">
          {loading ? (
            <div className="h-8 w-24 rounded bg-white/[0.05]" />
          ) : user ? (
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className="flex items-center gap-2 rounded px-2.5 py-1.5 transition-colors hover:bg-white/[0.05] border border-white/[0.06]"
              >
                {user.avatar ? (
                  <img
                    src={`https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png`}
                    alt="Avatar"
                    className="h-5 w-5 rounded-full"
                  />
                ) : (
                  <div className="h-5 w-5 rounded-full bg-indigo-500/20 flex items-center justify-center text-[10px] text-indigo-400 font-semibold">
                    {(user.global_name || user.username || '?').charAt(0)}
                  </div>
                )}
                <span className="text-xs font-medium text-zinc-200 hidden sm:block">
                  {user.global_name || user.username}
                </span>
                <ChevronDownIcon className={`h-3 w-3 text-zinc-400 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {/* Dropdown Menu */}
              <div className={`absolute right-0 mt-2 w-56 rounded-lg border border-white/[0.08] bg-[#141a23] py-1 shadow-xl ${dropdownOpen ? 'block' : 'hidden'}`}>
                <div className="px-3.5 py-2 border-b border-white/[0.06]">
                  <p className="text-xs font-semibold text-white truncate">{user.global_name || user.username}</p>
                  <p className="text-[11px] text-zinc-400 truncate">{user.email || `@${user.username}`}</p>
                </div>

                <div className="py-1 border-b border-white/[0.06]">
                  <Link
                    href="/komutlar"
                    onClick={() => setDropdownOpen(false)}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs text-zinc-300 hover:text-white hover:bg-white/[0.05] transition-colors"
                  >
                    <CategoryIcon categoryKey="all" className="h-3.5 w-3.5 text-zinc-400" />
                    <span>Tüm Komutlar</span>
                  </Link>
                  <Link
                    href="/dashboard"
                    onClick={() => setDropdownOpen(false)}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs text-zinc-300 hover:text-white hover:bg-white/[0.05] transition-colors"
                  >
                    <ServerIcon className="h-3.5 w-3.5 text-zinc-400" />
                    <span>NexusConner Sunucu Paneli</span>
                  </Link>
                </div>

                {user.isOwner && (
                  <Link
                    href="/admin"
                    onClick={() => setDropdownOpen(false)}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs text-amber-400 hover:text-amber-300 hover:bg-white/[0.05] transition-colors border-b border-white/[0.06]"
                  >
                    <ShieldIcon className="h-3.5 w-3.5 text-amber-400" />
                    <span>Yönetici Paneli</span>
                  </Link>
                )}

                <button
                  onClick={() => { logout(); setDropdownOpen(false); }}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs text-zinc-400 hover:text-red-400 hover:bg-white/[0.05] transition-colors"
                >
                  <LogOutIcon className="h-3.5 w-3.5" />
                  <span>Çıkış Yap</span>
                </button>
              </div>
            </div>
          ) : (
            <Button 
              onClick={login} 
              className="bg-[#5865F2] hover:bg-[#4752C4] text-xs h-8 px-3.5 rounded font-medium text-white transition-colors"
            >
              Discord Girişi
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}

