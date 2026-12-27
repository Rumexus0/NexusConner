'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/providers/ToastProvider';
import { Save, RotateCcw } from 'lucide-react';
import { secureFetch } from '@/lib/secureFetch';

export default function AutoSystemsPage() {
  const { guildId } = useParams();
  const { toast } = useToast();
  const [data, setData] = useState<any>(null);
  const [original, setOriginal] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const res = await secureFetch(`/api/guilds/${guildId}/auto-systems`);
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

  const hasChanges = JSON.stringify({
    suggestionChannel: data?.suggestionChannel
  }) !== JSON.stringify({
    suggestionChannel: original?.suggestionChannel
  });

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/auto-systems`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          suggestionChannel: data.suggestionChannel
        }),
      });
      if (!res.ok) throw new Error('Kayıt başarısız');
      setOriginal(JSON.parse(JSON.stringify(data)));
      toast({ title: 'Başarılı', description: 'Oto sistemler kaydedildi.', type: 'success' });
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const SelectChannel = ({ label, desc = '', value, onChange, channelType = 'text' }) => {
    const channelList = channelType === 'voice' ? data?.voiceChannels : channelType === 'category' ? data?.categories : data?.textChannels;
    const prefix = channelType === 'voice' ? '🔊' : channelType === 'category' ? '📁' : '#';
    return (
      <div className="space-y-2">
        <label className="text-sm font-medium text-white">{label}</label>
        {desc && <p className="text-xs text-gray-400">{desc}</p>}
        <select value={value || ''} onChange={(e) => onChange(e.target.value || null)}
          className="w-full rounded-md border border-white/10 bg-black px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary">
          <option value="" className="bg-gray-900 text-gray-400">Seçin (Kapalı)</option>
          {channelList?.map(ch => (
            <option key={ch.id} value={ch.id} className="bg-gray-900 text-white">{prefix} {ch.name}</option>
          ))}
        </select>
      </div>
    );
  };

  if (loading) return <div className="flex h-64 items-center justify-center"><Spinner size="lg" /></div>;

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Oto Sistemler</h1>
          <p className="text-gray-400">Otomatik bildirim ve öneri sistemi ayarları.</p>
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

      {/* Öneri Kanalı */}
      <Card>
        <CardHeader>
          <CardTitle>💡 Öneri Kanalı</CardTitle>
          <CardDescription>Üyelerin öneri göndereceği kanal. Mesajlara otomatik tepki eklenir.</CardDescription>
        </CardHeader>
        <CardContent>
          <SelectChannel label="Öneri Kanalı" value={data?.suggestionChannel}
            onChange={(v) => setData(prev => ({ ...prev, suggestionChannel: v }))} />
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
