'use client';

import { ShieldAlert, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';

export default function BannedPage() {
  return (
    <div className="min-h-screen bg-[#050110] flex flex-col items-center justify-center relative overflow-hidden px-4">
      {/* Background Effects */}
      <div className="absolute inset-0 pointer-events-none -z-10">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-red-600/[0.03] blur-[120px] rounded-full" />
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-red-500/20 to-transparent" />
        
        <div 
          className="absolute inset-0 opacity-[0.02]"
          style={{
            backgroundImage: `linear-gradient(rgba(239, 68, 68, 0.2) 1px, transparent 1px), linear-gradient(90deg, rgba(239, 68, 68, 0.2) 1px, transparent 1px)`,
            backgroundSize: '40px 40px',
            maskImage: 'radial-gradient(circle at center, black, transparent 80%)'
          }}
        />
      </div>

      <div className="max-w-md w-full animate-fadeUp text-center">
        {/* Icon */}
        <div className="relative mx-auto w-24 h-24 mb-8">
          <div className="absolute inset-0 bg-red-500/20 blur-xl rounded-full animate-pulse" />
          <div className="relative h-full w-full bg-red-500/10 border border-red-500/20 rounded-2xl flex items-center justify-center shadow-[0_0_30px_rgba(239,68,68,0.15)]">
            <ShieldAlert className="h-10 w-10 text-red-500" />
          </div>
        </div>

        {/* Content */}
        <h1 className="text-4xl font-bold text-white mb-4">
          Erişim <span className="text-red-500">Engellendi</span>
        </h1>
        <p className="text-gray-400 mb-8 leading-relaxed">
          Hesabınız veya IP adresiniz güvenlik politikalarımızı ihlal ettiği gerekçesiyle sistemden uzaklaştırılmıştır. Yönetim paneline erişiminiz durduruldu.
        </p>

        {/* Actions */}
        <div className="flex flex-col gap-3 sm:flex-row justify-center">
          <Button 
            variant="outline" 
            onClick={() => window.location.href = '/'} 
            className="border-white/10 hover:bg-white/5"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Ana Sayfaya Dön
          </Button>
          <Button 
            className="bg-red-500 hover:bg-red-600 text-white border-0 shadow-[0_0_20px_rgba(239,68,68,0.2)]"
            onClick={() => window.open('https://discord.gg/nexus', '_blank')}
          >
            İtiraz Et
          </Button>
        </div>
      </div>
    </div>
  );
}
