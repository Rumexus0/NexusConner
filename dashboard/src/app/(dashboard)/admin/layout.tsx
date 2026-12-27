'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { ShieldAlert, ShieldCheck, LayoutDashboard, Menu, X, ArrowLeft, History, Construction, Monitor } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export default function AdminLayout({ children }) {
  const pathname = usePathname();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const links = [
    { name: 'Genel Bakış', href: '/admin', icon: LayoutDashboard },
    { name: 'Bot Durumu', href: '/admin/bot-status', icon: Monitor },
    { name: 'Bakım Modu', href: '/admin/maintenance', icon: Construction },
    { name: 'Güvenlik Kayıtları', href: '/admin/audit-logs', icon: History },
    { name: 'Ban Yönetimi', href: '/admin/bans', icon: ShieldAlert },
    { name: 'Güvenli Liste', href: '/admin/whitelist', icon: ShieldCheck },
  ];

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Mobile Sidebar Overlay */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 z-40 bg-black/80 backdrop-blur-sm lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside 
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-72 transform border-r border-white/10 bg-background/95 backdrop-blur-xl transition-transform duration-300 ease-in-out lg:static lg:translate-x-0",
          isSidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-16 items-center justify-between px-6 border-b border-white/5">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/20 text-primary">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold text-white tracking-tight">Yönetici Paneli</span>
          </div>
          <button 
            onClick={() => setIsSidebarOpen(false)}
            className="rounded-md p-1.5 text-gray-400 hover:bg-white/5 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-4 space-y-1">
          {links.map((link) => {
            const isActive = pathname === link.href;
            const Icon = link.icon;
            
            return (
              <Link 
                key={link.href} 
                href={link.href}
                onClick={() => setIsSidebarOpen(false)}
                className={cn(
                  "group flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200",
                  isActive 
                    ? "bg-primary/10 text-primary shadow-sm ring-1 ring-primary/20" 
                    : "text-gray-400 hover:bg-white/5 hover:text-gray-100"
                )}
              >
                <div className="flex items-center gap-3">
                  <Icon className={cn(
                    "h-5 w-5 transition-colors",
                    isActive ? "text-primary" : "text-gray-500 group-hover:text-gray-300"
                  )} />
                  {link.name}
                </div>
              </Link>
            );
          })}
        </nav>
        
        <div className="p-4 border-t border-white/5">
          <Link href="/">
            <Button variant="ghost" className="w-full justify-start text-gray-400 hover:text-white">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Sisteme Dön
            </Button>
          </Link>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex flex-1 flex-col overflow-hidden relative">
        <header className="flex h-16 items-center gap-4 border-b border-white/5 bg-background/50 px-6 backdrop-blur-xl lg:hidden">
          <button 
            onClick={() => setIsSidebarOpen(true)}
            className="rounded-md p-1.5 text-gray-400 hover:bg-white/5 hover:text-white"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm font-medium text-white">Menü</span>
        </header>

        <div className="flex-1 overflow-y-auto">
          <div className="container mx-auto max-w-6xl p-6 lg:p-8">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
