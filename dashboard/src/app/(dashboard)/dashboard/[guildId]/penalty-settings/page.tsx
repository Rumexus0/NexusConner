'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Toggle } from '@/components/ui/Toggle';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/providers/ToastProvider';
import { Save, RotateCcw, X, Plus } from 'lucide-react';
import { secureFetch } from '@/lib/secureFetch';

export default function PenaltySettingsPage() {
  const { guildId } = useParams();
  const { toast } = useToast();
  const [data, setData] = useState<any>(null);
  const [original, setOriginal] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const res = await secureFetch(`/api/guilds/${guildId}/penalty-settings`);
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

  const hasChanges = JSON.stringify({ uyariLog: data?.uyariLog, exemptChannels: data?.exemptChannels }) !== JSON.stringify({ uyariLog: original?.uyariLog, exemptChannels: original?.exemptChannels });

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/penalty-settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uyariLog: data.uyariLog, exemptChannels: data.exemptChannels }),
      });
      if (!res.ok) throw new Error('Kayıt başarısız');
      setOriginal(JSON.parse(JSON.stringify(data)));
      toast({ title: 'Başarılı', description: 'Uyarı sistemi ayarları kaydedildi.', type: 'success' });
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="flex h-64 items-center justify-center"><Spinner size="lg" /></div>;

  const SelectChannel = ({ label, value, onChange }) => (
    <div className="space-y-2">
      <label className="text-sm font-medium text-gray-300">{label}</label>
      <select
        value={value || ''}
        onChange={(e) => onChange(e.target.value || null)}
        className="w-full rounded-md border border-white/10 bg-black px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary"
      >
        <option value="" className="bg-gray-900 text-gray-400">Kanal Seçin (Kapalı)</option>
        {data?.channels?.map(ch => (
          <option key={ch.id} value={ch.id} className="bg-gray-900 text-white">#{ch.name}</option>
        ))}
      </select>
    </div>
  );

  const addExemptChannel = (channelId) => {
    if (!channelId || data.exemptChannels?.includes(channelId)) return;
    setData(prev => ({
      ...prev,
      exemptChannels: [...(prev.exemptChannels || []), channelId]
    }));
  };

  const removeExemptChannel = (channelId) => {
    setData(prev => ({
      ...prev,
      exemptChannels: (prev.exemptChannels || []).filter(id => id !== channelId)
    }));
  };

  const getChannelName = (channelId) => {
    const ch = data?.channels?.find(c => c.id === channelId);
    return ch ? ch.name : channelId;
  };

  const availableChannels = data?.channels?.filter(ch => !(data.exemptChannels || []).includes(ch.id)) || [];

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Uyarı Sistemi</h1>
          <p className="text-gray-400">Sunucudaki uyarı log kanalı ve ayarlarını yönetin.</p>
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
          <CardTitle>⚠️ Uyarı Log Sistemi</CardTitle>
          <CardDescription>Uyarı verilen kullanıcıların loglarının gönderileceği kanal ve sistem durumu.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-white">Uyarı Log Aktif</p>
              <p className="text-sm text-gray-400">Uyarı işlemleri seçilen kanala loglanır.</p>
            </div>
            <Toggle
              checked={!!data?.uyariLog?.enabled}
              onChange={(val) => setData(prev => ({
                ...prev,
                uyariLog: { ...prev.uyariLog, enabled: val }
              }))}
            />
          </div>
          <SelectChannel
            label="Uyarı Log Kanalı"
            value={data?.uyariLog?.logChannelId}
            onChange={(val) => setData(prev => ({
              ...prev,
              uyariLog: { ...prev.uyariLog, logChannelId: val }
            }))}
          />
        </CardContent>
      </Card>

      {/* Exempt Channels */}
      <Card>
        <CardHeader>
          <CardTitle>🛡️ Muaf Kanallar</CardTitle>
          <CardDescription>Bu kanallarda uyarı sistemi devre dışı kalır. Uygunsuz mesajlar bu kanallarda cezalandırılmaz.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Add channel selector */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-300">Muaf Kanal Ekle</label>
            <div className="flex gap-2">
              <select
                id="exempt-channel-select"
                className="flex-1 rounded-md border border-white/10 bg-black px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary"
                defaultValue=""
              >
                <option value="" className="bg-gray-900 text-gray-400">Kanal seçin...</option>
                {availableChannels.map(ch => (
                  <option key={ch.id} value={ch.id} className="bg-gray-900 text-white">#{ch.name}</option>
                ))}
              </select>
              <Button
                variant="outline"
                onClick={() => {
                  const select = document.getElementById('exempt-channel-select') as HTMLSelectElement | null;
                  if (select?.value) {
                    addExemptChannel(select.value);
                    select.value = '';
                  }
                }}
                className="shrink-0"
              >
                <Plus className="h-4 w-4 mr-1" /> Ekle
              </Button>
            </div>
          </div>

          {/* Listed exempt channels */}
          {(data?.exemptChannels || []).length > 0 ? (
            <div className="space-y-2">
              {data.exemptChannels.map(channelId => (
                <div key={channelId} className="flex items-center justify-between p-3 rounded-lg bg-black border border-white/5">
                  <span className="text-sm text-white">
                    <span className="text-gray-400 mr-1">#</span>
                    {getChannelName(channelId)}
                  </span>
                  <button
                    onClick={() => removeExemptChannel(channelId)}
                    className="text-gray-500 hover:text-red-400 transition-colors p-1"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-500 italic">Henüz muaf kanal eklenmemiş.</p>
          )}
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
