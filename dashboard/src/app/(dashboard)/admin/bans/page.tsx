'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/providers/ToastProvider';
import { secureFetch } from '@/lib/secureFetch';
import { Ban, Trash2, Plus, Clock, ShieldAlert } from 'lucide-react';

export default function AdminBansPage() {
  const [bans, setBans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();
  
  const [newIp, setNewIp] = useState('');
  const [newReason, setNewReason] = useState('');
  const [banType, setBanType] = useState('permanent'); // permanent, temp

  const fetchBans = async () => {
    try {
      const res = await secureFetch('/api/admin/ip-bans');
      if (!res.ok) throw new Error('Veriler alınamadı');
      const data = await res.json();
      setBans(data.bans || []);
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBans();
  }, []);

  const handleAddBan = async (e) => {
    e.preventDefault();
    if (!newIp) return;
    setSaving(true);
    try {
      const res = await secureFetch('/api/admin/ip-bans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ipAddress: newIp,
          reason: newReason,
          banType,
          durationMs: banType === 'temp' ? 24 * 60 * 60 * 1000 : null // Default 24h for temp
        })
      });
      if (!res.ok) throw new Error('Ban atılamadı');
      
      toast({ title: 'Başarılı', description: 'IP başarıyla banlandı', type: 'success' });
      setNewIp('');
      setNewReason('');
      fetchBans();
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveBan = async (ipAddress) => {
    if (!confirm(`${ipAddress} IP adresinin yasağını kaldırmak istediğinize emin misiniz?`)) return;
    try {
      const res = await secureFetch(`/api/admin/ip-bans?ipAddress=${encodeURIComponent(ipAddress)}`, {
        method: 'DELETE'
      });
      if (!res.ok) throw new Error('Yasak kaldırılamadı');
      
      toast({ title: 'Başarılı', description: 'Yasak kaldırıldı', type: 'success' });
      fetchBans();
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    }
  };

  if (loading) {
    return <div className="flex h-[60vh] items-center justify-center"><Spinner size="lg" /></div>;
  }

  return (
    <div className="space-y-8 animate-fadeIn">
      <div>
        <h1 className="text-3xl font-bold text-white tracking-tight flex items-center gap-3">
          <ShieldAlert className="h-8 w-8 text-red-500" /> Ban Yönetimi
        </h1>
        <p className="text-sm text-gray-400 mt-2">Sistemden uzaklaştırılan tüm IP adreslerini yönetin.</p>
      </div>

      <Card className="border-white/5 bg-white/[0.02]">
        <CardHeader>
          <CardTitle>Manuel IP Ban</CardTitle>
          <CardDescription>Belirli bir IP adresini sistemden manuel olarak uzaklaştırın.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAddBan} className="flex flex-col sm:flex-row gap-4 items-end">
            <div className="flex-1 space-y-2">
              <label className="text-sm font-medium text-gray-400">IP Adresi</label>
              <Input 
                placeholder="Örn: 192.168.1.1" 
                value={newIp} 
                onChange={(e) => setNewIp(e.target.value)} 
                required
              />
            </div>
            <div className="flex-1 space-y-2">
              <label className="text-sm font-medium text-gray-400">Sebep</label>
              <Input 
                placeholder="Manuel yasaklama" 
                value={newReason} 
                onChange={(e) => setNewReason(e.target.value)} 
              />
            </div>
            <div className="w-48 space-y-2">
              <label className="text-sm font-medium text-gray-400">Ban Türü</label>
              <select
                value={banType}
                onChange={(e) => setBanType(e.target.value)}
                className="w-full rounded-md border border-white/10 bg-black/40 px-3 py-2 text-sm text-white outline-none focus:border-primary/50"
              >
                <option value="permanent">Kalıcı (Sınırsız)</option>
                <option value="temp">Geçici (24 Saat)</option>
              </select>
            </div>
            <Button type="submit" disabled={saving || !newIp} className="bg-red-500/20 text-red-400 hover:bg-red-500/30">
              {saving ? <Spinner size="sm" className="mr-2" /> : <Plus className="h-4 w-4 mr-2" />}
              Banla
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="border-white/5 bg-white/[0.02]">
        <CardHeader>
          <CardTitle>Aktif Yasaklamalar ({bans.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {bans.length === 0 ? (
            <div className="text-center py-12 text-gray-500">Hiç banlı IP bulunmuyor.</div>
          ) : (
            <div className="relative overflow-x-auto rounded-lg border border-white/5">
              <table className="w-full text-left text-sm text-gray-400">
                <thead className="bg-white/[0.02] text-xs uppercase text-gray-300">
                  <tr>
                    <th className="px-6 py-4">IP Adresi</th>
                    <th className="px-6 py-4">Sebep</th>
                    <th className="px-6 py-4">Tür</th>
                    <th className="px-6 py-4">Banlanma Tarihi</th>
                    <th className="px-6 py-4 text-right">İşlemler</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {bans.map((ban) => (
                    <tr key={ban.id} className="hover:bg-white/[0.02]">
                      <td className="px-6 py-4 font-mono text-white">{ban.ip_address}</td>
                      <td className="px-6 py-4">{ban.reason || '-'}</td>
                      <td className="px-6 py-4">
                        <span className={`px-2 py-1 rounded text-xs font-medium ${ban.ban_type === 'permanent' ? 'bg-red-500/20 text-red-400' : 'bg-yellow-500/20 text-yellow-400'}`}>
                          {ban.ban_type === 'permanent' ? 'Kalıcı' : 'Geçici'}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        {new Intl.DateTimeFormat('tr-TR', { 
                          day: '2-digit', month: 'short', year: 'numeric', 
                          hour: '2-digit', minute: '2-digit' 
                        }).format(new Date(ban.banned_at))}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          className="text-gray-400 hover:text-white hover:bg-white/10"
                          onClick={() => handleRemoveBan(ban.ip_address)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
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
