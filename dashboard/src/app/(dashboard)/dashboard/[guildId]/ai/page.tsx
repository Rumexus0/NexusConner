'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Bot, MessageSquare, Shield, BrainCircuit, Save, AlertCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Toggle } from '@/components/ui/Toggle';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/providers/ToastProvider';
import { secureFetch } from '@/lib/secureFetch';

export default function AISystemPage() {
  const { guildId } = useParams();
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

  const hasChanges = settings?.ai_system_enabled !== original?.ai_system_enabled;

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ai_system_enabled: settings.ai_system_enabled }),
      });
      if (!res.ok) throw new Error('Failed to save settings');
      const data = await res.json();
      setOriginal(data.settings);
      setSettings(data.settings);
      toast({ title: 'Başarılı', description: 'Yapay zeka ayarları kaydedildi.', type: 'success' });
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setSaving(false);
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
    <div className="max-w-4xl mx-auto space-y-8 animate-fadeIn pb-24">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-white flex items-center gap-3">
          <Bot className="h-8 w-8 text-primary" />
          Yapay Zeka (AI) Modülü
        </h1>
        <p className="mt-2 text-gray-400">
          NexusConner, gelişmiş dil modelleriyle donatılmış zeki bir bottur. Hem sorularınıza cevap verir hem de sunucunuzu korumak için arka planda yapay zekayı kullanır.
        </p>
      </div>

      {/* AI Toggle Card */}
      <Card interactive className="animate-fadeUp">
        <CardHeader className="border-b border-white/[0.04] pb-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-blue-500/10 text-blue-400">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-lg">Sohbet Modülü</CardTitle>
              <CardDescription className="mt-1">Botun akıllı sohbet özelliklerini yönetin.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-medium text-white/90">AI Sohbet Sistemi</p>
              <p className="text-xs text-gray-500 leading-relaxed">
                Kullanıcıların bota etiket atarak veya mesajını yanıtlayarak yapay zeka ile sohbet etmesine izin verin.
              </p>
            </div>
            <Toggle
              checked={settings?.ai_system_enabled !== 0}
              onChange={(val) => setSettings(prev => ({ ...prev, ai_system_enabled: val ? 1 : 0 }))}
            />
          </div>
        </CardContent>
      </Card>

      {/* Features Grid */}
      <div className="grid grid-cols-1 md:grid-cols-1 gap-4">
        <div className="rounded-xl border border-white/10 bg-panel p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-blue-500/20 rounded-lg">
              <MessageSquare className="h-5 w-5 text-blue-400" />
            </div>
            <h3 className="text-lg font-semibold text-white">Akıllı Sohbet</h3>
          </div>
          <p className="text-sm text-gray-400">
            Botu etiketleyerek veya mesajına yanıt vererek onunla konuşabilirsiniz. Sizi tanır ve önceki konuştuklarınızı hafızasında tutarak doğal bir sohbet deneyimi sunar.
          </p>
        </div>
      </div>

      {/* Commands/Info List */}
      <div className="rounded-xl border border-white/10 bg-panel p-6">
        <h2 className="text-xl font-semibold text-white mb-6">Nasıl Kullanılır?</h2>
        
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-lg bg-background border border-white/5">
            <div className="flex items-center gap-3 mb-2 sm:mb-0">
              <Bot className="h-5 w-5 text-primary" />
              <div>
                <code className="text-primary font-mono bg-primary/10 px-2 py-1 rounded text-sm">@NexusConner [mesajınız]</code>
              </div>
            </div>
            <span className="text-sm text-gray-400 text-left sm:text-right">Botu etiketleyerek her kanalda soru sorabilirsiniz.</span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-lg bg-background border border-white/5">
            <div className="flex items-center gap-3 mb-2 sm:mb-0">
              <MessageSquare className="h-5 w-5 text-green-400" />
              <div>
                <span className="text-green-400 font-mono bg-green-400/10 px-2 py-1 rounded text-sm">Mesajı Yanıtla</span>
              </div>
            </div>
            <span className="text-sm text-gray-400 text-left sm:text-right">Botun önceki mesajını yanıtlayarak sohbeti devam ettirin.</span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-lg bg-background border border-white/5">
            <div className="flex items-center gap-3 mb-2 sm:mb-0">
              <BrainCircuit className="h-5 w-5 text-purple-400" />
              <div>
                <code className="text-purple-400 font-mono bg-purple-400/10 px-2 py-1 rounded text-sm">/chat [mesajınız]</code>
              </div>
            </div>
            <span className="text-sm text-gray-400 text-left sm:text-right">Slash komutu ile hızlıca yapay zeka ile etkileşime geçin.</span>
          </div>
        </div>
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
            <Button variant="ghost" onClick={() => setSettings({ ...original })} className="h-10 px-4 hover:bg-white/[0.04]">
              İptal
            </Button>
            <Button 
              onClick={handleSave} 
              isLoading={saving}
              className="h-10 px-6 bg-amber-500 hover:bg-amber-600 text-black font-semibold shadow-lg shadow-amber-500/20"
            >
              <Save className="mr-2 h-4 w-4" />
              Değişiklikleri Kaydet
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
