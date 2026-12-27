'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/providers/ToastProvider';
import { Save, RotateCcw } from 'lucide-react';
import { secureFetch } from '@/lib/secureFetch';

export default function RegistrationPage() {
  const { guildId } = useParams();
  const { toast } = useToast();
  const [data, setData] = useState<any>(null);
  const [original, setOriginal] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const res = await secureFetch(`/api/guilds/${guildId}/registration`);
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

  const hasChanges = JSON.stringify(data?.settings) !== JSON.stringify(original?.settings);

  const updateField = (field, value) => {
    setData(prev => ({ ...prev, settings: { ...prev.settings, [field]: value } }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/registration`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data.settings),
      });
      if (!res.ok) throw new Error('Kayıt başarısız');
      setOriginal(JSON.parse(JSON.stringify(data)));
      toast({ title: 'Başarılı', description: 'Kayıt sistemi ayarları kaydedildi.', type: 'success' });
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="flex h-64 items-center justify-center"><Spinner size="lg" /></div>;

  const s = data?.settings || {};

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Kayıt Sistemi</h1>
          <p className="text-gray-400">Üye kayıt sistemi rollerini ve kanallarını ayarlayın.</p>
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

      {/* Roller */}
      <Card>
        <CardHeader>
          <CardTitle>Kayıt Rolleri</CardTitle>
          <CardDescription>Kayıtsız ve kayıtlı üyelere verilecek roller ile kayıt yetkili rolü.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium text-white">Kayıtsız Rolü</label>
            <select value={s.kayitsiz_rol || ''} onChange={(e) => updateField('kayitsiz_rol', e.target.value)}
              className="w-full rounded-md border border-white/10 bg-black px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary">
              <option value="" className="bg-gray-900 text-gray-400">Rol Seçin</option>
              {data?.roles?.filter(r => r.name !== '@everyone').map(r => (
                <option key={r.id} value={r.id} className="bg-gray-900 text-white">@{r.name}</option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-white">Kayıtlı Rolü</label>
            <select value={s.kayitli_rol || ''} onChange={(e) => updateField('kayitli_rol', e.target.value)}
              className="w-full rounded-md border border-white/10 bg-black px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary">
              <option value="" className="bg-gray-900 text-gray-400">Rol Seçin</option>
              {data?.roles?.filter(r => r.name !== '@everyone').map(r => (
                <option key={r.id} value={r.id} className="bg-gray-900 text-white">@{r.name}</option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-white">Kayıt Yetkili Rolü</label>
            <select value={s.kayit_yetkili_rol || ''} onChange={(e) => updateField('kayit_yetkili_rol', e.target.value)}
              className="w-full rounded-md border border-white/10 bg-black px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary">
              <option value="" className="bg-gray-900 text-gray-400">Rol Seçin</option>
              {data?.roles?.filter(r => r.name !== '@everyone').map(r => (
                <option key={r.id} value={r.id} className="bg-gray-900 text-white">@{r.name}</option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Kanallar */}
      <Card>
        <CardHeader>
          <CardTitle>Kayıt Kanalları</CardTitle>
          <CardDescription>Kayıt işlemlerinin yapılacağı ve loglanacağı kanallar.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium text-white">Kayıt Kanalı</label>
            <select value={s.kayit_kanal || ''} onChange={(e) => updateField('kayit_kanal', e.target.value)}
              className="w-full rounded-md border border-white/10 bg-black px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary">
              <option value="" className="bg-gray-900 text-gray-400">Kanal Seçin</option>
              {data?.channels?.map(ch => (
                <option key={ch.id} value={ch.id} className="bg-gray-900 text-white">#{ch.name}</option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-white">Log Kanalı</label>
            <select value={s.log_kanal || ''} onChange={(e) => updateField('log_kanal', e.target.value)}
              className="w-full rounded-md border border-white/10 bg-black px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary">
              <option value="" className="bg-gray-900 text-gray-400">Kanal Seçin</option>
              {data?.channels?.map(ch => (
                <option key={ch.id} value={ch.id} className="bg-gray-900 text-white">#{ch.name}</option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      {/* İsim Tagı */}
      <Card>
        <CardHeader>
          <CardTitle>İsim Tagı</CardTitle>
          <CardDescription>Kayıt edilen üyelerin adının önüne eklenecek tag. Boş bırakılırsa tag kullanılmaz.</CardDescription>
        </CardHeader>
        <CardContent>
          <Input
            value={s.isim_tagi || ''}
            onChange={(e) => updateField('isim_tagi', e.target.value)}
            placeholder="Örn: NX |"
            maxLength={20}
            className="max-w-xs"
          />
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
