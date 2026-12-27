'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/providers/ToastProvider';
import { secureFetch } from '@/lib/secureFetch';
import { Hash, Lock, Unlock, Timer, Search } from 'lucide-react';

export default function ChannelsPage() {
  const { guildId } = useParams();
  const { toast } = useToast();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<any>({});
  const [search, setSearch] = useState('');
  const [slowmodeInputs, setSlowmodeInputs] = useState<any>({});

  const fetchData = async () => {
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/channels/manage`);
      if (!res.ok) throw new Error('Kanallar yüklenemedi');
      const json = await res.json();
      setData(json);
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, [guildId]);

  const handleAction = async (channelId: any, action: any, value: any = undefined) => {
    setActionLoading(prev => ({ ...prev, [channelId + action]: true }));
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/channels/manage`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, channelId, value })
      });
      if (!res.ok) throw new Error('İşlem başarısız');
      toast({ title: 'Başarılı', description: action === 'lock' ? 'Kanal kilitlendi' : action === 'unlock' ? 'Kanal kilidi açıldı' : `Slowmode ${value}s olarak ayarlandı`, type: 'success' });
      if (action === 'lock' || action === 'unlock') {
        setData(prev => {
          if (!prev) return prev;
          return {
            ...prev,
            channels: prev.channels.map(ch => ch.id === channelId ? { ...ch, isLocked: action === 'lock' } : ch)
          };
        });
      }
      await fetchData();
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setActionLoading(prev => ({ ...prev, [channelId + action]: false }));
    }
  };

  if (loading) return <div className="flex items-center justify-center min-h-[60vh]"><Spinner size="lg" /></div>;

  const channels = data?.channels || [];
  const categories = data?.categories || [];
  const filtered = channels.filter(ch => ch.name.toLowerCase().includes(search.toLowerCase()));

  // Group by category
  const grouped = {};
  grouped['Kategorisiz'] = [];
  categories.forEach(cat => { grouped[cat.name] = []; });
  filtered.forEach(ch => {
    const cat = categories.find(c => c.id === ch.parent_id);
    if (cat) grouped[cat.name].push(ch);
    else grouped['Kategorisiz'].push(ch);
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2"><Hash className="h-6 w-6 text-violet-400" /> Kanal Yönetimi</h1>
        <p className="text-gray-400 mt-1">Kanalları kilitleyin, kilidini açın ve slowmode ayarlayın</p>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
        <Input placeholder="Kanal ara..." value={search} onChange={e => setSearch(e.target.value)} className="pl-10" />
      </div>

      {Object.entries(grouped).map(([catName, chans]: [string, any]) => {
        if (chans.length === 0) return null;
        return (
          <Card key={catName} className="border-white/5 bg-white/[0.02]">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold text-gray-400 uppercase tracking-wider">{catName}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {chans.map(ch => (
                <div key={ch.id} className="flex items-center justify-between p-3 rounded-lg bg-white/[0.03] border border-white/5 hover:border-white/10 transition-all group">
                  <div className="flex items-center gap-3">
                    <Hash className="h-4 w-4 text-gray-500" />
                    <span className="text-sm text-gray-200 font-medium">{ch.name}</span>
                    {ch.isLocked && <Badge variant="destructive" className="text-[10px] px-1.5 py-0">Kilitli</Badge>}
                    {ch.rate_limit_per_user > 0 && <Badge className="text-[10px] px-1.5 py-0 bg-amber-500/20 text-amber-400 border-amber-500/20">{ch.rate_limit_per_user}s</Badge>}
                  </div>
                  <div className="flex items-center gap-2">
                    {/* Slowmode */}
                    <div className="flex items-center gap-1">
                      <Input
                        type="number"
                        min="0"
                        max="21600"
                        placeholder="sn"
                        className="w-16 h-7 text-xs"
                        value={slowmodeInputs[ch.id] ?? ''}
                        onChange={e => setSlowmodeInputs(prev => ({ ...prev, [ch.id]: e.target.value }))}
                      />
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs text-amber-400 hover:bg-amber-500/10"
                        disabled={actionLoading[ch.id + 'slowmode']}
                        onClick={() => handleAction(ch.id, 'slowmode', slowmodeInputs[ch.id] || '0')}
                      >
                        <Timer className="h-3 w-3" />
                      </Button>
                    </div>
                    {/* Lock/Unlock */}
                    {ch.isLocked ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs text-emerald-400 hover:bg-emerald-500/10"
                        disabled={actionLoading[ch.id + 'unlock']}
                        onClick={() => handleAction(ch.id, 'unlock')}
                      >
                        <Unlock className="h-3.5 w-3.5 mr-1" /> Aç
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs text-red-400 hover:bg-red-500/10"
                        disabled={actionLoading[ch.id + 'lock']}
                        onClick={() => handleAction(ch.id, 'lock')}
                      >
                        <Lock className="h-3.5 w-3.5 mr-1" /> Kilitle
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
