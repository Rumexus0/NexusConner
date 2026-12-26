'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { MusicSidebar } from '@/components/music/MusicSidebar';
import { MusicPlayer } from '@/components/music/MusicPlayer';
import { MusicRightPanel } from '@/components/music/MusicRightPanel';
import { MusicProvider, useMusic } from '@/components/providers/MusicContext';
import { useAuth } from '@/components/providers/AuthProvider';
import {
  ChevronLeft,
  ChevronRight,
  Home,
  Search,
  FolderOpen,
  Bell,
  Users,
  LogOut,
  Shield,
  LayoutDashboard,
  Disc,
  Minus,
  Square,
  X
} from 'lucide-react';

function SpotifyTopBar({ onMenuClick }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { topSearchQuery, setTopSearchQuery } = useMusic();
  const [profileOpen, setProfileOpen] = useState(false);

  const searchVal = topSearchQuery || '';

  const handleSearchSubmit = (e) => {
    e?.preventDefault?.();
    const q = searchVal.trim();
    if (q) {
      router.push(`/music/search?q=${encodeURIComponent(q)}`);
    } else {
      router.push('/music/search');
    }
  };

  const handleInputChange = (e) => {
    const val = e.target.value;
    if (setTopSearchQuery) setTopSearchQuery(val);
    if (pathname !== '/music/search') {
      router.push(`/music/search${val.trim() ? `?q=${encodeURIComponent(val.trim())}` : ''}`);
    } else if (typeof window !== 'undefined') {
      // Zaten arama sayfasındayken de URL'yi güncelle, böylece qParam useEffect tetiklenir
      window.history.replaceState(null, '', `/music/search${val.trim() ? `?q=${encodeURIComponent(val.trim())}` : ''}`);
    }
  };

  const isHome = pathname === '/music';
  const isSearch = pathname === '/music/search';

  return (
    <header className="fixed inset-x-0 top-0 z-50 h-14 bg-black px-4 flex items-center justify-between select-none">
      {/* ─── Sol: Geri / İleri & Seçenekler ─── */}
      <div className="flex items-center gap-2 w-[280px]">
        <div className="flex items-center gap-1 text-white/50">
          <button
            onClick={() => router.back()}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#121212] text-white/70 hover:text-white transition-colors"
            title="Geri git"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            onClick={() => router.forward()}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#121212] text-white/70 hover:text-white transition-colors"
            title="İleri git"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        <Link
          href="/dashboard"
          className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.06] hover:bg-white/[0.10] text-[11px] font-semibold text-white/70 hover:text-white transition-all ml-2"
          title="Bot Ana Paneline Dön"
        >
          <LayoutDashboard className="h-3.5 w-3.5 text-emerald-400" />
          <span>Dashboard</span>
        </Link>
      </div>

      {/* ─── Orta: Spotify Home İkonu & "Ne çalmak istiyorsun?" Arama Hapı ─── */}
      <div className="flex items-center gap-2 max-w-[540px] flex-1 justify-center px-2">
        {/* Ana sayfa ikonu butonu */}
        <Link
          href="/music"
          className={`flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full transition-all ${
            isHome
              ? 'bg-[#1f1f1f] text-white ring-1 ring-white/10'
              : 'bg-[#121212] text-white/60 hover:text-white hover:bg-[#1f1f1f]'
          }`}
          title="Ana Sayfa"
        >
          <Home className="h-5 w-5" />
        </Link>

        {/* Spotify tarzı arama hapı input */}
        <form
          onSubmit={handleSearchSubmit}
          className={`relative flex-1 max-w-[440px] h-12 rounded-full flex items-center px-3.5 gap-2.5 transition-all ${
            isSearch
              ? 'bg-[#242424] ring-2 ring-white/30 text-white'
              : 'bg-[#1f1f1f] hover:bg-[#242424] text-white/80'
          }`}
        >
          <Search className="h-5 w-5 text-white/50 flex-shrink-0" />
          <input
            type="text"
            value={searchVal}
            onChange={handleInputChange}
            onFocus={() => {
              if (pathname !== '/music/search') {
                router.push(`/music/search${searchVal.trim() ? `?q=${encodeURIComponent(searchVal.trim())}` : ''}`);
              }
            }}
            placeholder="Ne çalmak istiyorsun?"
            className="bg-transparent text-sm font-medium text-white placeholder-white/45 outline-none w-full min-w-0"
          />
          {searchVal && (
            <>
              <button
                type="button"
                onClick={() => {
                  if (setTopSearchQuery) setTopSearchQuery('');
                  if (pathname === '/music/search' && typeof window !== 'undefined') {
                    window.history.replaceState(null, '', '/music/search');
                  }
                }}
                className="p-1 text-white/40 hover:text-white transition-colors"
                title="Temizle"
              >
                <X className="h-4 w-4" />
              </button>
              <div className="h-4 w-[1px] bg-white/20 my-auto" />
            </>
          )}
          <Link
            href="/music/search"
            className="flex-shrink-0 p-1 text-white/50 hover:text-white transition-colors"
            title="Kategorilere Göz At"
          >
            <FolderOpen className="h-4 w-4" />
          </Link>
        </form>
      </div>

      {/* ─── Sağ: Bildirimler, Arkadaşlar & Profil / Pencere Kontrolleri ─── */}
      <div className="flex items-center justify-end gap-3 w-[280px]">
        <button
          className="hidden md:flex h-8 w-8 items-center justify-center rounded-full text-white/60 hover:text-white hover:bg-[#121212] transition-colors"
          title="Yenilikler"
        >
          <Bell className="h-4 w-4" />
        </button>

        <button
          className="hidden md:flex h-8 w-8 items-center justify-center rounded-full text-white/60 hover:text-white hover:bg-[#121212] transition-colors"
          title="Arkadaş Aktivitesi"
        >
          <Users className="h-4 w-4" />
        </button>

        {/* Profil Avatarı Dropdown */}
        <div className="relative">
          <button
            onClick={() => setProfileOpen(!profileOpen)}
            className="flex items-center gap-1.5 p-1 rounded-full bg-[#121212] hover:bg-[#1f1f1f] transition-colors border border-white/10"
            title={user ? user.username : 'Giriş Yap'}
          >
            {user?.avatar ? (
              <img
                src={user.avatar}
                alt={user.username || 'User'}
                className="h-7 w-7 rounded-full object-cover"
              />
            ) : (
              <div className="h-7 w-7 rounded-full bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center text-xs font-bold text-black">
                {user?.username ? user.username.charAt(0).toUpperCase() : 'N'}
              </div>
            )}
          </button>

          {profileOpen && (
            <div className="absolute right-0 top-11 w-48 rounded-xl bg-[#282828] border border-white/10 p-1.5 shadow-2xl z-50 text-xs">
              <div className="px-3 py-2 border-b border-white/10 mb-1">
                <p className="font-bold text-white truncate">{user?.username || 'Misafir'}</p>
                <p className="text-[10px] text-white/45">Nexus Platform</p>
              </div>
              <Link
                href="/dashboard"
                onClick={() => setProfileOpen(false)}
                className="flex items-center gap-2 px-3 py-2 rounded-lg text-white/80 hover:text-white hover:bg-white/[0.08]"
              >
                <LayoutDashboard className="h-4 w-4 text-emerald-400" />
                <span>Bot Dashboard</span>
              </Link>
              <button
                onClick={() => {
                  setProfileOpen(false);
                  logout?.();
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-rose-400 hover:bg-rose-500/10"
              >
                <LogOut className="h-4 w-4" />
                <span>Çıkış Yap</span>
              </button>
            </div>
          )}
        </div>

        {/* Pencere kontrol simgeleri (Spotify masaüstü stili) */}
        <div className="hidden lg:flex items-center gap-2 text-white/40 ml-1">
          <button className="hover:text-white"><Minus className="h-3.5 w-3.5" /></button>
          <button className="hover:text-white"><Square className="h-3 w-3" /></button>
          <Link href="/dashboard" className="hover:text-rose-400"><X className="h-3.5 w-3.5" /></Link>
        </div>
      </div>
    </header>
  );
}

function MusicLayoutContent({ children }) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-black text-white selection:bg-[#1ed760] selection:text-black">
      {/* Spotify Top Bar */}
      <SpotifyTopBar onMenuClick={() => setIsMobileMenuOpen((open) => !open)} />

      {/* App shell: 3-Panel Spotify Layout */}
      <div className="h-[100dvh] pb-[92px] pt-14 px-2">
        <div className="mx-auto flex h-full max-w-[1920px] gap-2">
          {/* Sol: "Kitaplığın" Paneli */}
          <MusicSidebar
            isOpen={isMobileMenuOpen}
            onClose={() => setIsMobileMenuOpen(false)}
          />

          {/* Orta: Ana İçerik Paneli */}
          <main className="relative min-w-0 flex-1 overflow-y-auto overflow-x-hidden rounded-lg bg-[#121212] p-4 sm:p-6 lg:p-7 shadow-2xl">
            {children}
          </main>

          {/* Sağ: "Şimdi Çalıyor" Paneli */}
          <MusicRightPanel />
        </div>
      </div>

      {/* Alt: Spotify Çalma Çubuğu */}
      <MusicPlayer />
    </div>
  );
}

export default function MusicLayout({ children }) {
  return (
    <MusicProvider>
      <MusicLayoutContent>
        {children}
      </MusicLayoutContent>
    </MusicProvider>
  );
}
