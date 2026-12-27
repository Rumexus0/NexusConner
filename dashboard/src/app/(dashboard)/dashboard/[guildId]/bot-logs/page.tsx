'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Spinner } from '@/components/ui/Spinner';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/providers/ToastProvider';
import { 
  ScrollText, Save, Hash, Volume2, Bell, 
  Shield, UserMinus, UserX, Gavel, MessageSquare,
  Eye, Mic, MousePointer, FolderOpen, UserPlus, Settings2, RefreshCw,
  Sparkles, Loader2, Trash2
} from 'lucide-react';
import { secureFetch } from '@/lib/secureFetch';

const MOD_LOGS = [
  { key: 'ban_log', label: 'Ban Log', description: 'Yasaklama işlemlerini loglar', icon: UserX, color: 'text-red-400', bg: 'bg-red-500/20' },
  { key: 'mute_log', label: 'Mute Log', description: 'Susturma işlemlerini loglar', icon: Volume2, color: 'text-orange-400', bg: 'bg-orange-500/20' },
  { key: 'jail_log', label: 'Jail Log', description: 'Hapis işlemlerini loglar', icon: Gavel, color: 'text-amber-400', bg: 'bg-amber-500/20' },
  { key: 'kick_log', label: 'Kick Log', description: 'Atma işlemlerini loglar', icon: UserMinus, color: 'text-orange-400', bg: 'bg-orange-500/20' },
  { key: 'mod_log', label: 'Mod Log', description: 'Genel moderasyon eylemlerini loglar', icon: Shield, color: 'text-indigo-400', bg: 'bg-indigo-500/20' },
];

const GENEL_LOGS = [
  { key: 'koruma_log', label: 'Koruma Log', description: 'Koruma sistemi logları', icon: Shield, color: 'text-green-400', bg: 'bg-green-500/20' },
  { key: 'ticket_log', label: 'Ticket Log', description: 'Destek talebi logları', icon: ScrollText, color: 'text-sky-400', bg: 'bg-sky-500/20' },
  { key: 'komut_log', label: 'Komut Log', description: 'Komut kullanım logları', icon: Settings2, color: 'text-teal-400', bg: 'bg-teal-500/20' },
  { key: 'rol_log', label: 'Rol Log', description: 'Rol değişim logları', icon: Shield, color: 'text-purple-400', bg: 'bg-purple-500/20' },
  { key: 'uyari_log', label: 'Uyarı Log', description: 'Uyarı sistemi logları', icon: Bell, color: 'text-yellow-400', bg: 'bg-yellow-500/20' },
  { key: 'mesaj_log', label: 'Mesaj Log', description: 'Mesaj silme/düzenleme logları', icon: MessageSquare, color: 'text-blue-400', bg: 'bg-blue-500/20' },
  { key: 'profil_log', label: 'Profil Log', description: 'Profil güncelleme logları', icon: Eye, color: 'text-violet-400', bg: 'bg-violet-500/20' },
  { key: 'ses_log', label: 'Ses Log', description: 'Ses kanalı logları', icon: Mic, color: 'text-green-400', bg: 'bg-green-500/20' },
  { key: 'kanal_log', label: 'Kanal Log', description: 'Kanal işlem logları', icon: FolderOpen, color: 'text-yellow-400', bg: 'bg-yellow-500/20' },
  { key: 'uye_log', label: 'Üye Log', description: 'Giriş/çıkış logları', icon: UserPlus, color: 'text-cyan-400', bg: 'bg-cyan-500/20' },
  { key: 'otorol_log', label: 'Otorol Log', description: 'Otomatik rol logları', icon: Bell, color: 'text-lime-400', bg: 'bg-lime-500/20' },
  { key: 'durum_log', label: 'Durum Log', description: 'Durum değişiklik logları', icon: RefreshCw, color: 'text-emerald-400', bg: 'bg-emerald-500/20' },
  { key: 'tepki_log', label: 'Tepki Log', description: 'Tepki işlem logları', icon: MousePointer, color: 'text-pink-400', bg: 'bg-pink-500/20' },
];

const LOG_CONFIG = [...MOD_LOGS, ...GENEL_LOGS];



