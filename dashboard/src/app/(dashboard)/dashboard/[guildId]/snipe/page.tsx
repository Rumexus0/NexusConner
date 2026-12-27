'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Toggle } from '@/components/ui/Toggle';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/providers/ToastProvider';
import { Input } from '@/components/ui/Input';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { secureFetch } from '@/lib/secureFetch';
import { Target, Trash2, Clock, Image as ImageIcon, Search } from 'lucide-react';

export default function SnipePage() {
  const { guildId } = useParams();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({ enabled: 1, snipes: [] });
  const [actionLoading, setActionLoading] = useState(false);
  const [clearLoading, setClearLoading] = useState(false);
  const [members, setMembers] = useState<any[]>([]);

  const [searchUserId, setSearchUserId] = useState('');

  const fetchData = async (userId = '') => {
    setLoading(true);
    try {
      const url = userId ? `/api/guilds/${guildId}/snipe?userId=${userId}` : `/api/guilds/${guildId}/snipe`;
      const res = await secureFetch(url);
      if (!res.ok) throw new Error('Veriler yüklenemedi');
      const json = await res.json();
      setData(json);
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, [guildId]);

  useEffect(() => {
    async function fetchMembers() {
      try {
        const res = await secureFetch(`/api/guilds/${guildId}/members`);
        if (res.ok) {
          const json = await res.json();
          setMembers(json);
        }
      } catch (e) {
        console.error('Members fetch error', e);
      }
    }
    fetchMembers();
  }, [guildId]);

  const handleSearch = () => {
    fetchData(searchUserId);
  };

  const memberOptions = [
    { value: '', label: 'Tüm Kullanıcılar' },
    ...members.map(m => ({
      value: m.id,
      label: m.global_name ? `${m.global_name} (@${m.username})` : `@${m.username}`,
      avatar: m.avatar
    }))
  ];

  const toggleSnipe = async (checked) => {
    setActionLoading(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/snipe`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: checked ? 1 : 0 })
      });
      if (!res.ok) throw new Error('Güncellenemedi');
      setData(prev => ({ ...prev, enabled: checked ? 1 : 0 }));
      toast({ title: 'Başarılı', description: `Snipe sistemi ${checked ? 'açıldı' : 'kapatıldı'}`, type: 'success' });
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setActionLoading(false);
    }
  };

  const clearSnipes = async () => {
    if (!confirm('Tüm silinen mesaj kayıtlarını kalıcı olarak silmek istediğinize emin misiniz?')) return;
    
    setClearLoading(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/snipe`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Temizlenemedi');
      setData(prev => ({ ...prev, snipes: [] }));
      toast({ title: 'Başarılı', description: 'Tüm kayıtlar silindi', type: 'success' });
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setClearLoading(false);
    }
  };

  if (loading) return <div className="flex items-center justify-center min-h-[60vh]"><Spinner size="lg" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2"><Target className="h-6 w-6 text-indigo-400" /> Snipe Sistemi</h1>
          <p className="text-gray-400 mt-1">Silinen mesajları kaydedin ve görüntüleyin</p>
        </div>
        <div className="flex items-center gap-4">
          {actionLoading ? <Spinner size="sm" /> : (
            <Toggle
              checked={data.enabled === 1}
              onCheckedChange={toggleSnipe}
              label={data.enabled ? 'Sistem Açık' : 'Sistem Kapalı'}
            />
          )}
        </div>
      </div>

      <Card className="border-white/5 bg-white/[0.02]">
        <CardHeader className="pb-3 border-b border-white/5 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-lg">Son Silinen Mesajlar</CardTitle>
            <CardDescription>Sunucudaki en son silinen 50 mesaj (Tüm Kanallar)</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-64">
              <SearchableSelect 
                options={memberOptions}
                value={searchUserId}
                onChange={(val) => {
                  setSearchUserId(val);
                  fetchData(val);
                }}
                placeholder="Kullanıcı ara..."
              />
            </div>
            <Button 
              variant="destructive" 
              size="sm"
              className="h-9"
              disabled={clearLoading || data.snipes.length === 0}
              onClick={clearSnipes}
            >
              {clearLoading ? <Spinner size="sm" className="mr-2" /> : <Trash2 className="w-4 h-4 mr-2" />}
              Geçmişi Temizle
            </Button>
          </div>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="space-y-3">
            {data.snipes.length === 0 ? (
              <div className="text-center py-8 text-gray-500">Kayıtlı silinmiş mesaj bulunamadı.</div>
            ) : (
              data.snipes.map(snipe => {
                let attachments = [];
                try { attachments = JSON.parse(snipe.attachments || '[]'); } catch (e) {}

                return (
                  <div key={snipe.id} className="p-3 rounded-lg bg-white/[0.03] border border-white/5 flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <img src={snipe.avatar_url || 'https://cdn.discordapp.com/embed/avatars/0.png'} className="w-6 h-6 rounded-full" alt="avatar" />
                        <span className="font-medium text-gray-200 text-sm">{snipe.author_tag}</span>
                        <span className="text-xs text-gray-500">({snipe.author_id})</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-gray-500">
                        <Clock className="w-3 h-3" />
                        {new Date(snipe.timestamp).toLocaleString('tr-TR')}
                      </div>
                    </div>
                    
                    <div className="text-sm text-gray-300 pl-8">
                      {snipe.content && <p className="whitespace-pre-wrap">{snipe.content}</p>}
                      {attachments.length > 0 && (
                        <div className="mt-2 flex items-center gap-2 text-xs text-indigo-400 bg-indigo-500/10 px-2 py-1 rounded inline-flex">
                          <ImageIcon className="w-3 h-3" /> {attachments.length} Ek (Resim/Video vb.)
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
