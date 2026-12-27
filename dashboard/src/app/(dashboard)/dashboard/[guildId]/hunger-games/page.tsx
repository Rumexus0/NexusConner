'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Swords, Skull, Trophy, ShieldAlert, Play } from 'lucide-react';
import { Spinner } from '@/components/ui/Spinner';
import { Button } from '@/components/ui/Button';
import { secureFetch } from '@/lib/secureFetch';
import { useToast } from '@/components/providers/ToastProvider';

export default function HungerGamesSystemPage() {
  const { guildId } = useParams();
  const { toast } = useToast();
  const [prefix, setPrefix] = useState('.');
  const [loading, setLoading] = useState(true);
  const [channels, setChannels] = useState<any[]>([]);
  const [selectedChannel, setSelectedChannel] = useState('');
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    async function fetchData() {
      try {
        const [settingsRes, channelsRes] = await Promise.all([
          secureFetch(`/api/guilds/${guildId}/settings`),
          fetch(`/api/guilds/${guildId}/channels`)
        ]);
        
        if (settingsRes.ok) {
          const data = await settingsRes.json();
          if (data.settings?.prefix_value) setPrefix(data.settings.prefix_value);
        }

        if (channelsRes.ok) {
          const channelsData = await channelsRes.json();
          if (channelsData.channels) {
            setChannels(channelsData.channels.filter(c => c.type === 0 || c.type === 5 || c.type === 2)); // text, announcement, voice
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [guildId]);

  const handleStartGame = async () => {
    if (!selectedChannel) {
      toast({ title: 'Uyarı', description: 'Lütfen bir kanal seçin', type: 'error' });
      return;
    }
    setStarting(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/hunger-games/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channelId: selectedChannel })
      });
      
      if (res.ok) {
        toast({ title: 'Başarılı', description: 'Açlık oyunları başlatma isteği gönderildi! Bot kanalda oyunu kuracak.', type: 'success' });
      } else {
        throw new Error('İstek başarısız');
      }
    } catch (err) {
      toast({ title: 'Hata', description: 'Oyun başlatılırken bir hata oluştu', type: 'error' });
    } finally {
      setStarting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-white flex items-center gap-3">
          <Swords className="h-8 w-8 text-primary" />
          Açlık Oyunları (Hunger Games)
        </h1>
        <p className="mt-2 text-gray-400">
          Sunucunuzdaki üyelerle etkileşimi artırmak için efsanevi Açlık Oyunları (Hunger Games) modunu başlatın. Bot tüm simülasyonu otomatik olarak yönetir!
        </p>
      </div>

      {/* Features Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-white/10 bg-panel p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-red-500/20 rounded-lg">
              <Swords className="h-5 w-5 text-red-400" />
            </div>
            <h3 className="text-lg font-semibold text-white">Etkileşimli Olaylar</h3>
          </div>
          <p className="text-sm text-gray-400">
            Kan banyosu, gündüz, gece ve ziyafet aşamalarında yüzlerce farklı ve eğlenceli olay gerçekleşir.
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-panel p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-gray-500/20 rounded-lg">
              <Skull className="h-5 w-5 text-gray-400" />
            </div>
            <h3 className="text-lg font-semibold text-white">Ölümler ve İttifaklar</h3>
          </div>
          <p className="text-sm text-gray-400">
            Oyuncular birbirleriyle savaşabilir, ittifak kurabilir veya çevresel faktörlerden ölebilir.
          </p>
        </div>
        
        <div className="rounded-xl border border-white/10 bg-panel p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-yellow-500/20 rounded-lg">
              <Trophy className="h-5 w-5 text-yellow-400" />
            </div>
            <h3 className="text-lg font-semibold text-white">Tek Kazanan</h3>
          </div>
          <p className="text-sm text-gray-400">
            Sadece bir kişi hayatta kalana kadar oyun devam eder. Kazanan destansı bir mesajla duyurulur.
          </p>
        </div>
      </div>

      {/* Commands List */}
      <div className="rounded-xl border border-white/10 bg-panel p-6">
        <h2 className="text-xl font-semibold text-white mb-6">Nasıl Oynanır?</h2>
        
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-lg bg-background border border-white/5">
            <div className="flex items-center gap-3 mb-2 sm:mb-0">
              <Swords className="h-5 w-5 text-primary" />
              <div>
                <code className="text-primary font-mono bg-primary/10 px-2 py-1 rounded text-sm">{prefix}hg</code>
              </div>
            </div>
            <span className="text-sm text-gray-400 text-left sm:text-right">Bulunduğunuz ses veya yazı kanalındaki üyelerle Açlık Oyunları başlatır.</span>
          </div>
        </div>

        <div className="mt-8">
          <h3 className="text-lg font-medium text-white mb-4">Websiteden Başlat</h3>
          <div className="flex flex-col sm:flex-row gap-4 p-4 rounded-lg bg-background border border-white/5 items-start sm:items-end">
            <div className="flex-1 w-full space-y-2">
              <label className="text-sm font-medium text-gray-300">Oyun Kanalı</label>
              <select
                value={selectedChannel}
                onChange={(e) => setSelectedChannel(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-panel px-4 py-2.5 text-sm text-white focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              >
                <option value="">Kanal Seçin...</option>
                {channels.map((channel) => (
                  <option key={channel.id} value={channel.id}>
                    # {channel.name}
                  </option>
                ))}
              </select>
            </div>
            <Button
              onClick={handleStartGame}
              disabled={starting || !selectedChannel}
              className="w-full sm:w-auto px-6"
            >
              {starting ? <Spinner size="sm" className="mr-2" /> : <Play className="w-4 h-4 mr-2" />}
              {starting ? 'Başlatılıyor...' : 'Oyunu Başlat'}
            </Button>
          </div>
        </div>

        <div className="mt-6 p-4 rounded-lg bg-blue-500/5 border border-blue-500/10">
          <p className="text-sm text-blue-400">
            💡 Oyun başladıktan sonra iptal etmek isterseniz, mesajın altındaki <strong>Lobiyi Sıfırla</strong> butonuna tıklamanız yeterlidir.
          </p>
        </div>
      </div>

      {/* Info Panel */}
      <div className="rounded-xl border border-yellow-500/20 bg-yellow-500/5 p-6 flex gap-4">
        <ShieldAlert className="h-6 w-6 text-yellow-500 shrink-0" />
        <div>
          <h3 className="text-yellow-500 font-medium">Önemli Bilgi</h3>
          <p className="mt-2 text-sm text-gray-400">
            Açlık Oyunları başlatıldığında, bot otomatik olarak bir sonraki aşamaya geçmek için tepki (reaction) tabanlı bir sistem sunar. Mesajların altındaki ⏭️ emojisine tıklayarak simülasyonu ilerletebilirsiniz.
          </p>
        </div>
      </div>
      
    </div>
  );
}
