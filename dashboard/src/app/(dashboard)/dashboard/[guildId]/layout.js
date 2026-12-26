'use client';

import { Navbar } from '@/components/layout/Navbar';
import { Sidebar } from '@/components/layout/Sidebar';
import { useParams } from 'next/navigation';
import { useState } from 'react';

export default function GuildLayout({ children }) {
  const params = useParams();
  const guildId = params.guildId;
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  return (
    <>
      <Navbar onMenuClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} />
      <Sidebar guildId={guildId} isOpen={isMobileMenuOpen} onClose={() => setIsMobileMenuOpen(false)} />
      <main className="min-h-screen bg-[#0d0e17] relative pt-14 lg:pl-[260px] overflow-hidden">
        {/* Dynamic Cosmic Background */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden z-0">
          <div className="absolute -top-[20%] -left-[10%] w-[50%] h-[50%] bg-violet-600/22 rounded-full blur-[120px] mix-blend-screen animate-pulse" style={{ animationDuration: '4s' }} />
          <div className="absolute top-[40%] -right-[10%] w-[40%] h-[40%] bg-blue-600/22 rounded-full blur-[120px] mix-blend-screen animate-pulse" style={{ animationDuration: '7s' }} />
          <div className="absolute -bottom-[20%] left-[20%] w-[60%] h-[60%] bg-fuchsia-600/22 rounded-full blur-[120px] mix-blend-screen animate-pulse" style={{ animationDuration: '5s' }} />
          {/* Subtle noise texture */}
          <div className="absolute inset-0 bg-[url('/noise.png')] opacity-[0.02] mix-blend-overlay" />
        </div>
        
        {/* Page Content wrapper with z-index to stay above background */}
        <div className="relative z-10 mx-auto max-w-[1100px] px-6 py-8">
          {children}
        </div>
      </main>
    </>
  );
}
