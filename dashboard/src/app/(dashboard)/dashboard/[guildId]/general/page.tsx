'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Toggle } from '@/components/ui/Toggle';
import { ColorPicker } from '@/components/ui/ColorPicker';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/providers/ToastProvider';
import { Save, RotateCcw, Settings, Terminal, Palette, AlertCircle } from 'lucide-react';
import { secureFetch } from '@/lib/secureFetch';

export default function GeneralSettingsPage() {
  const params = useParams();
  const guildId = params.guildId;
  const { toast } = useToast();
  const [settings, setSettings] = useState<any>(null);
  const [original, setOriginal] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function fetchSettings() {
      try {
        const res = await secureFetch(`/api/guilds/${guildId}/settings`);
        if (!res.ok) throw new Error('Failed to fetch settings');
        const data = await res.json();
        setSettings(data.settings);
        setOriginal(data.settings);
      } catch (err) {
        toast({ title: 'Hata', description: err.message, type: 'error' });
      } finally {
        setLoading(false);
      }
    }
    fetchSettings();
  }, [guildId]);

  const hasChanges = JSON.stringify(settings) !== JSON.stringify(original);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      
      if (!res.ok) throw new Error('Failed to save settings');
      
      const data = await res.json();
      setOriginal(data.settings);
      setSettings(data.settings);
      toast({ title: 'Başarılı', description: 'Ayarlar başarıyla kaydedildi.', type: 'success' });
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setSettings({ ...original });
  };

  const updateField = (field, value) => {
    setSettings(prev => ({ ...prev, [field]: value }));
  };

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fadeIn pb-24">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.04] pb-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-semibold uppercase tracking-wider mb-3">
            <Settings className="h-3.5 w-3.5" />
            Yapılandırma
          </div>
          <h1 className="text-3xl font-bold text-white tracking-tight">Genel Ayarlar</h1>
          <p className="text-sm text-gray-500 mt-2">Bot'un temel ayarlarını ve genel davranışlarını yapılandırın.</p>
        </div>
        
        {/* Desktop Save Actions (Optional, duplicated in bottom bar for better UX) */}
        <div className="hidden sm:flex items-center gap-3">
          {hasChanges && (
            <Button variant="ghost" onClick={handleReset} className="h-9">
              <RotateCcw className="mr-2 h-4 w-4" />
              Sıfırla
            </Button>
          )}
          <Button 
            onClick={handleSave} 
            isLoading={saving}
            disabled={!hasChanges}
            className="h-9 px-6 bg-violet-600 hover:bg-violet-500 text-white shadow-lg shadow-violet-500/20"
          >
            <Save className="mr-2 h-4 w-4" />
            Kaydet
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Prefix Settings */}
        <Card interactive className="animate-fadeUp" style={{ animationDelay: '100ms' }}>
          <CardHeader className="border-b border-white/[0.04] pb-5">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-400">
                <Terminal className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-lg">Özel Ön Ek (Prefix)</CardTitle>
                <CardDescription className="mt-1">Bot komutları için kullanılacak prefix'i ayarlayın.</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-6 space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm font-medium text-white/90">Prefix Sistemini Etkinleştir</p>
                <p className="text-xs text-gray-500 leading-relaxed">
                  Prefix bazlı klasik komutları kullanmak istiyorsanız bu ayarı açın. (Slash komutları her zaman aktiftir)
                </p>
              </div>
              <Toggle
                checked={!!settings?.prefix_enabled}
                onChange={(val) => updateField('prefix_enabled', val ? 1 : 0)}
              />
            </div>
            
            {settings?.prefix_enabled ? (
              <div className="space-y-3 pt-4 border-t border-white/[0.04]">
                <label className="text-sm font-medium text-white/80">Sunucu Prefix Değeri</label>
                <div className="relative max-w-[200px]">
                  <Input
                    value={settings?.prefix_value !== undefined ? settings.prefix_value : '.'}
                    onChange={(e) => updateField('prefix_value', e.target.value)}
                    placeholder="."
                    maxLength={5}
                    className="font-mono text-center text-lg"
                  />
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>

        {/* Embed Settings */}
        <Card interactive className="animate-fadeUp lg:col-span-2" style={{ animationDelay: '200ms' }}>
          <CardHeader className="border-b border-white/[0.04] pb-5">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-violet-500/10 text-violet-400">
                <Palette className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-lg">Görünüm ve Markalaşma</CardTitle>
                <CardDescription className="mt-1">Botun gönderdiği gömülü (embed) mesajların tasarımını özelleştirin.</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="grid gap-8 sm:grid-cols-2">
              <div className="space-y-3">
                <label className="text-sm font-medium text-white/80">Tema Rengi</label>
                <p className="text-xs text-gray-500 mb-3">Tüm embed mesajlarının sol şeridinde yer alacak ana renk.</p>
                <ColorPicker
                  value={settings?.embed_color || '#5865F2'}
                  onChange={(val) => updateField('embed_color', val)}
                />
              </div>
              
              <div className="space-y-3">
                <label className="text-sm font-medium text-white/80">Alt Bilgi (Footer) Metni</label>
                <p className="text-xs text-gray-500 mb-3">Embed mesajlarının en altında görünecek imza metni.</p>
                <Input
                  value={settings?.footer_text || ''}
                  onChange={(e) => updateField('footer_text', e.target.value)}
                  placeholder="Sunucu Adı veya Nexus Bot"
                  maxLength={128}
                />
              </div>
            </div>
            
            {/* Live Preview */}
            <div className="mt-8 pt-6 border-t border-white/[0.04]">
              <label className="text-sm font-medium text-white/80 block mb-4">Canlı Önizleme</label>
              <div className="max-w-md rounded-xl bg-[#2b2d31] border border-[#1e1f22] p-4 flex gap-4">
                <div className="w-10 h-10 rounded-full bg-violet-500/20 shrink-0" />
                <div className="flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[15px] font-medium text-white">Nexus Bot</span>
                    <span className="text-[10px] bg-[#5865F2] text-white px-1.5 py-px rounded font-medium">APP</span>
                    <span className="text-xs text-gray-400">Bugün saat 14:00</span>
                  </div>
                  <div className="mt-2 rounded-lg bg-[#2b2d31] border border-[#1e1f22] overflow-hidden flex shadow-md">
                    <div className="w-1 shrink-0 transition-colors" style={{ backgroundColor: settings?.embed_color || '#5865F2' }} />
                    <div className="p-4 flex-1">
                      <h4 className="text-white font-bold mb-2">Örnek Mesaj</h4>
                      <p className="text-[13px] text-gray-300">Botunuzun mesajları sunucunuzda bu şekilde görünecektir.</p>
                      <p className="text-[11px] text-gray-400 mt-4 flex items-center gap-1.5">
                        {settings?.footer_text || 'Nexus Bot'} • Bugün saat 14:00
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Unsaved changes floating bar */}
      <div 
        className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-50 transition-all duration-500 ${
          hasChanges ? 'translate-y-0 opacity-100' : 'translate-y-24 opacity-0 pointer-events-none'
        }`}
      >
        <div className="flex items-center gap-6 rounded-2xl border border-white/[0.08] bg-[#0d0d14]/95 p-4 shadow-2xl backdrop-blur-2xl">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10">
              <AlertCircle className="h-5 w-5 text-amber-500" />
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Kaydedilmemiş Değişiklikler</p>
              <p className="text-xs text-gray-400">Yaptığınız değişiklikleri kaydetmeyi unutmayın.</p>
            </div>
          </div>
          <div className="h-10 w-px bg-white/[0.08]" />
          <div className="flex gap-2">
            <Button variant="ghost" onClick={handleReset} className="h-10 px-4 hover:bg-white/[0.04]">
              İptal
            </Button>
            <Button 
              onClick={handleSave} 
              isLoading={saving}
              className="h-10 px-6 bg-amber-500 hover:bg-amber-600 text-black font-semibold shadow-lg shadow-amber-500/20"
            >
              Değişiklikleri Kaydet
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
