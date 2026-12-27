'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/providers/ToastProvider';
import { secureFetch } from '@/lib/secureFetch';
import { Trophy, MessageSquare, Mic } from 'lucide-react';

export default function LeaderboardPage() {
  const { guildId } = useParams();
  const { toast } = useToast();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      try {
        const res = await secureFetch(`/api/guilds/${guildId}/leaderboard`);
        if (!res.ok) throw new Error('Veriler yüklenemedi');
        const json = await res.json();
        setData(json);
      } catch (err) {
        toast({ title: 'Hata', description: err.message, type: 'error' });
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [guildId]);

  if (loading) return <div className="flex items-center justify-center min-h-[60vh]"><Spinner size="lg" /></div>;

  const msgTop = data?.messageTop || [];
  const vcTop = data?.voiceTop || [];

  const formatDuration = (seconds) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    if (h > 0) return `${h}s ${m}d`;
    return `${m} dk`;
  };

  const TopList = ({ title, items, icon: Icon, color, valueKey, valueLabel, formatValue = undefined }) => (
    <Card className="border-white/5 bg-white/[0.02]">
      <CardHeader className="pb-3 border-b border-white/5">
        <CardTitle className="text-lg flex items-center gap-2">
          <Icon className={`w-5 h-5 ${color}`} /> {title}
        </CardTitle>
        <CardDescription>Sunucudaki en aktif 50 kullanıcı</CardDescription>
      </CardHeader>
      <CardContent className="pt-4 p-0">
        <div className="max-h-[600px] overflow-auto custom-scrollbar">
          {items.length === 0 ? (
            <div className="text-center py-8 text-gray-500">Henüz veri yok.</div>
          ) : (
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-gray-400 uppercase bg-white/[0.02] sticky top-0 backdrop-blur-md">
                <tr>
                  <th className="px-4 py-3 w-12 text-center">#</th>
                  <th className="px-4 py-3">Kullanıcı</th>
                  <th className="px-4 py-3 text-right">{valueLabel}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, index) => (
                  <tr key={item.user_id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                    <td className="px-4 py-3 text-center font-medium text-gray-400">
                      {index + 1 === 1 && <span className="text-yellow-400">1</span>}
                      {index + 1 === 2 && <span className="text-gray-300">2</span>}
                      {index + 1 === 3 && <span className="text-amber-600">3</span>}
                      {index + 1 > 3 && index + 1}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {item.profile ? (
                          <>
                            <img src={item.profile.avatar} className="w-6 h-6 rounded-full" alt="avatar" />
                            <span className="text-gray-200">{item.profile.username}</span>
                          </>
                        ) : (
                          <>
                            <div className="w-6 h-6 rounded-full bg-white/10" />
                            <span className="text-gray-500">Bilinmiyor ({item.user_id})</span>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-gray-300">
                      {formatValue ? formatValue(item[valueKey]) : item[valueKey]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2"><Trophy className="h-6 w-6 text-yellow-400" /> Liderlik Tablosu</h1>
        <p className="text-gray-400 mt-1">Sunucu içi aktivite sıralamaları</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <TopList 
          title="Mesaj Sıralaması" 
          items={msgTop} 
          icon={MessageSquare} 
          color="text-blue-400"
          valueKey="total_messages"
          valueLabel="Mesaj"
        />
        <TopList 
          title="Ses Sıralaması" 
          items={vcTop} 
          icon={Mic} 
          color="text-emerald-400"
          valueKey="total_duration"
          valueLabel="Süre"
          formatValue={formatDuration}
        />
      </div>
    </div>
  );
}