export default function BotLogsPage() {
  const params = useParams();
  const guildId = params.guildId;
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [autoSetupLoading, setAutoSetupLoading] = useState(false);
  const [showAutoSetupConfirm, setShowAutoSetupConfirm] = useState(false);
  const [removeLoading, setRemoveLoading] = useState(false);
  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false);
  const [channels, setChannels] = useState<any[]>([]);
  const [logs, setLogs] = useState<any>({});
  const [originalLogs, setOriginalLogs] = useState<any>({});


  useEffect(() => {
    async function fetchData() {
      try {
        const res = await secureFetch(`/api/guilds/${guildId}/bot-logs`);
        if (!res.ok) throw new Error('Veriler alınamadı');
        const json = await res.json();
        setChannels(json.channels || []);
        setLogs(json.logs || {});
        setOriginalLogs(json.logs || {});
      } catch (err) {
        toast({ title: 'Hata', description: err.message, type: 'error' });
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [guildId]);

  const hasChanges = JSON.stringify(logs) !== JSON.stringify(originalLogs);

  const handleSave = async () => {
    setSaving(true);
    try {
      const changedFields = {};
      for (const key of Object.keys(logs)) {
        if (logs[key] !== originalLogs[key]) {
          changedFields[key] = logs[key] || null;
        }
      }

      const res = await secureFetch(`/api/guilds/${guildId}/bot-logs`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(changedFields),
      });

      if (!res.ok) throw new Error('Kayıt başarısız');

      setOriginalLogs({ ...logs });
      toast({ title: 'Başarılı', description: 'Bot log kanalları güncellendi!', type: 'success' });
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleAutoSetup = async () => {
    setShowAutoSetupConfirm(false);
    setAutoSetupLoading(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/bot-logs/auto-setup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Otomatik kurulum başarısız');

      toast({
        title: 'Başarılı!',
        description: `${json.channelsCreated}/${json.totalChannels} log kanalı oluşturuldu ve ayarlandı!`,
        type: 'success'
      });

      // Sayfayı yeniden yükle
      setLoading(true);
      const dataRes = await secureFetch(`/api/guilds/${guildId}/bot-logs`);
      if (dataRes.ok) {
        const data = await dataRes.json();
        setChannels(data.channels || []);
        setLogs(data.logs || {});
        setOriginalLogs(data.logs || {});
      }
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setAutoSetupLoading(false);
      setLoading(false);
    }
  };

  const handleRemoveLogs = async () => {
    setShowRemoveConfirm(false);
    setRemoveLoading(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/bot-logs/remove-all`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Silme işlemi başarısız');

      toast({
        title: 'Başarılı!',
        description: `Tüm loglar deaktif edildi ve ${json.channelsDeleted} kanal silindi!`,
        type: 'success'
      });

      // Sayfayı yeniden yükle
      setLoading(true);
      const dataRes = await secureFetch(`/api/guilds/${guildId}/bot-logs`);
      if (dataRes.ok) {
        const data = await dataRes.json();
        setChannels(data.channels || []);
        setLogs(data.logs || {});
        setOriginalLogs(data.logs || {});
      }
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setRemoveLoading(false);
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="flex h-64 items-center justify-center"><Spinner size="lg" /></div>;
  }

  const textChannels = channels.filter(c => c.type === 0 || c.type === 5);
  const configuredCount = (Object.values(logs) as any[]).filter(v => v).length;

  return (
    <div className="space-y-8">
      {/* Auto Setup Confirmation Modal */}
      <Modal
        isOpen={showAutoSetupConfirm}
        onClose={() => setShowAutoSetupConfirm(false)}
        title={
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            <span>Otomatik Kurulum</span>
          </div>
        }
        footer={
          <>
            <Button variant="outline" onClick={() => setShowAutoSetupConfirm(false)} className="border-white/10">
              İptal
            </Button>
            <Button onClick={handleAutoSetup} className="bg-primary hover:bg-primary/80">
              <Sparkles className="mr-2 h-4 w-4" />
              Kur
            </Button>
          </>
        }
      >
        <p className="mb-2 text-sm text-gray-300">
          Bu işlem sunucunuzda <strong>"📋 Sunucu Logları"</strong> adında bir kategori oluşturacak ve altına tüm log kanallarını ekleyecektir.
        </p>
        <p className="text-xs text-gray-500">
          Toplam {LOG_CONFIG.length - 1} kanal + 1 kategori oluşturulacaktır. İşlem birkaç saniye sürebilir.
        </p>
      </Modal>

      {/* Remove Confirmation Modal */}
      <Modal
        isOpen={showRemoveConfirm}
        onClose={() => setShowRemoveConfirm(false)}
        title={
          <div className="flex items-center gap-2 text-red-400">
            <Trash2 className="h-5 w-5" />
            <span>Logları Kaldır</span>
          </div>
        }
        footer={
          <>
            <Button variant="outline" onClick={() => setShowRemoveConfirm(false)} className="border-white/10">
              İptal
            </Button>
            <Button onClick={handleRemoveLogs} className="bg-red-500 hover:bg-red-600 text-white">
              <Trash2 className="mr-2 h-4 w-4" />
              Evet, Sil
            </Button>
          </>
        }
      >
        <p className="mb-2 text-sm text-gray-300">
          Şu an aktif olan <strong>Tüm Log Kanalları</strong> Discord sunucunuzdan silinecek ve veritabanından deaktif edilecektir.
        </p>
        <p className="text-xs text-red-400 font-semibold">
          Bu işlem geri alınamaz!
        </p>
      </Modal>

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Bot Log Kanalları</h1>
          <p className="text-gray-400">Botun her bir log türü için kullanacağı kanalları ayarlayın ve logları görüntüleyin.</p>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant="info">{configuredCount}/{LOG_CONFIG.length} Aktif</Badge>
          <Button
            variant="outline"
            onClick={() => setShowAutoSetupConfirm(true)}
            disabled={autoSetupLoading || removeLoading}
            className="border-primary/30 text-primary hover:bg-primary/10"
          >
            {autoSetupLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
            {autoSetupLoading ? 'Kuruluyor...' : 'Otomatik Kur'}
          </Button>
          <Button
            variant="outline"
            onClick={() => setShowRemoveConfirm(true)}
            disabled={removeLoading || autoSetupLoading || configuredCount === 0}
            className="border-red-500/30 text-red-500 hover:bg-red-500/10"
          >
            {removeLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
            {removeLoading ? 'Siliniyor...' : 'Logları Kaldır'}
          </Button>
          {hasChanges && (
            <Button onClick={handleSave} disabled={saving}>
              {saving ? <Spinner size="sm" /> : <Save className="mr-2 h-4 w-4" />}
              Kaydet
            </Button>
          )}
        </div>
      </div>

      {/* Mod Logs Grid */}
      <div>
        <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
          <Shield className="h-5 w-5 text-indigo-400" />
          Moderasyon Logları
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {MOD_LOGS.map((config) => {
            const Icon = config.icon;
            const currentValue = logs[config.key] || '';
            const isConfigured = !!currentValue;
            return (
              <Card key={config.key} className={`transition-all duration-200 ${isConfigured ? 'ring-1 ring-white/10' : ''}`}>
                <CardContent className="p-5">
                  <div className="flex items-start gap-3 mb-4">
                    <div className={`rounded-xl ${config.bg} p-2.5 shrink-0`}>
                      <Icon className={`h-4 w-4 ${config.color}`} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-white">{config.label}</h3>
                        {isConfigured && <div className="h-1.5 w-1.5 rounded-full bg-green-400" />}
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">{config.description}</p>
                    </div>
                  </div>

                  <div className="relative">
                    <Hash className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-500 pointer-events-none" />
                    <select
                      value={currentValue}
                      onChange={(e) => setLogs(prev => ({ ...prev, [config.key]: e.target.value }))}
                      className="w-full appearance-none rounded-lg border border-white/10 bg-black py-2.5 pl-9 pr-8 text-sm text-white outline-none transition-colors focus:border-primary/50 focus:ring-1 focus:ring-primary/30 hover:border-white/20"
                      style={{
                        backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%236b7280' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`,
                        backgroundRepeat: 'no-repeat',
                        backgroundPosition: 'right 12px center',
                      }}
                    >
                      <option value="" className="bg-gray-900 text-gray-400">Kanal seçilmedi</option>
                      {textChannels.map(ch => (
                        <option key={ch.id} value={ch.id} className="bg-gray-900 text-white">
                          #{ch.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Genel Logs Grid */}
      <div className="mt-8">
        <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
          <ScrollText className="h-5 w-5 text-gray-400" />
          Genel Loglar
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {GENEL_LOGS.map((config) => {
            const Icon = config.icon;
            const currentValue = logs[config.key] || '';
            const isConfigured = !!currentValue;
            return (
              <Card key={config.key} className={`transition-all duration-200 ${isConfigured ? 'ring-1 ring-white/10' : ''}`}>
                <CardContent className="p-5">
                  <div className="flex items-start gap-3 mb-4">
                    <div className={`rounded-xl ${config.bg} p-2.5 shrink-0`}>
                      <Icon className={`h-4 w-4 ${config.color}`} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-white">{config.label}</h3>
                        {isConfigured && <div className="h-1.5 w-1.5 rounded-full bg-green-400" />}
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">{config.description}</p>
                    </div>
                  </div>

                  <div className="relative">
                    <Hash className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-500 pointer-events-none" />
                    <select
                      value={currentValue}
                      onChange={(e) => setLogs(prev => ({ ...prev, [config.key]: e.target.value }))}
                      className="w-full appearance-none rounded-lg border border-white/10 bg-black py-2.5 pl-9 pr-8 text-sm text-white outline-none transition-colors focus:border-primary/50 focus:ring-1 focus:ring-primary/30 hover:border-white/20"
                      style={{
                        backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%236b7280' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`,
                        backgroundRepeat: 'no-repeat',
                        backgroundPosition: 'right 12px center',
                      }}
                    >
                      <option value="" className="bg-gray-900 text-gray-400">Kanal seçilmedi</option>
                      {textChannels.map(ch => (
                        <option key={ch.id} value={ch.id} className="bg-gray-900 text-white">
                          #{ch.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>


      {/* Floating Save Bar */}
      {hasChanges && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50">
          <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-panel/90 px-6 py-3 shadow-2xl backdrop-blur-xl">
            <div className="h-2 w-2 rounded-full bg-yellow-400 animate-pulse" />
            <span className="text-sm text-gray-300">Kaydedilmemiş değişiklikler var</span>
            <Button onClick={handleSave} disabled={saving} size="sm">
              {saving ? <Spinner size="sm" /> : <Save className="mr-2 h-4 w-4" />}
              Kaydet
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

