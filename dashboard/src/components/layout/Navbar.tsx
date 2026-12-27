'use client';

import Link from 'next/link';
import { useAuth } from '../providers/AuthProvider';
import { Button } from '../ui/Button';
import { useState, useRef, useEffect } from 'react';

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

function MusicIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="16" r="3" />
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

function DiscIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export function Navbar({ onMenuClick = undefined }: any) {
  const { user, loading, login, logout } = useAuth();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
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

          {/* Main Navigation */}
          <nav className="hidden md:flex items-center gap-1 pl-4">
            <Link
              href="/dashboard"
              className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-teal-200 hover:text-white rounded-md bg-teal-500/10 border border-teal-400/15 hover:bg-teal-500/15 transition-colors"
            >
              <ServerIcon className="h-3.5 w-3.5 text-teal-300" />
              <span>Sunucu Yönetimi</span>
            </Link>

            <Link
              href="/music"
              className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-emerald-400 hover:text-emerald-300 rounded hover:bg-emerald-500/10 transition-colors"
            >
              <MusicIcon className="h-3.5 w-3.5 text-emerald-400" />
              <span>NexusMusic</span>
            </Link>

            <Link
              href="/rpc"
              className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:text-white rounded hover:bg-white/[0.06] transition-colors"
            >
              <DiscIcon className="h-3.5 w-3.5 text-zinc-300" />
              <span>Custom RPC</span>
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
                    href="/dashboard"
                    onClick={() => setDropdownOpen(false)}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs text-zinc-300 hover:text-white hover:bg-white/[0.05] transition-colors"
                  >
                    <ServerIcon className="h-3.5 w-3.5 text-zinc-400" />
                    <span>NexusConner Sunucu Paneli</span>
                  </Link>

                  <Link
                    href="/music"
                    onClick={() => setDropdownOpen(false)}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10 transition-colors"
                  >
                    <MusicIcon className="h-3.5 w-3.5 text-emerald-400" />
                    <span>NexusMusic Stüdyosu</span>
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

