'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { useState } from 'react';
import { 
  LayoutDashboard, 
  Settings, 
  ShieldAlert, 
  Users, 
  Ticket, 
  Star, 
  ScrollText,
  ChevronLeft,
  PartyPopper,
  ClipboardList,
  Shield,
  Cpu,
  Activity,
  Terminal,
  Smile,
  Gavel,
  Command,
  Wallet,
  FileType,
  Mic,
  Type,
  Music,
  Disc,
  Bot,
  Gamepad2,
  Swords,
  ChevronDown,
  Hash,
  Ban,
  History,
  SmilePlus,
  EyeOff,
  Target,
  Trophy,
  RefreshCw,
  Volume2,
  Mail
} from 'lucide-react';

export function Sidebar({ guildId, isOpen, onClose }) {
  const pathname = usePathname();
  const [openCategory, setOpenCategory] = useState<any>(null);

  const categories = [
    {
      label: 'Genel',
      items: [
        { name: 'Genel Bakış', href: `/dashboard/${guildId}/overview`, icon: LayoutDashboard },
        { name: 'Genel Ayarlar', href: `/dashboard/${guildId}/general`, icon: Settings },
        { name: 'Hoşgeldin', href: `/dashboard/${guildId}/welcome`, icon: PartyPopper },
      ]
    },
    {
      label: 'Moderasyon',
      items: [
        { name: 'Moderasyon', href: `/dashboard/${guildId}/moderation`, icon: ShieldAlert },
        { name: 'Kanallar', href: `/dashboard/${guildId}/channels`, icon: Hash },
        { name: 'Yasaklılar & İnfaz', href: `/dashboard/${guildId}/bans`, icon: Ban },
        { name: 'Ban Geçmişi', href: `/dashboard/${guildId}/ban-history`, icon: History },
        { name: 'Uyarı Sistemi', href: `/dashboard/${guildId}/penalty-settings`, icon: Gavel },
        { name: 'Snipe Sistemi', href: `/dashboard/${guildId}/snipe`, icon: Target },
        { name: 'Kayıt Sistemi', href: `/dashboard/${guildId}/registration`, icon: ClipboardList },
        { name: 'Koruma', href: `/dashboard/${guildId}/protection`, icon: Shield },
      ]
    },
    {
      label: 'Sistemler',
      items: [
        { name: 'Komut Yönetimi', href: `/dashboard/${guildId}/command-settings`, icon: Command },
        { name: 'Roller', href: `/dashboard/${guildId}/roles`, icon: Users },
        { name: 'Ticketlar', href: `/dashboard/${guildId}/tickets`, icon: Ticket },
        { name: 'Seviyeler', href: `/dashboard/${guildId}/levels`, icon: Star },
        { name: 'Oto Ses', href: `/dashboard/${guildId}/oto-ses`, icon: Volume2 },
        { name: 'Oto Sistemler', href: `/dashboard/${guildId}/auto-systems`, icon: Cpu },
        { name: 'Özel Oda', href: `/dashboard/${guildId}/ozel-oda`, icon: Mic },
        { name: 'Tepki Rol', href: `/dashboard/${guildId}/reaction-roles`, icon: Smile },
        { name: 'Emojiler', href: `/dashboard/${guildId}/emojis`, icon: SmilePlus },
        { name: 'Çekilişler', href: `/dashboard/${guildId}/giveaways`, icon: PartyPopper },
        { name: 'Özel Komutlar', href: `/dashboard/${guildId}/custom-commands`, icon: Terminal },
      ]
    },
    {
      label: 'Eğlence & Araçlar',
      items: [
        { name: 'NexusMusic', href: `/music`, icon: Music },
        { name: 'NSFW Ayarları', href: `/dashboard/${guildId}/nsfw-settings`, icon: EyeOff },
        { name: 'Yapay Zeka', href: `/dashboard/${guildId}/ai`, icon: Bot },
        { name: 'Kelime Oyunları', href: `/dashboard/${guildId}/word-games`, icon: Type },
        { name: 'Bedava Oyunlar', href: `/dashboard/${guildId}/free-games`, icon: Gamepad2 },
        { name: 'Açlık Oyunları', href: `/dashboard/${guildId}/hunger-games`, icon: Swords },
      ]
    },
    {
      label: 'İzleme & Gelişmiş',
      items: [
        { name: 'İstatistikler', href: `/dashboard/${guildId}/server-stats`, icon: Activity },
        { name: 'Davet Takip', href: `/dashboard/${guildId}/invites`, icon: Mail },
        { name: 'Liderlik Tablosu', href: `/dashboard/${guildId}/leaderboard`, icon: Trophy },
        { name: 'Bot Logları', href: `/dashboard/${guildId}/bot-logs`, icon: ScrollText },
        { name: 'Panel Geçmişi', href: `/dashboard/${guildId}/logs`, icon: LayoutDashboard },
        { name: 'Sıfırlama', href: `/dashboard/${guildId}/reset`, icon: RefreshCw },
      ]
    },
  ];

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div 
          className="fixed inset-0 top-14 z-20 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={onClose}
        />
      )}
      <aside className={cn(
        "fixed left-0 top-14 z-30 flex h-[calc(100vh-3.5rem)] w-[260px] flex-col border-r border-white/[0.06] bg-[#10151c] overflow-y-auto transition-transform duration-200 lg:translate-x-0",
        isOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="flex flex-col p-3">
        {/* Back Button */}
        <Link 
          href="/dashboard"
          onClick={() => onClose?.()}
          className="mb-3 flex items-center gap-2 rounded-lg px-3 py-2 text-[13px] font-medium text-slate-400 hover:bg-white/[0.04] hover:text-slate-100 transition-colors group"
        >
          <ChevronLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
          Sunucu Seçimi
        </Link>
        
        <div className="h-px bg-white/[0.06] mb-3" />
        
        {/* Categories */}
        <nav className="flex flex-col gap-1">
          {categories.map((category) => {
            return (
              <div key={category.label} className="mb-1.5">
                {/* Category Header */}
                <div className="px-3 py-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                    {category.label}
                  </span>
                </div>
                
                {/* Items */}
                <div className="flex flex-col gap-0.5">
                  {category.items.map((item) => {
                    const isActive = pathname === item.href;
                    const Icon = item.icon;
                    
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => onClose?.()}
                        className={cn(
                          'flex items-center gap-2.5 rounded-lg px-3 py-[7px] text-[13px] font-medium transition-colors duration-150 relative group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400/60',
                          isActive 
                            ? 'bg-teal-500/10 text-teal-300 border border-teal-400/20' 
                            : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-100 border border-transparent'
                        )}
                      >
                        {isActive && (
                          <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4 bg-teal-400 rounded-full" />
                        )}
                        <Icon className={cn(
                          'h-[15px] w-[15px] shrink-0 transition-colors',
                          isActive ? 'text-teal-300' : 'text-slate-500 group-hover:text-slate-300'
                        )} />
                        <span className="truncate">{item.name}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>
      </div>
    </aside>
    </>
  );
}
