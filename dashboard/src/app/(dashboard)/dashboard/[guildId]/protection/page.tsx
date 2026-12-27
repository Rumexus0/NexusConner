'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Toggle } from '@/components/ui/Toggle';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/providers/ToastProvider';
import { Save, RotateCcw, Plus, Trash2 } from 'lucide-react';
import { secureFetch } from '@/lib/secureFetch';

export default function ProtectionPage() {
  const { guildId } = useParams();
  const { toast } = useToast();
  const [data, setData] = useState<any>(null);
  const [original, setOriginal] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [newTargetType, setNewTargetType] = useState('user');
  const [newTargetId, setNewTargetId] = useState('');

  useEffect(() => {
    async function load() {
      try {
        const res = await secureFetch(`/api/guilds/${guildId}/protection`);
        if (!res.ok) throw new Error('Failed');
        const d = await res.json();
        setData(d);
        setOriginal(JSON.parse(JSON.stringify(d)));
      } catch (err) {
        toast({ title: 'Hata', description: err.message, type: 'error' });
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [guildId]);

  const handleAddWhitelist = () => {
    if (!newTargetId.trim()) return;
    if (data.whitelist?.some(item => item.target_id === newTargetId)) {
      toast({ title: 'Uyarı', description: 'Bu kişi/rol zaten ekli.', type: 'error' });
      return;
    }
    setData(prev => ({
      ...prev,
      whitelist: [...(prev.whitelist || []), { target_id: newTargetId, target_type: newTargetType }]
    }));
    setNewTargetId('');
  };

  const handleRemoveWhitelist = (targetId) => {
    setData(prev => ({
      ...prev,
      whitelist: prev.whitelist.filter(item => item.target_id !== targetId)
    }));
  };

  const hasChanges = JSON.stringify(data) !== JSON.stringify(original);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/protection`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error('Kayıt başarısız');
      setOriginal(JSON.parse(JSON.stringify(data)));
      toast({ title: 'Başarılı', description: 'Koruma ayarları kaydedildi.', type: 'success' });
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="flex h-64 items-center justify-center"><Spinner size="lg" /></div>;

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Koruma Sistemi</h1>
          <p className="text-gray-400">Spam, reklam ve raid koruması ayarları.</p>
        </div>
        <div className="flex items-center gap-3">
          {hasChanges && (
            <Button variant="outline" onClick={() => setData(JSON.parse(JSON.stringify(original)))}>
              <RotateCcw className="mr-2 h-4 w-4" /> Sıfırla
            </Button>
          )}
          <Button onClick={handleSave} isLoading={saving} disabled={!hasChanges} className="discord-gradient">
            <Save className="mr-2 h-4 w-4" /> Kaydet
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Koruma Durumu</CardTitle>
          <CardDescription>Spam, reklam ve hızlı mesaj korumasını aktif edin.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-white">Koruma Aktif</p>
              <p className="text-sm text-gray-400">Otomatik spam ve reklam algılama sistemi.</p>
            </div>
            <Toggle
              checked={!!data?.enabled}
              onChange={(val) => setData(prev => ({ ...prev, enabled: val }))}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Koruma Log Kanalı</CardTitle>
          <CardDescription>Koruma sistemi uyarılarının gönderileceği kanal.</CardDescription>
        </CardHeader>
        <CardContent>
          <select
            value={data?.logChannelId || ''}
            onChange={(e) => setData(prev => ({ ...prev, logChannelId: e.target.value || null }))}
            className="w-full rounded-md border border-white/10 bg-black px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="" className="bg-gray-900 text-gray-400">Kanal Seçin (Kapalı)</option>
            {data?.channels?.map(ch => (
              <option key={ch.id} value={ch.id} className="bg-gray-900 text-white">#{ch.name}</option>
            ))}
          </select>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Güvenilir Kullanıcılar / Roller</CardTitle>
          <CardDescription>Koruma sisteminden muaf tutulan kullanıcılar ve roller (Whitelist).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex flex-col sm:flex-row gap-4 p-4 rounded-lg bg-black border border-white/5">
            <select
              value={newTargetType}
              onChange={(e) => { setNewTargetType(e.target.value); setNewTargetId(''); }}
              className="rounded-md border border-white/10 bg-black px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary w-full sm:w-48"
            >
              <option value="user">Kullanıcı Seç</option>
              <option value="role">Rol Seç</option>
              <option value="channel">Kanal Seç (Muaf)</option>
            </select>
            
            {newTargetType === 'user' ? (
              <select
                value={newTargetId}
                onChange={(e) => setNewTargetId(e.target.value)}
                className="flex-1 rounded-md border border-white/10 bg-black px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="">Kullanıcı Seçin</option>
                {data?.members?.map(member => (
                  <option key={member.id} value={member.id}>{member.global_name || member.username} (@{member.username})</option>
                ))}
              </select>
            ) : newTargetType === 'role' ? (
              <select
                value={newTargetId}
                onChange={(e) => setNewTargetId(e.target.value)}
                className="flex-1 rounded-md border border-white/10 bg-black px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="">Rol Seçin</option>
                {data?.roles?.map(role => (
                  <option key={role.id} value={role.id}>{role.name}</option>
                ))}
              </select>
            ) : (
              <select
                value={newTargetId}
                onChange={(e) => setNewTargetId(e.target.value)}
                className="flex-1 rounded-md border border-white/10 bg-black px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="">Kanal Seçin</option>
                {data?.channels?.map(channel => (
                  <option key={channel.id} value={channel.id}>#{channel.name}</option>
                ))}
              </select>
            )}

            <Button onClick={handleAddWhitelist} disabled={!newTargetId}>
              <Plus className="mr-2 h-4 w-4" /> Ekle
            </Button>
          </div>

          <div className="space-y-2">
            {(!data?.whitelist || data.whitelist.length === 0) ? (
              <div className="text-center py-6 text-sm text-gray-500">Güvenilir listeye eklenmiş kimse yok.</div>
            ) : (
              data.whitelist.map((item, i) => {
                const isUser = item.target_type === 'user';
                const isRole = item.target_type === 'role';
                const isChannel = item.target_type === 'channel';
                let displayName = item.target_id;
                
                if (isRole) {
                  const r = data.roles?.find(role => role.id === item.target_id);
                  if (r) displayName = r.name;
                } else if (isUser) {
                  const u = data.members?.find(member => member.id === item.target_id);
                  if (u) displayName = `${u.global_name || u.username} (@${u.username})`;
                } else if (isChannel) {
                  const c = data.channels?.find(channel => channel.id === item.target_id);
                  if (c) displayName = `#${c.name}`;
                }
                
                return (
                  <div key={i} className="flex items-center justify-between rounded-md bg-black px-4 py-3 text-sm border border-white/5 hover:border-white/10 transition-colors">
                    <div className="flex items-center gap-3">
                      <span className="text-xl">{isUser ? '👤' : isRole ? '🛡️' : '💬'}</span>
                      <div>
                        <p className="text-white font-medium">{isUser ? 'Kullanıcı' : isRole ? 'Rol' : 'Muaf Kanal'}</p>
                        <p className="text-gray-400 text-xs">{displayName} {isUser ? '' : `(${item.target_id})`}</p>
                      </div>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => handleRemoveWhitelist(item.target_id)} className="text-red-400 hover:text-red-300 hover:bg-red-400/10">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                );
              })
            )}
          </div>
        </CardContent>
      </Card>

      {hasChanges && (
        <div className="fixed bottom-0 left-0 right-0 z-50 border-t border-white/10 bg-panel/95 backdrop-blur-xl px-6 py-4 lg:left-64">
          <div className="mx-auto flex max-w-6xl items-center justify-between">
            <p className="text-sm text-yellow-400">⚠️ Kaydedilmemiş değişiklikler var!</p>
            <div className="flex gap-3">
              <Button variant="outline" size="sm" onClick={() => setData(JSON.parse(JSON.stringify(original)))}>İptal</Button>
              <Button size="sm" onClick={handleSave} isLoading={saving} className="discord-gradient">Kaydet</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
