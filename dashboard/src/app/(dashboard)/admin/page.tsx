'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { ShieldAlert, ShieldCheck, Activity, Users } from 'lucide-react';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/providers/ToastProvider';
import { secureFetch } from '@/lib/secureFetch';

export default function AdminOverviewPage() {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    async function fetchStats() {
      try {
        const res = await secureFetch('/api/admin/stats');
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error || 'Veriler alınamadı');
        }
        const data = await res.json();
        setStats(data);
      } catch (err) {
        toast({ title: 'Hata', description: err.message, type: 'error' });
      } finally {
        setLoading(false);
      }
    }
    fetchStats();
  }, []);

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!stats) return null;

  const statCards = [
    {
      title: 'Toplam Banlı IP',
      value: stats.totalBans || 0,
      icon: ShieldAlert,
      color: 'text-red-400',
      bg: 'bg-red-500/10 border-red-500/20'
    },
    {
      title: 'Kalıcı Banlar',
      value: stats.permanentBans || 0,
      icon: Users,
      color: 'text-orange-400',
      bg: 'bg-orange-500/10 border-orange-500/20'
    },
    {
      title: 'Geçici Banlar',
      value: stats.tempBans || 0,
      icon: Activity,
      color: 'text-yellow-400',
      bg: 'bg-yellow-500/10 border-yellow-500/20'
    },
    {
      title: 'Güvenli (Whitelist) IP',
      value: stats.whitelistedIPs || 0,
      icon: ShieldCheck,
      color: 'text-green-400',
      bg: 'bg-green-500/10 border-green-500/20'
    }
  ];

  return (
    <div className="space-y-8 animate-fadeIn">
      <div>
        <h1 className="text-3xl font-bold text-white tracking-tight">Genel Bakış</h1>
        <p className="text-sm text-gray-400 mt-2">Güvenlik durumu ve sistem istatistikleri.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <Card key={index} className={`border ${stat.bg}`}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-gray-300">
                  {stat.title}
                </CardTitle>
                <Icon className={`h-5 w-5 ${stat.color}`} />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-white">{stat.value}</div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
