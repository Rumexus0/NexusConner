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
      <main className="min-h-screen bg-[#0c0f14] text-[#e8edf4] relative pt-14 lg:pl-[260px]">
        {/* Subtle static top gradient wash — zero pulsing glow */}
        <div
          className="pointer-events-none fixed inset-x-0 top-14 h-72 z-0 opacity-60"
          style={{
            background: 'radial-gradient(60% 100% at 50% 0%, rgba(45, 212, 191, 0.06) 0%, transparent 100%)',
          }}
        />
        <div className="relative z-10 mx-auto max-w-[1140px] px-5 sm:px-8 py-8">
          {children}
        </div>
      </main>
    </>
  );
}
