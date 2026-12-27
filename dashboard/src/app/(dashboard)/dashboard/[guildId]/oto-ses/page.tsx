'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/providers/ToastProvider';
import { secureFetch } from '@/lib/secureFetch';
import { Volume2, Save, X, Hash } from 'lucide-react';

export default function OtoSesPage() {
  const { guildId } = useParams();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [voiceChannels, setVoiceChannels] = useState<any[]>([]);
  const [selectedChannel, setSelectedChannel] = useState('');

  const fetchData = async () => {
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/oto-ses`);
      if (!res.ok) throw new Error('Veriler alınamadı');
      
      const json = await res.json();
      setVoiceChannels(json.voiceChannels || []);
      setSelectedChannel(json.currentChannelId || '');
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [guildId]);

  const handleSave = async (channelIdToSave) => {
    setSaving(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/oto-ses`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channel_id: channelIdToSave })
      });
      
      if (!res.ok) throw new Error('Ayarlar kaydedilemedi');
      
      toast({ title: 'Başarılı', description: channelIdToSave ? 'Botun ses kanalı ayarlandı' : 'Oto ses sistemi kapatıldı', type: 'success' });
      setSelectedChannel(channelIdToSave);
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center min-h-[60vh]"><Spinner size="lg" /></div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/[0.04] pb-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-semibold uppercase tracking-wider mb-3">
            <Volume2 className="h-3.5 w-3.5" />
            Sistemler
          </div>
          <h1 className="text-3xl font-bold text-white tracking-tight">Oto Ses Sistemi</h1>
          <p className="text-sm text-gray-500 mt-2">Botun her yeniden başlatıldığında otomatik olarak katılacağı ses kanalını belirleyin.</p>
        </div>
      </div>

      <Card className="border-white/5 bg-white/[0.02]">
        <CardHeader>
          <CardTitle>Ses Kanalı Seçimi</CardTitle>
          <CardDescription>
            Aşağıdan botun giriş yapacağı ses kanalını seçin. Sistemi kapatmak isterseniz "Sistemi Kapat" butonunu kullanabilirsiniz.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="relative">
            <Hash className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-500 pointer-events-none" />
            <select
              value={selectedChannel}
              onChange={(e) => setSelectedChannel(e.target.value)}
              className="w-full appearance-none rounded-lg border border-white/10 bg-black py-3 pl-10 pr-10 text-sm text-white outline-none transition-colors focus:border-primary/50 focus:ring-1 focus:ring-primary/30 hover:border-white/20"
              style={{
                backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%236b7280' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`,
                backgroundRepeat: 'no-repeat',
                backgroundPosition: 'right 16px center',
              }}
            >
              <option value="" className="bg-gray-900 text-gray-400">Kanal seçilmedi (Sistem kapalı)</option>
              {voiceChannels.map(ch => (
                <option key={ch.id} value={ch.id} className="bg-gray-900 text-white">
                  {ch.name}
                </option>
              ))}
            </select>
          </div>
          
          <div className="flex gap-3 pt-4 border-t border-white/10">
            <Button 
              onClick={() => handleSave(selectedChannel)} 
              disabled={saving || !selectedChannel}
              className="bg-primary hover:bg-primary/90"
            >
              {saving ? <Spinner size="sm" className="mr-2" /> : <Save className="h-4 w-4 mr-2" />}
              Ayarları Kaydet
            </Button>
            
            <Button 
              onClick={() => handleSave('')} 
              disabled={saving || !selectedChannel}
              variant="destructive"
              className="bg-red-500/10 text-red-500 hover:bg-red-500/20 border border-red-500/20"
            >
              <X className="h-4 w-4 mr-2" />
              Sistemi Kapat
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
