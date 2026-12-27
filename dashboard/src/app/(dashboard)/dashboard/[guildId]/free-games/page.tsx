'use client';

import { useState, useEffect, use } from 'react';
import { Gamepad2, Gift, BellRing, Clock, Save } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { LoadingScreen } from '@/components/ui/Spinner';
import { useToast } from '@/components/providers/ToastProvider';
import { secureFetch } from '@/lib/secureFetch';
import { ChannelSelect } from '@/components/ui/ChannelSelect';

export default function FreeGamesSystemPage({ params }) {
  const { guildId } = (use(params) as any);
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  const [channelId, setChannelId] = useState('');
  const [channels, setChannels] = useState<any[]>([]);

  useEffect(() => {
    async function fetchData() {
      try {
        const [settingsRes, channelsRes] = await Promise.all([
          fetch(`/api/guilds/${guildId}/free-games`),
          fetch(`/api/guilds/${guildId}/channels`)
        ]);

        const settingsData = await settingsRes.json();
        const channelsData = await channelsRes.json();
        
        if (settingsData.settings) {
          setChannelId(settingsData.settings.channelId || '');
        }

        if (channelsData.channels) {
          setChannels(channelsData.channels.filter(c => c.type === 0 || c.type === 5));
        }
      } catch (error) {
        console.error('Failed to fetch free games settings:', error);
        toast({ title: 'Hata', description: 'Veriler yüklenirken bir hata oluştu', type: 'error' });
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [guildId]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/free-games`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channelId }),
      });

      if (!res.ok) throw new Error('Failed to save');
      
      toast({ title: 'Başarılı', description: 'Bedava oyun ayarları başarıyla kaydedildi', type: 'success' });
    } catch (error) {
      console.error('Failed to save settings:', error);
      toast({ title: 'Hata', description: 'Ayarlar kaydedilirken bir hata oluştu', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setSaving(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/free-games`, {
        method: 'DELETE',
      });

      if (!res.ok) throw new Error('Failed to delete');
      
      setChannelId('');
      toast({ title: 'Başarılı', description: 'Bedava oyun bildirimleri kapatıldı', type: 'success' });
    } catch (error) {
      console.error('Failed to delete settings:', error);
      toast({ title: 'Hata', description: 'Ayarlar sıfırlanırken bir hata oluştu', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <LoadingScreen text="Ayarlar yükleniyor..." />;
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-fadeIn">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-white flex items-center gap-3">
          <Gamepad2 className="h-8 w-8 text-primary" />
          Bedava Oyunlar (Free Games)
        </h1>
        <p className="mt-2 text-gray-400">
          NexusConner, Epic Games ve Steam gibi platformlardaki ücretsiz oyun fırsatlarını otomatik olarak takip eder ve sunucunuza bildirir.
        </p>
      </div>

      {/* Settings Panel */}
      <div className="rounded-xl border border-white/10 bg-panel p-6 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 p-32 bg-primary/5 blur-[100px] rounded-full pointer-events-none" />
        <h2 className="text-xl font-semibold text-white mb-6 relative z-10">Bildirim Kanalı</h2>
        
        <div className="space-y-6 relative z-10">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Bildirimlerin Gönderileceği Kanal
            </label>
            <ChannelSelect
              channels={channels}
              value={channelId}
              onChange={setChannelId}
              placeholder="Seçiniz (Sistemi Kapat)"
            />
            <p className="mt-2 text-xs text-gray-500">Ücretsiz oyun fırsatları bulunduğunda bu kanala mesaj olarak gönderilir.</p>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-white/10 flex justify-between items-center relative z-10">
          <Button
            variant="danger"
            onClick={handleDelete}
            disabled={saving || !channelId}
          >
            Sistemi Kapat
          </Button>
          
          <Button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
          </Button>
        </div>
      </div>

      {/* Features Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-white/10 bg-panel p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-blue-500/20 rounded-lg">
              <Gift className="h-5 w-5 text-blue-400" />
            </div>
            <h3 className="text-lg font-semibold text-white">Epic Games</h3>
          </div>
          <p className="text-sm text-gray-400">
            Epic Games Store'un her hafta verdiği ücretsiz oyunları anında yakalar.
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-panel p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-gray-500/20 rounded-lg">
              <Gamepad2 className="h-5 w-5 text-gray-400" />
            </div>
            <h3 className="text-lg font-semibold text-white">Steam & Diğer</h3>
          </div>
          <p className="text-sm text-gray-400">
            Steam, GOG ve benzeri platformlardaki 100% indirimli oyunları tespit eder.
          </p>
        </div>
        
        <div className="rounded-xl border border-white/10 bg-panel p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-green-500/20 rounded-lg">
              <Clock className="h-5 w-5 text-green-400" />
            </div>
            <h3 className="text-lg font-semibold text-white">Otomatik Bildirim</h3>
          </div>
          <p className="text-sm text-gray-400">
            Sistem arka planda periyodik olarak çalışır. Manuel bir kontrol yapmanıza gerek yoktur.
          </p>
        </div>
      </div>
      
    </div>
  );
}
