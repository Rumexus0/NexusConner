'use client';

import { useState, useEffect, use } from 'react';
import { ShieldAlert, Save, Type } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { LoadingScreen } from '@/components/ui/Spinner';
import { useToast } from '@/components/providers/ToastProvider';
import { secureFetch } from '@/lib/secureFetch';

export default function WordGamesPage({ params }) {
  const { guildId } = (use(params) as any);
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  const [trChannelId, setTrChannelId] = useState('');
  const [enChannelId, setEnChannelId] = useState('');
  const [channels, setChannels] = useState<any[]>([]);

  useEffect(() => {
    async function fetchData() {
      try {
        const [settingsRes, channelsRes] = await Promise.all([
          fetch(`/api/guilds/${guildId}/word-games`),
          fetch(`/api/guilds/${guildId}/channels`)
        ]);

        const settingsData = await settingsRes.json();
        const channelsData = await channelsRes.json();
        
        if (settingsData.settings) {
          setTrChannelId(settingsData.settings.trChannelId || '');
          setEnChannelId(settingsData.settings.enChannelId || '');
        }

        if (channelsData.channels) {
          // Filter to show only text channels (type 0) and news channels (type 5)
          setChannels(channelsData.channels.filter(c => c.type === 0 || c.type === 5));
        }
      } catch (error) {
        console.error('Failed to fetch word games settings:', error);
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
      const res = await secureFetch(`/api/guilds/${guildId}/word-games`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trChannelId, enChannelId }),
      });

      if (!res.ok) throw new Error('Failed to save');
      
      toast({ title: 'Başarılı', description: 'Kelime oyunu ayarları başarıyla kaydedildi', type: 'success' });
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
      const res = await secureFetch(`/api/guilds/${guildId}/word-games`, {
        method: 'DELETE',
      });

      if (!res.ok) throw new Error('Failed to delete');
      
      setTrChannelId('');
      setEnChannelId('');
      toast({ title: 'Başarılı', description: 'Kelime oyunu ayarları sıfırlandı', type: 'success' });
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
          <Type className="h-8 w-8 text-primary" />
          Kelime Oyunları Sistemi
        </h1>
        <p className="mt-2 text-gray-400">
          Kullanıcıların harflerle kelimeler üreterek rekabet ettiği Türkçe ve İngilizce kelime oyunlarını yapılandırın.
        </p>
      </div>

      {/* Settings Panel */}
      <div className="rounded-xl border border-white/10 bg-panel p-6 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 p-32 bg-primary/5 blur-[100px] rounded-full pointer-events-none" />
        <h2 className="text-xl font-semibold text-white mb-6 relative z-10">Oyun Kanalları</h2>
        
        <div className="space-y-6 relative z-10">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Türkçe Kelime Türetmece Kanalı
            </label>
            <select
              value={trChannelId}
              onChange={(e) => setTrChannelId(e.target.value)}
              className="w-full rounded-lg bg-black border border-white/10 px-4 py-2.5 text-white focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 transition-all appearance-none"
              style={{ backgroundImage: 'url("data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22292.4%22%20height%3D%22292.4%22%3E%3Cpath%20fill%3D%22%239CA3AF%22%20d%3D%22M287%2069.4a17.6%2017.6%200%200%200-13-5.4H18.4c-5%200-9.3%201.8-12.9%205.4A17.6%2017.6%200%200%200%200%2082.2c0%205%201.8%209.3%205.4%2012.9l128%20127.9c3.6%203.6%207.8%205.4%2012.8%205.4s9.2-1.8%2012.8-5.4L287%2095c3.5-3.5%205.4-7.8%205.4-12.8%200-5-1.9-9.2-5.5-12.8z%22%2F%3E%3C%2Fsvg%3E")', backgroundRepeat: 'no-repeat', backgroundPosition: 'right 1rem top 50%', backgroundSize: '0.65rem auto' }}
            >
              <option value="">Seçiniz (Devre Dışı)</option>
              {channels.map(channel => (
                <option key={channel.id} value={channel.id}>
                  #{channel.name}
                </option>
              ))}
            </select>
            <p className="mt-2 text-xs text-gray-500">Bu kanalda Türkçe kelime türetme oyunu oynanabilir. Devre dışı bırakmak için "Seçiniz" konumunda bırakın.</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              İngilizce Kelime Türetmece (English Word Game) Kanalı
            </label>
            <select
              value={enChannelId}
              onChange={(e) => setEnChannelId(e.target.value)}
              className="w-full rounded-lg bg-black border border-white/10 px-4 py-2.5 text-white focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 transition-all appearance-none"
              style={{ backgroundImage: 'url("data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22292.4%22%20height%3D%22292.4%22%3E%3Cpath%20fill%3D%22%239CA3AF%22%20d%3D%22M287%2069.4a17.6%2017.6%200%200%200-13-5.4H18.4c-5%200-9.3%201.8-12.9%205.4A17.6%2017.6%200%200%200%200%2082.2c0%205%201.8%209.3%205.4%2012.9l128%20127.9c3.6%203.6%207.8%205.4%2012.8%205.4s9.2-1.8%2012.8-5.4L287%2095c3.5-3.5%205.4-7.8%205.4-12.8%200-5-1.9-9.2-5.5-12.8z%22%2F%3E%3C%2Fsvg%3E")', backgroundRepeat: 'no-repeat', backgroundPosition: 'right 1rem top 50%', backgroundSize: '0.65rem auto' }}
            >
              <option value="">Seçiniz (Devre Dışı)</option>
              {channels.map(channel => (
                <option key={channel.id} value={channel.id}>
                  #{channel.name}
                </option>
              ))}
            </select>
            <p className="mt-2 text-xs text-gray-500">Bu kanalda İngilizce kelime türetme oyunu oynanabilir. Devre dışı bırakmak için "Seçiniz" konumunda bırakın.</p>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-white/10 flex justify-between items-center relative z-10">
          <Button
            variant="danger"
            onClick={handleDelete}
            disabled={saving || (!trChannelId && !enChannelId)}
          >
            Sıfırla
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
      
      {/* Info Panel */}
      <div className="rounded-xl border border-primary/20 bg-primary/5 p-6 flex gap-4">
        <ShieldAlert className="h-6 w-6 text-primary shrink-0" />
        <div>
          <h3 className="text-primary font-medium">Oyun Kuralları</h3>
          <p className="mt-2 text-sm text-gray-400">
            Kelime oyunlarında kurallar basittir: Her kelime, bir önceki kelimenin son harfi ile başlamalıdır. Aynı kişi üst üste kelime yazamaz ve aynı kelime ikinci kez kullanılamaz. Hata yapan kişilerin oyunu baştan başlar veya kelime kabul edilmez.
          </p>
        </div>
      </div>
    </div>
  );
}
