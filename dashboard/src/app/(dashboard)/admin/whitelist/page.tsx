'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/providers/ToastProvider';
import { secureFetch } from '@/lib/secureFetch';
import { ShieldCheck, Trash2, Plus } from 'lucide-react';

export default function AdminWhitelistPage() {
  const [whitelist, setWhitelist] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();
  
  const [newIp, setNewIp] = useState('');
  const [newReason, setNewReason] = useState('');

  const fetchWhitelist = async () => {
    try {
      const res = await secureFetch('/api/admin/ip-whitelist');
      if (!res.ok) throw new Error('Veriler alınamadı');
      const data = await res.json();
      setWhitelist(data.whitelist || []);
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWhitelist();
  }, []);

  const handleAddWhitelist = async (e) => {
    e.preventDefault();
    if (!newIp) return;
    setSaving(true);
    try {
      const res = await secureFetch('/api/admin/ip-whitelist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ipAddress: newIp,
          reason: newReason
        })
      });
      if (!res.ok) throw new Error('Ekleme başarısız');
      
      toast({ title: 'Başarılı', description: 'IP güvenli listeye eklendi', type: 'success' });
      setNewIp('');
      setNewReason('');
      fetchWhitelist();
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveWhitelist = async (ipAddress) => {
    if (!confirm(`${ipAddress} IP adresini güvenli listeden çıkarmak istediğinize emin misiniz?`)) return;
    try {
      const res = await secureFetch(`/api/admin/ip-whitelist?ipAddress=${encodeURIComponent(ipAddress)}`, {
        method: 'DELETE'
      });
      if (!res.ok) throw new Error('Kaldırma başarısız');
      
      toast({ title: 'Başarılı', description: 'IP güvenli listeden çıkarıldı', type: 'success' });
      fetchWhitelist();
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
          <ShieldCheck className="h-8 w-8 text-green-500" /> Güvenli Liste (Whitelist)
        </h1>
        <p className="text-sm text-gray-400 mt-2">Güvenlik duvarından (WAF) tamamen muaf tutulacak güvenilir IP adreslerini yönetin.</p>
      </div>

      <Card className="border-white/5 bg-white/[0.02]">
        <CardHeader>
          <CardTitle>Yeni IP Ekle</CardTitle>
          <CardDescription>Bot sahiplerinin veya güvenilir geliştiricilerin IP adreslerini ekleyin.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAddWhitelist} className="flex flex-col sm:flex-row gap-4 items-end">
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
              <label className="text-sm font-medium text-gray-400">Sebep / Açıklama</label>
              <Input 
                placeholder="Örn: Geliştirici Bilgisayarı" 
                value={newReason} 
                onChange={(e) => setNewReason(e.target.value)} 
              />
            </div>
            <Button type="submit" disabled={saving || !newIp} className="bg-green-500/20 text-green-400 hover:bg-green-500/30">
              {saving ? <Spinner size="sm" className="mr-2" /> : <Plus className="h-4 w-4 mr-2" />}
              Ekle
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="border-white/5 bg-white/[0.02]">
        <CardHeader>
          <CardTitle>Beyaz Liste ({whitelist.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {whitelist.length === 0 ? (
            <div className="text-center py-12 text-gray-500">Güvenli listede hiç IP bulunmuyor.</div>
          ) : (
            <div className="relative overflow-x-auto rounded-lg border border-white/5">
              <table className="w-full text-left text-sm text-gray-400">
                <thead className="bg-white/[0.02] text-xs uppercase text-gray-300">
                  <tr>
                    <th className="px-6 py-4">IP Adresi</th>
                    <th className="px-6 py-4">Açıklama</th>
                    <th className="px-6 py-4">Eklenme Tarihi</th>
                    <th className="px-6 py-4 text-right">İşlemler</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {whitelist.map((item) => (
                    <tr key={item.id} className="hover:bg-white/[0.02]">
                      <td className="px-6 py-4 font-mono text-white">{item.ip_address}</td>
                      <td className="px-6 py-4">{item.reason || '-'}</td>
                      <td className="px-6 py-4">
                        {new Intl.DateTimeFormat('tr-TR', { 
                          day: '2-digit', month: 'short', year: 'numeric', 
                          hour: '2-digit', minute: '2-digit' 
                        }).format(new Date(item.created_at))}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          className="text-gray-400 hover:text-white hover:bg-white/10"
                          onClick={() => handleRemoveWhitelist(item.ip_address)}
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
