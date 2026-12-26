'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { 
  Users, ShieldAlert, Ticket, Star, 
  MessageSquare, Volume2, TrendingUp, AlertTriangle,
  Zap, Clock
} from 'lucide-react';
import { secureFetch } from '@/lib/secureFetch';

function StatCard({ icon: Icon, title, value, description, colorClass, gradientClass, delay }) {
  return (
    <Card interactive className={`animate-fadeUp relative overflow-hidden`} style={{ animationDelay: `${delay}ms` }}>
      <div className={`absolute top-0 right-0 w-32 h-32 opacity-10 rounded-full blur-3xl -mr-10 -mt-10 ${gradientClass}`} />
      <CardContent className="p-6 relative z-10">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm font-medium text-gray-400">{title}</p>
            <p className="mt-2 text-3xl font-bold text-white tracking-tight">{value}</p>
            {description && (
              <p className="mt-2 text-[13px] text-gray-500 font-medium flex items-center gap-1.5">
                <span className={`inline-block w-1.5 h-1.5 rounded-full ${colorClass.replace('text-', 'bg-')}`} />
                {description}
              </p>
            )}
          </div>
          <div className={`rounded-xl bg-white/[0.03] border border-white/[0.06] p-3 shadow-inner ${colorClass}`}>
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function MiniChart({ data, label, color = '#8b5cf6', fillGradient }) {
  if (!data || data.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center text-sm text-gray-500 bg-white/[0.01] rounded-lg border border-white/[0.02] border-dashed">
        Son 7 güne ait veri bulunmuyor
      </div>
    );
  }
  
  const maxVal = Math.max(...data.map(d => d.value || 0), 1);
  
  return (
    <div className="flex h-40 items-end gap-1.5 mt-4">
      {data.map((d, i) => {
        const height = ((d.value || 0) / maxVal) * 100;
        return (
          <div key={i} className="group relative flex-1 flex flex-col items-center justify-end">
            <div className="absolute -top-10 hidden group-hover:flex flex-col items-center z-10">
              <div className="rounded-lg bg-[#111119] border border-white/[0.08] px-2.5 py-1.5 text-xs font-medium text-white shadow-xl whitespace-nowrap">
                <span className="text-[10px] text-gray-400 block mb-0.5">{d.label}</span>
                {d.value || 0} {label}
              </div>
              <div className="w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-t-[5px] border-t-white/[0.08] mt-px" />
            </div>
            
            <div
              className="w-full rounded-t-sm transition-all duration-300 group-hover:opacity-100 opacity-60"
              style={{ 
                height: `${Math.max(height, 4)}%`, 
                background: `linear-gradient(to top, ${color}20, ${color})`,
                boxShadow: `0 0 10px ${color}30`
              }}
            />
            <span className="mt-2 text-[10px] font-medium text-gray-600 truncate w-full text-center group-hover:text-gray-400 transition-colors">
              {d.label.split('.')[0]}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export default function OverviewPage() {
  const params = useParams();
  const guildId = params.guildId;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function fetchOverview() {
      try {
        const res = await secureFetch(`/api/guilds/${guildId}/overview`);
        if (!res.ok) throw new Error('Failed to fetch overview');
        const json = await res.json();
        setData(json);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    fetchOverview();
  }, [guildId]);

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-500/10 bg-red-500/[0.02] p-8 text-center animate-fadeUp">
        <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-red-500/10 mb-4">
          <AlertTriangle className="h-6 w-6 text-red-400" />
        </div>
        <h3 className="text-lg font-medium text-white mb-1">Veriler Yüklenemedi</h3>
        <p className="text-sm text-red-400/80">{error}</p>
      </div>
    );
  }

  const stats = data?.stats || {};
  const charts = data?.charts || {};

  // Format chart data
  const messageChartData = (charts.messageActivity || []).map(d => ({
    label: d.date?.slice(5) || '',
    value: d.messages || 0
  }));

  const voiceChartData = (charts.voiceActivity || []).map(d => ({
    label: d.date?.slice(5) || '',
    value: Math.round((d.duration || 0) / 60) // minutes
  }));

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.04] pb-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-500/10 border border-violet-500/20 text-violet-400 text-xs font-semibold uppercase tracking-wider mb-3">
            <Zap className="h-3.5 w-3.5" />
            Canlı İstatistikler
          </div>
          <h1 className="text-3xl font-bold text-white tracking-tight">Genel Bakış</h1>
          <p className="text-sm text-gray-500 mt-2">Sunucunuzun son 7 günlük özet verileri ve anlık durumu.</p>
        </div>
        <div className="flex items-center gap-2 text-xs font-medium text-gray-500 bg-white/[0.02] border border-white/[0.04] rounded-lg px-3 py-2">
          <Clock className="h-4 w-4 text-emerald-400" />
          Otomatik Yenileniyor
        </div>
      </div>

      {/* Main Stats Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard 
          delay={100}
          icon={Users} 
          title="Toplam Üye" 
          value={stats.totalMembers || 0} 
          description="Sunucudaki kişi sayısı"
          colorClass="text-pink-400" 
          gradientClass="bg-pink-500"
        />
        <StatCard 
          delay={150}
          icon={Users} 
          title="Son 7 Gün Yeni Üye" 
          value={stats.recentJoins || 0} 
          description="Sunucu büyümesi"
          colorClass="text-emerald-400" 
          gradientClass="bg-emerald-500"
        />
        <StatCard 
          delay={200}
          icon={MessageSquare} 
          title="Son 7 Gün Mesaj" 
          value={messageChartData.reduce((acc, curr) => acc + curr.value, 0)} 
          description="Genel aktivite"
          colorClass="text-blue-400" 
          gradientClass="bg-blue-500"
        />
        <StatCard 
          delay={250}
          icon={Volume2} 
          title="Son 7 Gün Ses (Dk)" 
          value={voiceChartData.reduce((acc, curr) => acc + curr.value, 0)} 
          description="Sesli etkileşim"
          colorClass="text-violet-400" 
          gradientClass="bg-violet-500"
        />
        <StatCard 
          delay={300}
          icon={Star} 
          title="Seviye Kullanıcıları" 
          value={stats.levelUsers || 0} 
          description="Aktif rank sistemi"
          colorClass="text-amber-400" 
          gradientClass="bg-amber-500"
        />
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card interactive className="animate-fadeUp" style={{ animationDelay: '300ms' }}>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base text-white/90">Mesaj Aktivitesi</CardTitle>
                <CardDescription>Son 7 günlük mesaj sayısı değişimi</CardDescription>
              </div>
              <div className="p-2 rounded-lg bg-blue-500/10 text-blue-400">
                <MessageSquare className="h-4 w-4" />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <MiniChart data={messageChartData} label="mesaj" color="#3b82f6" />
          </CardContent>
        </Card>

        <Card interactive className="animate-fadeUp" style={{ animationDelay: '350ms' }}>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base text-white/90">Ses Aktivitesi</CardTitle>
                <CardDescription>Son 7 günlük ses kanalı kullanımı</CardDescription>
              </div>
              <div className="p-2 rounded-lg bg-violet-500/10 text-violet-400">
                <Volume2 className="h-4 w-4" />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <MiniChart data={voiceChartData} label="dk" color="#8b5cf6" />
          </CardContent>
        </Card>
      </div>

      {/* Moderation Warning Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard 
          delay={400}
          icon={ShieldAlert} 
          title="Toplam Uyarı" 
          value={stats.totalWarnings || 0} 
          colorClass="text-rose-400" 
          gradientClass="bg-rose-500"
        />
        <StatCard 
          delay={450}
          icon={AlertTriangle} 
          title="Aktif Jail" 
          value={stats.activeJails || 0} 
          colorClass="text-orange-400" 
          gradientClass="bg-orange-500"
        />
        <StatCard 
          delay={500}
          icon={Ticket} 
          title="Açık Biletler" 
          value={stats.openTickets || 0} 
          description={`Toplam Bilet: ${stats.totalTickets || 0}`} 
          colorClass="text-cyan-400" 
          gradientClass="bg-cyan-500"
        />
      </div>
    </div>
  );
}
