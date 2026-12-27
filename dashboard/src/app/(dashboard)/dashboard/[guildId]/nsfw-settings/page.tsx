'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Toggle } from '@/components/ui/Toggle';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/providers/ToastProvider';
import { secureFetch } from '@/lib/secureFetch';
import { EyeOff, Save, ShieldAlert, Hash } from 'lucide-react';

export default function NsfwSettingsPage() {
  const { guildId } = useParams();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<any[]>([]);
  const [channels, setChannels] = useState<any[]>([]);
  const [prefix, setPrefix] = useState('.');

  const fetchData = async () => {
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/nsfw-settings`);
      if (!res.ok) throw new Error('Ayarlar yüklenemedi');
      const json = await res.json();
      setSettings(json.settings || []);
      setChannels(json.channels || []);
      setPrefix(json.prefix || '.');
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, [guildId]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/nsfw-settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings })
      });
      if (!res.ok) throw new Error('Kaydedilemedi');
      toast({ title: 'Başarılı', description: 'NSFW ayarları kaydedildi', type: 'success' });
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const updateCommand = (cmdName, field, value) => {
    setSettings(prev => prev.map(s => s.command_name === cmdName ? { ...s, [field]: value } : s));
  };

  const toggleChannel = (cmdName, field, channelId) => {
    setSettings(prev => prev.map(s => {
      if (s.command_name !== cmdName) return s;
      const currentList = s[field] || [];
      const newList = currentList.includes(channelId) 
        ? currentList.filter(id => id !== channelId) 
        : [...currentList, channelId];
      return { ...s, [field]: newList };
    }));
  };

  if (loading) return <div className="flex items-center justify-center min-h-[60vh]"><Spinner size="lg" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2"><EyeOff className="h-6 w-6 text-pink-500" /> NSFW Ayarları</h1>
          <p className="text-gray-400 mt-1">Yetişkinlere yönelik komutları yönetin ve kısıtlayın</p>
        </div>
        <Button onClick={handleSave} disabled={saving} className="bg-violet-600 hover:bg-violet-700">
          {saving ? <Spinner size="sm" className="mr-2" /> : <Save className="w-4 h-4 mr-2" />}
          Kaydet
        </Button>
      </div>

      <Card className="border-pink-500/20 bg-pink-500/[0.02]">
        <CardContent className="p-4 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-pink-400 shrink-0 mt-0.5" />
          <div className="text-sm text-gray-400">
            <strong className="text-pink-400 block mb-1">Önemli Bilgi</strong>
            İzinli kanallar seçilirse, komut <strong>sadece</strong> o kanallarda çalışır. Muaf kanallar seçilirse, komut o kanallarda <strong>çalışmaz</strong>. İzinli kanal listesi her zaman muaf listesini ezer. Discord kuralları gereği bu komutlar NSFW işaretli kanallarda kullanılmalıdır.
          </div>
        </CardContent>
      </Card>

      {/* Prefix & Komut Örnekleri */}
      <Card className="border-violet-500/20 bg-violet-500/[0.02]">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-400">Sunucu Prefixi:</span>
              <code className="bg-black px-3 py-1 rounded-lg border border-violet-500/30 text-violet-400 font-bold text-lg">{prefix}</code>
            </div>
            <div className="hidden sm:block w-px h-6 bg-white/10" />
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm text-gray-400">Örnek Kullanım:</span>
              {settings.map(cmd => (
                <code key={cmd.command_name} className="bg-black px-2.5 py-1 rounded-md border border-white/10 text-pink-400 font-mono text-sm">
                  {prefix}{cmd.command_name}
                </code>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-6">
        {settings.map(cmd => (
          <Card key={cmd.command_name} className="border-white/5 bg-white/[0.02]">
            <CardHeader className="pb-3 border-b border-white/5">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-lg flex items-center gap-2 capitalize">
                    {prefix}{cmd.command_name}
                  </CardTitle>
                </div>
                <Toggle
                  checked={cmd.enabled === 1}
                  onCheckedChange={(c) => updateCommand(cmd.command_name, 'enabled', c ? 1 : 0)}
                  label={cmd.enabled ? 'Açık' : 'Kapalı'}
                />
              </div>
            </CardHeader>
            <CardContent className="pt-4 grid grid-cols-1 md:grid-cols-2 gap-6">
              
              {/* İzinli Kanallar */}
              <div className="space-y-3">
                <div className="text-sm font-medium text-emerald-400">✅ İzinli Kanallar (Sadece Buralarda Çalışır)</div>
                <div className="max-h-48 overflow-y-auto space-y-1 pr-2 custom-scrollbar">
                  {channels.map(ch => (
                    <label key={ch.id} className="flex items-center gap-2 p-2 rounded hover:bg-white/[0.03] cursor-pointer">
                      <input 
                        type="checkbox" 
                        className="rounded border-white/10 bg-black text-emerald-500 focus:ring-emerald-500"
                        checked={(cmd.allowed_channels || []).includes(ch.id)}
                        onChange={() => toggleChannel(cmd.command_name, 'allowed_channels', ch.id)}
                      />
                      <Hash className="w-4 h-4 text-gray-500" />
                      <span className="text-sm text-gray-300">{ch.name}</span>
                    </label>
                  ))}
                  {channels.length === 0 && <div className="text-xs text-gray-500 p-2">Kanal bulunamadı.</div>}
                </div>
              </div>

              {/* Muaf Kanallar */}
              <div className="space-y-3">
                <div className="text-sm font-medium text-red-400">❌ Muaf Kanallar (Buralarda Çalışmaz)</div>
                <div className="max-h-48 overflow-y-auto space-y-1 pr-2 custom-scrollbar">
                  {channels.map(ch => (
                    <label key={ch.id} className="flex items-center gap-2 p-2 rounded hover:bg-white/[0.03] cursor-pointer">
                      <input 
                        type="checkbox" 
                        className="rounded border-white/10 bg-black text-red-500 focus:ring-red-500"
                        checked={(cmd.exempt_channels || []).includes(ch.id)}
                        onChange={() => toggleChannel(cmd.command_name, 'exempt_channels', ch.id)}
                      />
                      <Hash className="w-4 h-4 text-gray-500" />
                      <span className="text-sm text-gray-300">{ch.name}</span>
                    </label>
                  ))}
                  {channels.length === 0 && <div className="text-xs text-gray-500 p-2">Kanal bulunamadı.</div>}
                </div>
              </div>

            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
