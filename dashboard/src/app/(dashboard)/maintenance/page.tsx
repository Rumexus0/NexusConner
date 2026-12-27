'use client';

import { useEffect, useState } from 'react';
import { secureFetch } from '@/lib/secureFetch';
import { Construction, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export default function MaintenancePage() {
  const [reason, setReason] = useState('Sistemlerde bakım çalışması yapılmaktadır.');

  useEffect(() => {
    async function fetchReason() {
      try {
        const res = await secureFetch('/api/maintenance');
        const data = await res.json();
        if (data.maintenance && data.reason) {
          setReason(data.reason);
        }
      } catch (e) {
        console.error(e);
      }
    }
    fetchReason();
  }, []);

  return (
    <div className="min-h-screen bg-[#050110] flex items-center justify-center relative overflow-hidden">
      {/* Dynamic Cosmic Background */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute top-[20%] -left-[10%] w-[50%] h-[50%] bg-orange-600/10 rounded-full blur-[120px] mix-blend-screen animate-pulse" style={{ animationDuration: '4s' }} />
        <div className="absolute bottom-[20%] -right-[10%] w-[40%] h-[40%] bg-amber-600/10 rounded-full blur-[120px] mix-blend-screen animate-pulse" style={{ animationDuration: '7s' }} />
        <div className="absolute inset-0 bg-[url('/noise.png')] opacity-[0.02] mix-blend-overlay" />
      </div>

      <div className="relative z-10 p-8 max-w-lg w-full">
        <div className="bg-black/40 border border-orange-500/20 rounded-2xl p-8 backdrop-blur-xl text-center space-y-6">
          <div className="flex justify-center">
            <div className="w-20 h-20 bg-orange-500/10 rounded-full flex items-center justify-center border border-orange-500/20">
              <Construction className="w-10 h-10 text-orange-400" />
            </div>
          </div>
          
          <div className="space-y-2">
            <h1 className="text-3xl font-bold text-white tracking-tight">Bakım Modu</h1>
            <p className="text-gray-400">Nexus Bot ve Dashboard şu anda bakımdadır.</p>
          </div>

          <div className="bg-black/50 border border-white/5 rounded-lg p-4">
            <p className="text-orange-300/80 text-sm font-medium">
              {reason}
            </p>
          </div>

          <div className="pt-4">
            <p className="text-xs text-gray-500 mb-4">Eğer bir geliştiriciyseniz ve bu ekrana takılıyorsanız, Discord hesabınız ile tekrar giriş yapmayı deneyin.</p>
            <Button onClick={() => window.location.href = '/api/auth/login'} className="w-full bg-orange-500/10 hover:bg-orange-500/20 text-orange-400 border border-orange-500/20">
              Geliştirici Girişi
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
