'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/providers/ToastProvider';
import { secureFetch } from '@/lib/secureFetch';
import { Construction, Power, PowerOff, Save, AlertTriangle, CheckCircle, Settings2, ChevronDown, ChevronUp } from 'lucide-react';

export default function AdminMaintenancePage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Global bakım
  const [enabled, setEnabled] = useState(false);
  const [reason, setReason] = useState('');
  const [originalEnabled, setOriginalEnabled] = useState(false);
  const [originalReason, setOriginalReason] = useState('');

  // Sistem bazlı bakım
  const [systems, setSystems] = useState<any>({});
  const [systemReasons, setSystemReasons] = useState<any>({});
  const [savingSystem, setSavingSystem] = useState<any>(null);
  const [expandedSystem, setExpandedSystem] = useState<any>(null);

  useEffect(() => {
    async function fetchData() {
      try {
        const [globalRes, systemsRes] = await Promise.all([
          secureFetch('/api/admin/maintenance'),
          secureFetch('/api/admin/maintenance/systems')
        ]);

        if (globalRes.ok) {
          const data = await globalRes.json();
          setEnabled(data.enabled);
          setReason(data.reason || '');
          setOriginalEnabled(data.enabled);
          setOriginalReason(data.reason || '');
        }

        if (systemsRes.ok) {
          const sysData = await systemsRes.json();
          setSystems(sysData);
          const reasons = {};
          for (const [key, sys] of (Object.entries(sysData) as [string, any][])) {
            reasons[key] = sys.reason || '';
          }
          setSystemReasons(reasons);
        }
      } catch (err) {
        toast({ title: 'Hata', description: err.message, type: 'error' });
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  const handleGlobalToggle = async (newState) => {
    setSaving(true);
    try {
      const res = await secureFetch('/api/admin/maintenance', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enabled: newState,
          reason: reason || 'Bakım çalışması yapılmaktadır.'
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error || 'İşlem başarısız');
      setEnabled(newState);
      setOriginalEnabled(newState);
      setOriginalReason(reason);
      toast({
        title: newState ? '🛠️ Bakım Modu Aktif' : '✅ Bakım Modu Kapatıldı',
        description: newState
          ? 'Tüm sistemler bakım moduna alındı.'
          : 'Tüm sistemler normale döndü.',
        type: newState ? 'warning' : 'success'
      });
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveReason = async () => {
    setSaving(true);
    try {
      const res = await secureFetch('/api/admin/maintenance', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled, reason: reason || 'Bakım çalışması yapılmaktadır.' }),
      });
      if (!res.ok) throw new Error((await res.json()).error || 'İşlem başarısız');
      setOriginalReason(reason);
      toast({ title: 'Başarılı', description: 'Bakım sebebi güncellendi.', type: 'success' });
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleSystemToggle = async (systemKey, newState) => {
    setSavingSystem(systemKey);
    try {
      const res = await secureFetch('/api/admin/maintenance/systems', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemKey,
          enabled: newState,
          reason: systemReasons[systemKey] || 'Bu sistemde bakım çalışması yapılmaktadır.'
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error || 'İşlem başarısız');

      setSystems(prev => ({
        ...prev,
        [systemKey]: { ...prev[systemKey], enabled: newState }
      }));

      toast({
        title: newState ? `🛠️ ${systems[systemKey]?.name} Bakımda` : `✅ ${systems[systemKey]?.name} Aktif`,
        description: newState
          ? `${systems[systemKey]?.name} bakım moduna alındı.`
          : `${systems[systemKey]?.name} tekrar aktif edildi.`,
        type: newState ? 'warning' : 'success'
      });
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setSavingSystem(null);
    }
  };

  const handleSystemReasonSave = async (systemKey) => {
    setSavingSystem(systemKey);
    try {
      const res = await secureFetch('/api/admin/maintenance/systems', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemKey,
          enabled: systems[systemKey]?.enabled || false,
          reason: systemReasons[systemKey] || 'Bu sistemde bakım çalışması yapılmaktadır.'
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error || 'İşlem başarısız');

      setSystems(prev => ({
        ...prev,
        [systemKey]: { ...prev[systemKey], reason: systemReasons[systemKey] }
      }));

      toast({ title: 'Başarılı', description: `${systems[systemKey]?.name} bakım sebebi güncellendi.`, type: 'success' });
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setSavingSystem(null);
    }
  };

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  const hasReasonChanges = reason !== originalReason;
  const activeSystemCount = ((Object.values(systems) as any[]) as any[]).filter(s => s.enabled).length;

  return (
    <div className="space-y-8 animate-fadeIn">
      <div>
        <h1 className="text-3xl font-bold text-white tracking-tight">Bakım Modu</h1>
        <p className="text-sm text-gray-400 mt-2">Global veya sistem bazlı bakım modunu yönetin.</p>
      </div>

      {/* ═══ GLOBAL BAKIM ═══ */}
      <Card className={`border ${enabled ? 'border-orange-500/30 bg-orange-500/5' : 'border-green-500/30 bg-green-500/5'}`}>
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className={`w-14 h-14 rounded-2xl flex items-center justify-center ${enabled ? 'bg-orange-500/20 border border-orange-500/30' : 'bg-green-500/20 border border-green-500/30'}`}>
                {enabled
                  ? <Construction className="w-7 h-7 text-orange-400" />
                  : <CheckCircle className="w-7 h-7 text-green-400" />
                }
              </div>
              <div>
                <div className="flex items-center gap-3">
                  <h2 className="text-xl font-bold text-white">
                    {enabled ? 'Global Bakım Aktif' : 'Sistemler Normal'}
                  </h2>
                  <Badge variant={enabled ? 'warning' : 'success'}>
                    {enabled ? 'AKTİF' : 'KAPALI'}
                  </Badge>
                </div>
                <p className="text-sm text-gray-400 mt-1">
                  {enabled
                    ? 'Tüm sistemler bakım modunda. Hiçbir komut çalışmaz.'
                    : 'Global bakım kapalı. Sistemler normal çalışıyor.'}
                </p>
              </div>
            </div>

            <Button
              onClick={() => handleGlobalToggle(!enabled)}
              disabled={saving}
              className={`px-6 py-3 text-base font-semibold ${enabled
                ? 'bg-green-500/10 hover:bg-green-500/20 text-green-400 border border-green-500/30'
                : 'bg-orange-500/10 hover:bg-orange-500/20 text-orange-400 border border-orange-500/30'
              }`}
            >
              {saving
                ? <Spinner size="sm" />
                : enabled
                  ? <><Power className="mr-2 h-5 w-5" /> Bakımı Kapat</>
                  : <><PowerOff className="mr-2 h-5 w-5" /> Global Bakıma Al</>
              }
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Global Bakım Sebebi */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-white">
            <AlertTriangle className="h-4 w-4 text-orange-400" />
            Global Bakım Sebebi
          </CardTitle>
          <CardDescription>
            Global bakım modunda kullanıcılara gösterilecek mesaj.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Sistemlerde bakım çalışması yapılmaktadır."
              rows={2}
              className="w-full rounded-lg border border-white/10 bg-black px-4 py-3 text-sm text-white outline-none transition-colors focus:border-primary/50 focus:ring-1 focus:ring-primary/30 hover:border-white/20 resize-none placeholder:text-gray-500"
            />
            {hasReasonChanges && (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="h-2 w-2 rounded-full bg-yellow-400 animate-pulse" />
                  <span className="text-sm text-gray-400">Kaydedilmemiş değişiklikler</span>
                </div>
                <Button onClick={handleSaveReason} disabled={saving} size="sm">
                  {saving ? <Spinner size="sm" /> : <Save className="mr-2 h-4 w-4" />}
                  Kaydet
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* ═══ SİSTEM BAZLI BAKIM ═══ */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <Settings2 className="h-5 w-5 text-primary" />
              Sistem Bazlı Bakım
            </h2>
            <p className="text-sm text-gray-400 mt-1">
              Belirli sistemleri ayrı ayrı bakıma alabilirsiniz. Global bakım aktifken bu ayarlar geçersiz kalır.
            </p>
          </div>
          {activeSystemCount > 0 && (
            <Badge variant="warning" className="text-sm">
              {activeSystemCount} sistem bakımda
            </Badge>
          )}
        </div>

        <div className="grid gap-3">
          {Object.entries(systems).map(([key, sys]: [string, any]) => {
            const isExpanded = expandedSystem === key;
            const reasonChanged = (systemReasons[key] || '') !== (sys.reason || '');

            return (
              <Card key={key} className={`border transition-all duration-200 ${sys.enabled ? 'border-orange-500/20 bg-orange-500/5' : 'border-white/5 hover:border-white/10'}`}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div
                      className="flex items-center gap-3 flex-1 cursor-pointer select-none"
                      onClick={() => setExpandedSystem(isExpanded ? null : key)}
                    >
                      <span className="text-xl">{sys.icon}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-white">{sys.name}</span>
                          {sys.enabled && (
                            <Badge variant="warning" className="text-[10px] px-1.5 py-0">BAKIMDA</Badge>
                          )}
                        </div>
                        <p className="text-xs text-gray-500 truncate">{sys.description}</p>
                      </div>
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4 text-gray-500" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-gray-500" />
                      )}
                    </div>

                    <Button
                      onClick={() => handleSystemToggle(key, !sys.enabled)}
                      disabled={savingSystem === key}
                      size="sm"
                      className={`ml-4 text-xs ${sys.enabled
                        ? 'bg-green-500/10 hover:bg-green-500/20 text-green-400 border border-green-500/30'
                        : 'bg-orange-500/10 hover:bg-orange-500/20 text-orange-400 border border-orange-500/30'
                      }`}
                    >
                      {savingSystem === key
                        ? <Spinner size="sm" />
                        : sys.enabled
                          ? <><Power className="mr-1 h-3 w-3" /> Aç</>
                          : <><PowerOff className="mr-1 h-3 w-3" /> Bakıma Al</>
                      }
                    </Button>
                  </div>

                  {/* Genişletilmiş sebep alanı */}
                  {isExpanded && (
                    <div className="mt-4 pt-4 border-t border-white/5 space-y-3">
                      <div>
                        <label className="text-xs text-gray-400 mb-1 block">Bakım Sebebi</label>
                        <input
                          type="text"
                          value={systemReasons[key] || ''}
                          onChange={(e) => setSystemReasons(prev => ({ ...prev, [key]: e.target.value }))}
                          placeholder="Bu sistemde bakım çalışması yapılmaktadır."
                          className="w-full rounded-lg border border-white/10 bg-black px-3 py-2 text-sm text-white outline-none transition-colors focus:border-primary/50 placeholder:text-gray-600"
                        />
                      </div>
                      {reasonChanged && (
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-1.5 rounded-full bg-yellow-400 animate-pulse" />
                            <span className="text-xs text-gray-500">Kaydedilmemiş</span>
                          </div>
                          <Button
                            onClick={() => handleSystemReasonSave(key)}
                            disabled={savingSystem === key}
                            size="sm"
                            className="text-xs"
                          >
                            {savingSystem === key ? <Spinner size="sm" /> : <Save className="mr-1 h-3 w-3" />}
                            Kaydet
                          </Button>
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Kullanıcı Önizleme */}
      {(enabled || activeSystemCount > 0) && (
        <Card className="border border-white/5">
          <CardHeader>
            <CardTitle className="text-white text-sm">Kullanıcı Görünümü Önizleme</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="rounded-xl border border-orange-500/20 bg-black/40 p-6 text-center space-y-4">
              <div className="flex justify-center">
                <div className="w-16 h-16 bg-orange-500/10 rounded-full flex items-center justify-center border border-orange-500/20">
                  <Construction className="w-8 h-8 text-orange-400" />
                </div>
              </div>
              <div className="space-y-1">
                <h3 className="text-xl font-bold text-white">
                  {enabled ? 'Bakım Modu' : 'Sistem Bakımda'}
                </h3>
                <p className="text-gray-400 text-sm">
                  {enabled
                    ? 'Bot şu anda bakım modundadır.'
                    : `${activeSystemCount} sistem bakım modunda.`}
                </p>
              </div>
              <div className="bg-black/50 border border-white/5 rounded-lg p-3 max-w-sm mx-auto">
                <p className="text-orange-300/80 text-sm font-medium">
                  {enabled
                    ? (reason || 'Bakım çalışması yapılmaktadır.')
                    : Object.entries(systems)
                        .filter(([, s]: [string, any]) => s.enabled)
                        .map(([, s]: [string, any]) => `${s.icon} ${s.name}`)
                        .join(', ')
                  }
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
