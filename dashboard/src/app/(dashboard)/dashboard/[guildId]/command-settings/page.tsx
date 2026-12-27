'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Toggle } from '@/components/ui/Toggle';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/providers/ToastProvider';
import { Save, RotateCcw, ShieldAlert, Command, Search, X } from 'lucide-react';
import { secureFetch } from '@/lib/secureFetch';

export default function CommandSettingsPage() {
  const { guildId } = useParams();
  const { toast } = useToast();
  const [data, setData] = useState<any>(null);
  const [original, setOriginal] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // For individual command section
  const [selectedCommandId, setSelectedCommandId] = useState<any>(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await secureFetch(`/api/guilds/${guildId}/command-settings`);
        if (!res.ok) throw new Error('Failed');
        const d = await res.json();
        
        // Ensure all available commands exist in commandSettings array
        const cmdSettings = [...d.commandSettings];
        d.availableCommands.forEach(availCmd => {
          if (!cmdSettings.find(c => c.commandName === availCmd.id)) {
            cmdSettings.push({
              commandName: availCmd.id,
              enabled: true,
              allowedRoles: [], deniedRoles: [],
              allowedChannels: [], deniedChannels: []
            });
          }
        });
        
        d.commandSettings = cmdSettings;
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

  const hasChanges = JSON.stringify(data) !== JSON.stringify(original);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/command-settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bannedChannels: data.bannedChannels,
          commandSettings: data.commandSettings
        }),
      });
      if (!res.ok) throw new Error('Kayıt başarısız');
      setOriginal(JSON.parse(JSON.stringify(data)));
      toast({ title: 'Başarılı', description: 'Komut ayarları kaydedildi.', type: 'success' });
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="flex h-64 items-center justify-center"><Spinner size="lg" /></div>;

  // Helpers
  const selectedCommandSetting = data?.commandSettings?.find(c => c.commandName === selectedCommandId);
  const updateSelectedCommand = (field, value) => {
    setData(prev => {
      const newSettings = prev.commandSettings.map(c => 
        c.commandName === selectedCommandId ? { ...c, [field]: value } : c
      );
      return { ...prev, commandSettings: newSettings };
    });
  };

  const MultiSelect = ({ label, description, options, values, onChange, placeholder = "Seçiniz..." }) => {
    const toggle = (id) => {
      if (values.includes(id)) onChange(values.filter(v => v !== id));
      else onChange([...values, id]);
    };
    
    return (
      <div className="space-y-2 border border-white/5 rounded-lg p-4 bg-black">
        <label className="text-sm font-medium text-white">{label}</label>
        {description && <p className="text-xs text-gray-400 mb-2">{description}</p>}
        
        <div className="max-h-40 overflow-y-auto space-y-1 p-2 bg-black rounded-md border border-white/5">
          {options?.map(opt => (
            <label key={opt.id} className="flex items-center gap-2 p-1.5 hover:bg-white/5 rounded cursor-pointer">
              <input 
                type="checkbox" 
                checked={values.includes(opt.id)}
                onChange={() => toggle(opt.id)}
                className="rounded border-gray-600 bg-gray-700 text-primary focus:ring-primary focus:ring-offset-gray-900"
              />
              <span className="text-sm text-gray-300">{opt.name}</span>
            </label>
          ))}
          {options?.length === 0 && <p className="text-xs text-gray-500 italic p-2">Seçenek bulunamadı.</p>}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Komut Yönetimi</h1>
          <p className="text-gray-400">Komutların hangi kanallarda ve kimler tarafından kullanılabileceğini yönetin.</p>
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

      {/* Global Banned Channels */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-red-400" />
            Genel Yasaklı Kanallar
          </CardTitle>
          <CardDescription>
            Belirtilen kanallarda botun <b>tüm komutlarının</b> kullanılmasını yasaklar.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between p-4 bg-black rounded-lg border border-white/5">
            <div>
              <p className="text-sm font-medium text-white">Yasaklı Kanallar Sistemi</p>
              <p className="text-xs text-gray-400">Sistemi aktif ettiğinizde seçili kanallarda hiçbir komut çalışmaz.</p>
            </div>
            <Toggle
              checked={!!data?.bannedChannels?.enabled}
              onChange={(val) => setData(prev => ({
                ...prev,
                bannedChannels: { ...prev.bannedChannels, enabled: val }
              }))}
            />
          </div>

          {data?.bannedChannels?.enabled && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <MultiSelect
                label="Yasaklanacak Kanallar"
                description="Bu kanallarda komut kullanılamaz."
                options={data?.channels?.map(c => ({ id: c.id, name: `#${c.name}` }))}
                values={data?.bannedChannels?.channelIds || []}
                onChange={(vals) => setData(prev => ({
                  ...prev, bannedChannels: { ...prev.bannedChannels, channelIds: vals }
                }))}
              />
              
              <MultiSelect
                label="Muaf Roller"
                description="Yasaklı kanallarda bile komut kullanabilen ayrıcalıklı roller."
                options={data?.roles?.map(r => ({ id: r.id, name: r.name }))}
                values={data?.bannedChannels?.exemptRoles || []}
                onChange={(vals) => setData(prev => ({
                  ...prev, bannedChannels: { ...prev.bannedChannels, exemptRoles: vals }
                }))}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Individual Command Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Command className="h-5 w-5 text-primary" />
            Tekil Komut Ayarları (Eğlence vs.)
          </CardTitle>
          <CardDescription>
            Eğlence, ekonomi ve oyun komutlarını tek tek açıp kapatın veya kanallarını kısıtlayın.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Command Selector */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-300">Ayarlanacak Komutu Seçin</label>
            <select
              value={selectedCommandId || ''}
              onChange={(e) => setSelectedCommandId(e.target.value)}
              className="w-full rounded-md border border-white/10 bg-black px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="" disabled className="bg-gray-900">-- Komut Seçiniz --</option>
              {data?.availableCommands?.reduce((acc, cmd) => {
                if (!acc[cmd.category]) acc[cmd.category] = [];
                acc[cmd.category].push(cmd);
                return acc;
              }, {}) && Object.entries(data.availableCommands.reduce((acc, cmd) => {
                if (!acc[cmd.category]) acc[cmd.category] = [];
                acc[cmd.category].push(cmd);
                return acc;
              }, {})).map(([category, cmds]: [string, any]) => (
                <optgroup key={category} label={category} className="bg-gray-900 text-gray-400 font-semibold">
                  {cmds.map(cmd => (
                    <option key={cmd.id} value={cmd.id} className="text-white font-normal">
                      /{cmd.id} - {cmd.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          {/* Selected Command Editor */}
          {selectedCommandSetting && (
            <div className="p-4 border border-white/10 rounded-lg bg-black space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-white/5">
                <div>
                  <h3 className="text-lg font-medium text-white flex items-center gap-2">
                    /{selectedCommandSetting.commandName}
                  </h3>
                  <p className="text-sm text-gray-400">Bu komutun kullanım durumunu ayarlayın.</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-white">Komut Aktif mi?</span>
                  <Toggle
                    checked={selectedCommandSetting.enabled}
                    onChange={(val) => updateSelectedCommand('enabled', val)}
                  />
                </div>
              </div>

              {selectedCommandSetting.enabled && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Channels */}
                  <div className="space-y-4">
                    <h4 className="text-sm font-medium text-gray-300 border-b border-white/5 pb-1">Kanal Kısıtlamaları</h4>
                    <MultiSelect
                      label="Sadece İzin Verilen Kanallar"
                      description="Seçilirse, komut SADECE bu kanallarda çalışır."
                      options={data?.channels?.map(c => ({ id: c.id, name: `#${c.name}` }))}
                      values={selectedCommandSetting.allowedChannels}
                      onChange={(vals) => updateSelectedCommand('allowedChannels', vals)}
                    />
                    <MultiSelect
                      label="Yasaklı Kanallar"
                      description="Komut bu kanallarda ÇALIŞMAZ."
                      options={data?.channels?.map(c => ({ id: c.id, name: `#${c.name}` }))}
                      values={selectedCommandSetting.deniedChannels}
                      onChange={(vals) => updateSelectedCommand('deniedChannels', vals)}
                    />
                  </div>

                  {/* Roles */}
                  <div className="space-y-4">
                    <h4 className="text-sm font-medium text-gray-300 border-b border-white/5 pb-1">Rol Kısıtlamaları</h4>
                    <MultiSelect
                      label="Sadece İzin Verilen Roller"
                      description="Seçilirse, SADECE bu role sahip olanlar kullanabilir."
                      options={data?.roles?.map(r => ({ id: r.id, name: r.name }))}
                      values={selectedCommandSetting.allowedRoles}
                      onChange={(vals) => updateSelectedCommand('allowedRoles', vals)}
                    />
                    <MultiSelect
                      label="Yasaklı Roller"
                      description="Bu role sahip olanlar komutu KULLANAMAZ."
                      options={data?.roles?.map(r => ({ id: r.id, name: r.name }))}
                      values={selectedCommandSetting.deniedRoles}
                      onChange={(vals) => updateSelectedCommand('deniedRoles', vals)}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

    </div>
  );
}
