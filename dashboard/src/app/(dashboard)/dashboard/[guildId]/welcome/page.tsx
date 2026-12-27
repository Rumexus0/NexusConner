'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Toggle } from '@/components/ui/Toggle';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/providers/ToastProvider';
import { Save, RotateCcw } from 'lucide-react';
import { secureFetch } from '@/lib/secureFetch';

export default function WelcomePage() {
  const { guildId } = useParams();
  const { toast } = useToast();
  const [data, setData] = useState<any>(null);
  const [original, setOriginal] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const res = await secureFetch(`/api/guilds/${guildId}/welcome`);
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

  const hasChanges = JSON.stringify(data) !== JSON.stringify(original);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/welcome`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error('Kayıt başarısız');
      setOriginal(JSON.parse(JSON.stringify(data)));
      toast({ title: 'Başarılı', description: 'Hoşgeldin ayarları kaydedildi.', type: 'success' });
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
          <h1 className="text-2xl font-bold text-white">Hoşgeldin Ayarları</h1>
          <p className="text-gray-400">Üye giriş mesajları ve otorol ayarları.</p>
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

      {/* Hoşgeldin Kanalı */}
      <Card>
        <CardHeader>
          <CardTitle>Hoşgeldin Kanalı</CardTitle>
          <CardDescription>Yeni üye geldiğinde hangi kanala mesaj gönderilsin?</CardDescription>
        </CardHeader>
        <CardContent>
          <select
            value={data?.welcomeChannel || ''}
            onChange={(e) => setData(prev => ({ ...prev, welcomeChannel: e.target.value || null }))}
            className="w-full rounded-md border border-white/10 bg-black px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="" className="bg-gray-900 text-gray-400">Kanal Seçin (Kapalı)</option>
            {data?.channels?.map(ch => (
              <option key={ch.id} value={ch.id} className="bg-gray-900 text-white">#{ch.name}</option>
            ))}
          </select>
        </CardContent>
      </Card>

      {/* Otorol */}
      <Card>
        <CardHeader>
          <CardTitle>Otorol (Otomatik Rol)</CardTitle>
          <CardDescription>Sunucuya katılan üyelere otomatik olarak verilecek rol.</CardDescription>
        </CardHeader>
        <CardContent>
          <select
            value={data?.autoRoleId || ''}
            onChange={(e) => setData(prev => ({ ...prev, autoRoleId: e.target.value || null }))}
            className="w-full rounded-md border border-white/10 bg-black px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="" className="bg-gray-900 text-gray-400">Rol Seçin (Kapalı)</option>
            {data?.roles?.filter(r => r.name !== '@everyone').map(r => (
              <option key={r.id} value={r.id} className="bg-gray-900 text-white">@{r.name}</option>
            ))}
          </select>
        </CardContent>
      </Card>

      {/* Hoşgeldin Mesajı */}
      <Card>
        <CardHeader>
          <CardTitle>Hoşgeldin Mesajı</CardTitle>
          <CardDescription>Değişkenler: {'{user}'}, {'{memberCount}'}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2 mb-3">
            <Button type="button" variant="secondary" size="sm" onClick={() => setData(prev => ({ ...prev, welcomeMessage: (prev.welcomeMessage ? prev.welcomeMessage + ' ' : '') + '{user}' }))}>
              {'{user}'}
            </Button>
            <Button type="button" variant="secondary" size="sm" onClick={() => setData(prev => ({ ...prev, welcomeMessage: (prev.welcomeMessage ? prev.welcomeMessage + ' ' : '') + '{memberCount}' }))}>
              {'{memberCount}'}
            </Button>
          </div>
          <textarea
            value={data?.welcomeMessage || ''}
            onChange={(e) => setData(prev => ({ ...prev, welcomeMessage: e.target.value }))}
            placeholder="Hoşgeldin {user} Seninle Birlikte {memberCount} Kişiyiz"
            className="flex min-h-[80px] w-full rounded-md border border-white/10 bg-black px-3 py-2 text-sm text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-colors resize-none"
            maxLength={1024}
          />
        </CardContent>
      </Card>



      {/* Unsaved bar */}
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
