'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Toggle } from '@/components/ui/Toggle';
import { Badge } from '@/components/ui/Badge';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/providers/ToastProvider';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { SearchableMultiSelect } from '@/components/ui/SearchableMultiSelect';
import { Save, ShieldAlert, Gavel, Lock, AlertTriangle, Users, X, Upload } from 'lucide-react';
import { secureFetch } from '@/lib/secureFetch';

export default function ModerationPage() {
  const params = useParams();
  const guildId = params.guildId;
  const { toast } = useToast();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [roles, setRoles] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [config, setConfig] = useState<any>({
    banSettings: {},
    kickSettings: {},
    jailRoleId: '',
    muteRoleId: '',
    jailGifUrl: ''
  });

  useEffect(() => {
    async function fetchData() {
      try {
        const [modRes, rolesRes] = await Promise.all([
          secureFetch(`/api/guilds/${guildId}/moderation`),
          secureFetch(`/api/guilds/${guildId}/roles`)
        ]);
        
        if (!modRes.ok) throw new Error('Failed to fetch moderation data');
        if (!rolesRes.ok) throw new Error('Failed to fetch roles/members');
        
        const json = await modRes.json();
        const rolesJson = await rolesRes.json();
        
        setData(json);
        setRoles(rolesJson.serverRoles || []);
        setMembers(rolesJson.members || []);
        
        setConfig({
          banSettings: {
            ...json.config?.banSettings,
            ban_users: json.config?.banSettings?.ban_users ? JSON.parse(json.config.banSettings.ban_users) : []
          },
          kickSettings: {
            ...json.config?.kickSettings,
            kick_users: json.config?.kickSettings?.kick_users ? JSON.parse(json.config.kickSettings.kick_users) : []
          },
          jailRoleId: json.config?.jailRole?.role_id || '',
          muteRoleId: json.config?.muteRole?.role_id || '',
          jailGifUrl: json.config?.jailGifUrl || ''
        });
      } catch (err) {
        toast({ title: 'Hata', description: err.message, type: 'error' });
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [guildId]);

  const handleSave = async () => {
    setSaving(true);
    try {
      // DB expects ban_users and kick_users to be stringified JSON arrays
      const payload = {
        ...config,
        banSettings: {
          ...config.banSettings,
          ban_users: JSON.stringify(config.banSettings.ban_users || [])
        },
        kickSettings: {
          ...config.kickSettings,
          kick_users: JSON.stringify(config.kickSettings.kick_users || [])
        }
      };

      const res = await secureFetch(`/api/guilds/${guildId}/moderation`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('Failed to save');
      toast({ title: 'Başarılı', description: 'Moderasyon ayarları kaydedildi.', type: 'success' });
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const memberOptions = members.map(m => ({
    value: m.id,
    label: m.global_name ? `${m.global_name} (@${m.username})` : `@${m.username}`,
    avatar: m.avatar
  }));

  const roleOptions = roles.map(r => ({
    value: r.id,
    label: r.name,
    color: r.color ? `#${r.color.toString(16).padStart(6, '0')}` : undefined
  }));

  const handleFileUpload = async (e: any, field: string, isSettingsObj: string | boolean = false) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      return toast({ title: 'Hata', description: 'Sadece resim veya GIF yükleyebilirsiniz.', type: 'error' });
    }

    const formData = new FormData();
    formData.append('file', file);

    const prevToast = toast({ title: 'Yükleniyor...', description: 'Dosyanız yükleniyor, lütfen bekleyin.', type: 'info' });
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/upload`, {
        method: 'POST',
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Yükleme başarısız');
      
      if (isSettingsObj === 'ban') {
        setConfig(prev => ({ ...prev, banSettings: { ...prev.banSettings, ban_gif_url: json.url } }));
      } else if (isSettingsObj === 'kick') {
        setConfig(prev => ({ ...prev, kickSettings: { ...prev.kickSettings, kick_gif_url: json.url } }));
      } else {
        setConfig(prev => ({ ...prev, [field]: json.url }));
      }
      toast({ title: 'Başarılı', description: 'Dosya başarıyla yüklendi.', type: 'success' });
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  const warnings = data?.warnings || [];
  const jails = data?.jails || [];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Moderasyon</h1>
          <p className="text-gray-400">Ban, kick, jail ve mute ayarlarını yönetin.</p>
        </div>
        <Button onClick={handleSave} isLoading={saving} className="discord-gradient">
          <Save className="mr-2 h-4 w-4" />
          Kaydet
        </Button>
      </div>

      {/* Role Settings */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-orange-400" />
              Jail Rol ID
            </CardTitle>
            <CardDescription>Jail edilen kullanıcılara verilecek rol.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <select
                  value={config.jailRoleId}
                  onChange={(e) => setConfig(prev => ({ ...prev, jailRoleId: e.target.value }))}
                  className="w-full appearance-none rounded-lg border border-white/10 bg-black py-2.5 pl-3 pr-8 text-sm text-white outline-none transition-colors focus:border-primary/50 focus:ring-1 focus:ring-primary/30"
                  style={{
                    backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%236b7280' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`,
                    backgroundRepeat: 'no-repeat',
                    backgroundPosition: 'right 12px center',
                  }}
                >
                  <option value="" className="bg-gray-900 text-gray-400">Rol seçin...</option>
                  {data?.serverRoles?.map(role => (
                    <option key={role.id} value={role.id} className="bg-gray-900 text-white">
                      {role.name}
                    </option>
                  ))}
                </select>
              </div>
              {config.jailRoleId && (
                <button
                  onClick={() => setConfig(prev => ({ ...prev, jailRoleId: '' }))}
                  className="shrink-0 p-2.5 rounded-lg border border-red-500/20 bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors"
                  title="Rolü Kaldır"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <div className="relative mt-4">
              <label className="text-sm font-medium text-white block mb-2">Özel Jail GIF/Fotoğraf URL</label>
              <div className="flex gap-2">
                <Input
                  type="url"
                  placeholder="https://media.tenor.com/..."
                  value={config.jailGifUrl}
                  onChange={(e) => setConfig(prev => ({ ...prev, jailGifUrl: e.target.value }))}
                  className="flex-1"
                />
                <Button 
                  variant="outline" 
                  className="border-white/10 hover:bg-white/5 relative overflow-hidden"
                  type="button"
                >
                  <Upload className="w-4 h-4 mr-2" /> Yükle
                  <input 
                    type="file" 
                    accept="image/*" 
                    className="absolute inset-0 opacity-0 cursor-pointer"
                    onChange={(e) => handleFileUpload(e, 'jailGifUrl')}
                  />
                </Button>
              </div>
              <p className="text-xs text-gray-500 mt-1">Jail mesajında gösterilecek özel görsel.</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-red-400" />
              Mute Rol ID
            </CardTitle>
            <CardDescription>Mute edilen kullanıcılara verilecek rol.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="relative">
              <select
                value={config.muteRoleId}
                onChange={(e) => setConfig(prev => ({ ...prev, muteRoleId: e.target.value }))}
                className="w-full appearance-none rounded-lg border border-white/10 bg-black py-2.5 pl-3 pr-8 text-sm text-white outline-none transition-colors focus:border-primary/50 focus:ring-1 focus:ring-primary/30"
                style={{
                  backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%236b7280' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`,
                  backgroundRepeat: 'no-repeat',
                  backgroundPosition: 'right 12px center',
                }}
              >
                <option value="" className="bg-gray-900 text-gray-400">Rol seçin...</option>
                {data?.serverRoles?.map(role => (
                  <option key={role.id} value={role.id} className="bg-gray-900 text-white">
                    {role.name}
                  </option>
                ))}
              </select>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Ban Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Gavel className="h-4 w-4 text-red-400" />
            Ban Ayarları
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label className="text-sm font-medium text-white">Ban Limiti (0 = sınırsız)</label>
              <Input
                type="number"
                value={config.banSettings.ban_limit || 0}
                onChange={(e) => setConfig(prev => ({
                  ...prev,
                  banSettings: { ...prev.banSettings, ban_limit: parseInt(e.target.value) || 0 }
                }))}
                min={0}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-white">Ban Yetkili Rolü</label>
              <div className="flex gap-2 items-center">
                <SearchableSelect 
                  options={roleOptions}
                  value={config.banSettings.ban_role_id}
                  onChange={(val) => setConfig(prev => ({
                    ...prev,
                    banSettings: { ...prev.banSettings, ban_role_id: val }
                  }))}
                  placeholder="Rol seçin..."
                />
                {config.banSettings.ban_role_id && (
                  <button
                    onClick={() => setConfig(prev => ({
                      ...prev,
                      banSettings: { ...prev.banSettings, ban_role_id: '' }
                    }))}
                    className="shrink-0 p-2 rounded border border-red-500/20 bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors"
                    title="Rolü Kaldır"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
            
            <div className="space-y-2 sm:col-span-2">
              <label className="text-sm font-medium text-white block mb-1">Ban Yetkili Kullanıcılar</label>
              <p className="text-xs text-gray-400 mb-2">Rolü olmasa bile ban atabilecek özel kullanıcıları seçin.</p>
              <SearchableMultiSelect 
                options={memberOptions}
                selected={config.banSettings.ban_users || []}
                onChange={(val) => setConfig(prev => ({
                  ...prev,
                  banSettings: { ...prev.banSettings, ban_users: val }
                }))}
                placeholder="Kullanıcıları seçin..."
              />
            </div>
            
            <div className="space-y-2 sm:col-span-2">
              <label className="text-sm font-medium text-white block mb-2">Özel Ban GIF</label>
              <div className="flex gap-2">
                <Input
                  type="url"
                  placeholder="https://..."
                  value={config.banSettings.ban_gif_url || ''}
                  onChange={(e) => setConfig(prev => ({
                    ...prev,
                    banSettings: { ...prev.banSettings, ban_gif_url: e.target.value }
                  }))}
                  className="flex-1"
                />
                <Button 
                  variant="outline" 
                  className="border-white/10 hover:bg-white/5 relative overflow-hidden"
                  type="button"
                >
                  <Upload className="w-4 h-4 mr-2" /> Yükle
                  <input 
                    type="file" 
                    accept="image/*" 
                    className="absolute inset-0 opacity-0 cursor-pointer"
                    onChange={(e) => handleFileUpload(e, 'ban_gif', 'ban')}
                  />
                </Button>
              </div>
              <p className="text-xs text-gray-500">Ban mesajında gösterilecek özel görsel. (Boş bırakılırsa varsayılan gif kullanılır)</p>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-white">Ban Onayı</p>
              <p className="text-sm text-gray-400">Ban işlemi öncesi onay penceresi gösterilsin mi?</p>
            </div>
            <Toggle
              checked={config.banSettings.ban_confirm !== 0}
              onChange={(val) => setConfig(prev => ({
                ...prev,
                banSettings: { ...prev.banSettings, ban_confirm: val ? 1 : 0 }
              }))}
            />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-white">Sebep Zorunlu</p>
              <p className="text-sm text-gray-400">Ban işlemi için sebep girilmesi zorunlu olsun mu?</p>
            </div>
            <Toggle
              checked={!!config.banSettings.ban_reason_required}
              onChange={(val) => setConfig(prev => ({
                ...prev,
                banSettings: { ...prev.banSettings, ban_reason_required: val ? 1 : 0 }
              }))}
            />
          </div>
        </CardContent>
      </Card>

      {/* Kick Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-orange-400" />
            Kick Ayarları
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label className="text-sm font-medium text-white">Kick Limiti (0 = sınırsız)</label>
              <Input
                type="number"
                value={config.kickSettings.kick_limit || 0}
                onChange={(e) => setConfig(prev => ({
                  ...prev,
                  kickSettings: { ...prev.kickSettings, kick_limit: parseInt(e.target.value) || 0 }
                }))}
                min={0}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-white">Kick Yetkili Rolü</label>
              <div className="flex gap-2 items-center">
                <SearchableSelect 
                  options={roleOptions}
                  value={config.kickSettings.kick_role_id}
                  onChange={(val) => setConfig(prev => ({
                    ...prev,
                    kickSettings: { ...prev.kickSettings, kick_role_id: val }
                  }))}
                  placeholder="Rol seçin..."
                />
                {config.kickSettings.kick_role_id && (
                  <button
                    onClick={() => setConfig(prev => ({
                      ...prev,
                      kickSettings: { ...prev.kickSettings, kick_role_id: '' }
                    }))}
                    className="shrink-0 p-2 rounded border border-red-500/20 bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors"
                    title="Rolü Kaldır"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
            
            <div className="space-y-2 sm:col-span-2">
              <label className="text-sm font-medium text-white block mb-1">Kick Yetkili Kullanıcılar</label>
              <p className="text-xs text-gray-400 mb-2">Rolü olmasa bile kick atabilecek özel kullanıcıları seçin.</p>
              <SearchableMultiSelect 
                options={memberOptions}
                selected={config.kickSettings.kick_users || []}
                onChange={(val) => setConfig(prev => ({
                  ...prev,
                  kickSettings: { ...prev.kickSettings, kick_users: val }
                }))}
                placeholder="Kullanıcıları seçin..."
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <label className="text-sm font-medium text-white block mb-2">Özel Kick GIF</label>
              <div className="flex gap-2">
                <Input
                  type="url"
                  placeholder="https://..."
                  value={config.kickSettings.kick_gif_url || ''}
                  onChange={(e) => setConfig(prev => ({
                    ...prev,
                    kickSettings: { ...prev.kickSettings, kick_gif_url: e.target.value }
                  }))}
                  className="flex-1"
                />
                <Button 
                  variant="outline" 
                  className="border-white/10 hover:bg-white/5 relative overflow-hidden"
                  type="button"
                >
                  <Upload className="w-4 h-4 mr-2" /> Yükle
                  <input 
                    type="file" 
                    accept="image/*" 
                    className="absolute inset-0 opacity-0 cursor-pointer"
                    onChange={(e) => handleFileUpload(e, 'kick_gif', 'kick')}
                  />
                </Button>
              </div>
              <p className="text-xs text-gray-500">Kick mesajında gösterilecek özel görsel.</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Recent Warnings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-yellow-400" />
            Son Uyarılar
            <Badge variant="warning">{warnings.length}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {warnings.length === 0 ? (
            <p className="text-sm text-gray-500">Henüz uyarı kaydı bulunmuyor.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-left">
                    <th className="pb-3 text-gray-400 font-medium w-12">Profil</th>
                    <th className="pb-3 text-gray-400 font-medium">Kullanıcı</th>
                    <th className="pb-3 text-gray-400 font-medium">Moderatör</th>
                    <th className="pb-3 text-gray-400 font-medium">Sebep</th>
                    <th className="pb-3 text-gray-400 font-medium">Tarih</th>
                  </tr>
                </thead>
                <tbody>
                  {warnings.slice(0, 10).map((w, i) => (
                    <tr key={i} className="border-b border-white/5">
                      <td className="py-3">
                        {w.profile ? (
                          <img src={w.profile.avatar} alt="Avatar" className="w-8 h-8 rounded-full bg-white/10" />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-xs text-gray-500">?</div>
                        )}
                      </td>
                      <td className="py-3 text-white">
                        {w.profile ? (
                          <div className="flex flex-col">
                            <span className="font-medium">{w.profile.global_name || w.profile.username}</span>
                            <span className="text-xs text-gray-500 font-mono">@{w.profile.username}</span>
                          </div>
                        ) : (
                          <span className="font-mono text-xs">{w.user_id}</span>
                        )}
                      </td>
                      <td className="py-3 text-gray-300">
                        {w.modProfile ? (
                          <div className="flex items-center gap-2">
                            <img src={w.modProfile.avatar} alt="Mod" className="w-5 h-5 rounded-full" />
                            <span className="text-xs font-medium">{w.modProfile.username}</span>
                          </div>
                        ) : (
                          <span className="font-mono text-xs">{w.moderator_id}</span>
                        )}
                      </td>
                      <td className="py-3 text-gray-300 max-w-[200px] truncate">{w.reason || 'Belirtilmemiş'}</td>
                      <td className="py-3 text-gray-500 text-xs">
                        {w.created_at ? new Date(typeof w.created_at === 'number' ? w.created_at : w.created_at).toLocaleDateString('tr-TR') : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Active Jails */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-orange-400" />
            Aktif Jail'ler
            <Badge variant="error">{jails.length}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {jails.length === 0 ? (
            <p className="text-sm text-gray-500">Aktif jail kaydı bulunmuyor.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-left">
                    <th className="pb-3 text-gray-400 font-medium w-12">Profil</th>
                    <th className="pb-3 text-gray-400 font-medium">Kullanıcı</th>
                    <th className="pb-3 text-gray-400 font-medium">Sebep</th>
                    <th className="pb-3 text-gray-400 font-medium">Bitiş</th>
                  </tr>
                </thead>
                <tbody>
                  {jails.map((j, i) => (
                    <tr key={i} className="border-b border-white/5">
                      <td className="py-3">
                        {j.profile ? (
                          <img src={j.profile.avatar} alt="Avatar" className="w-8 h-8 rounded-full bg-white/10" />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-xs text-gray-500">?</div>
                        )}
                      </td>
                      <td className="py-3 text-white">
                        {j.profile ? (
                          <div className="flex flex-col">
                            <span className="font-medium">{j.profile.global_name || j.profile.username}</span>
                            <span className="text-xs text-gray-500 font-mono">@{j.profile.username}</span>
                          </div>
                        ) : (
                          <span className="font-mono text-xs">{j.user_id}</span>
                        )}
                      </td>
                      <td className="py-3 text-gray-300 max-w-[200px] truncate">{j.reason || 'Belirtilmemiş'}</td>
                      <td className="py-3 text-gray-500 text-xs">
                        {j.end_time ? new Date(j.end_time).toLocaleString('tr-TR') : 'Süresiz'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
