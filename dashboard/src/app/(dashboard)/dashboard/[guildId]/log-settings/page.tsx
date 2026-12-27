'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/providers/ToastProvider';
import { Save, RotateCcw } from 'lucide-react';
import { secureFetch } from '@/lib/secureFetch';

const LOG_LABELS = {
  ban_log: { emoji: '🔨', label: 'Ban Log', desc: 'Yasaklama işlemlerinin loglanacağı kanal' },
  kick_log: { emoji: '👢', label: 'Kick Log', desc: 'Atma işlemlerinin loglanacağı kanal' },
  mute_log: { emoji: '🔇', label: 'Mute Log', desc: 'Susturma işlemlerinin loglanacağı kanal' },
  jail_log: { emoji: '⛓️', label: 'Jail Log', desc: 'Hapis işlemlerinin loglanacağı kanal' },
  rol_log: { emoji: '🏷️', label: 'Rol Değişim Log', desc: 'Rol ekleme/çıkarma logları' },
  ses_log: { emoji: '🔊', label: 'Ses Log', desc: 'Ses kanalı giriş/çıkış logları' },
  mesaj_log: { emoji: '💬', label: 'Mesaj Log', desc: 'Mesaj silme/düzenleme logları' },
  kanal_log: { emoji: '📁', label: 'Kanal Log', desc: 'Kanal oluşturma/silme logları' },
  profil_log: { emoji: '👤', label: 'Profil Log', desc: 'Profil güncelleme logları' },
  uye_log: { emoji: '📥', label: 'Üye Giriş/Çıkış Log', desc: 'Üye giriş ve çıkış logları' },
  tepki_log: { emoji: '😀', label: 'Tepki Log', desc: 'Tepki ekleme/çıkarma logları' },
  komut_log: { emoji: '⌨️', label: 'Komut Log', desc: 'Komut kullanım logları' },
  uyari_log: { emoji: '⚠️', label: 'Uyarı Log', desc: 'Uyarı sistemi logları' },
  durum_log: { emoji: '🟢', label: 'Durum Log', desc: 'Kullanıcı durum değişiklik logları' },
  ticket_log: { emoji: '🎫', label: 'Ticket Log', desc: 'Destek talebi logları' },
  mod_log: { emoji: '🛡️', label: 'Moderasyon Log', desc: 'Genel moderasyon logları' },
};

export default function LogSettingsPage() {
  const { guildId } = useParams();
  const { toast } = useToast();
  const [data, setData] = useState<any>(null);
  const [original, setOriginal] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const res = await secureFetch(`/api/guilds/${guildId}/log-settings`);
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

  const hasChanges = JSON.stringify(data?.logSettings) !== JSON.stringify(original?.logSettings);

  const updateLog = (key, field, value) => {
    setData(prev => ({
      ...prev,
      logSettings: {
        ...prev.logSettings,
        [key]: { ...prev.logSettings[key], [field]: value }
      }
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/log-settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data.logSettings),
      });
      if (!res.ok) throw new Error('Kayıt başarısız');
      setOriginal(JSON.parse(JSON.stringify(data)));
      toast({ title: 'Başarılı', description: 'Log ayarları kaydedildi.', type: 'success' });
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
          <h1 className="text-2xl font-bold text-white">Log Ayarları</h1>
          <p className="text-gray-400">Tüm log kanallarını tek panelden yönetin.</p>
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

      <div className="grid gap-4 md:grid-cols-2">
        {Object.entries(LOG_LABELS).map(([key, info]: [string, any]) => {
          const logSetting = data?.logSettings?.[key] || { channel_id: null, enabled: false };

          return (
            <Card key={key}>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <span>{info.emoji}</span> {info.label}
                </CardTitle>
                <CardDescription className="text-xs">{info.desc}</CardDescription>
              </CardHeader>
              <CardContent>
                <select
                  value={logSetting.channel_id || ''}
                  onChange={(e) => updateLog(key, 'channel_id', e.target.value || null)}
                  className="w-full rounded-md border border-white/10 bg-black px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="" className="bg-gray-900 text-gray-400">Kanal Seçin (Kapalı)</option>
                  {data?.channels?.map(ch => (
                    <option key={ch.id} value={ch.id} className="bg-gray-900 text-white">#{ch.name}</option>
                  ))}
                </select>
              </CardContent>
            </Card>
          );
        })}
      </div>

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
