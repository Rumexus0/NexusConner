'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Spinner } from '@/components/ui/Spinner';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/providers/ToastProvider';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { secureFetch } from '@/lib/secureFetch';
import { Ban, Search, UserMinus, ShieldAlert, AlertTriangle, Shield, History } from 'lucide-react';

export default function BansPage() {
  const { guildId } = useParams();
  const { toast } = useToast();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<any>({});
  const [search, setSearch] = useState('');
  const [prefix, setPrefix] = useState('.');
  const [permissionLevel, setPermissionLevel] = useState(0);
  const [members, setMembers] = useState<any[]>([]);
  
  const [newBanId, setNewBanId] = useState('');
  const [newBanReason, setNewBanReason] = useState('');
  const [useManualId, setUseManualId] = useState(false);
  
  // Ban Affı Modal
  const [affiModalOpen, setAffiModalOpen] = useState(false);
  const [affiLoading, setAffiLoading] = useState(false);

  const fetchData = async () => {
    try {
      const [res, memRes] = await Promise.all([
        secureFetch(`/api/guilds/${guildId}/bans`),
        secureFetch(`/api/guilds/${guildId}/members`)
      ]);
      if (!res.ok) throw new Error('Ban listesi yüklenemedi');
      const json = await res.json();
      const memJson = memRes.ok ? await memRes.json() : [];
      
      setData(json);
      setMembers(memJson);
      setPrefix(json.prefix || '.');
      setPermissionLevel(json.permissionLevel || 0);
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, [guildId]);

  const handleAction = async (action, userId, reason = '') => {
    setActionLoading(prev => ({ ...prev, [userId + action]: true }));
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/bans`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, userId, reason })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'İşlem başarısız');
      
      toast({ title: 'Başarılı', description: 'İşlem tamamlandı', type: 'success' });
      if (action === 'ban') {
        setNewBanId('');
        setNewBanReason('');
      }
      await fetchData();
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setActionLoading(prev => ({ ...prev, [userId + action]: false }));
    }
  };

  const handleBanAffi = async () => {
    setAffiLoading(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/bans`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'ban_affi' })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Ban affı başarısız');
      
      toast({ title: 'Başarılı', description: `${json.unbannedCount || 0} kullanıcının banı kaldırıldı (İnfazlılar hariç).`, type: 'success' });
      setAffiModalOpen(false);
      await fetchData();
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setAffiLoading(false);
    }
  };

  if (loading) return <div className="flex items-center justify-center min-h-[60vh]"><Spinner size="lg" /></div>;

  const bans = data?.bans || [];
  const infazlar = data?.infazlar || [];
  const filteredBans = bans.filter(b => b.user.username.toLowerCase().includes(search.toLowerCase()) || b.user.id.includes(search));
  const isAdmin = permissionLevel >= 2;
  const nonInfazBanCount = bans.filter(b => !infazlar.some(i => i.user_id === b.user.id)).length;

  const memberOptions = members.map(m => ({
    value: m.id,
    label: m.global_name ? `${m.global_name} (@${m.username})` : `@${m.username}`,
    avatar: m.avatar
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2"><Ban className="h-6 w-6 text-red-500" /> Yasaklılar ve İnfaz</h1>
          <p className="text-gray-400 mt-1">Sunucudan yasaklananları ve infaz edilenleri yönetin</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/dashboard/${guildId}/ban-history`}>
            <Button variant="outline" className="border-white/10 text-gray-300 hover:bg-white/5">
              <History className="w-4 h-4 mr-2 text-violet-400" /> Ban Geçmişi & Sicil
            </Button>
          </Link>
          {isAdmin && bans.length > 0 && (
            <Button
              variant="outline"
              className="border-yellow-500/30 text-yellow-400 hover:bg-yellow-500/10"
              onClick={() => setAffiModalOpen(true)}
            >
              <Shield className="w-4 h-4 mr-2" /> Ban Affı
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card className="border-white/5 bg-white/[0.02]">
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-lg">Yasaklı Listesi ({bans.length})</CardTitle>
                <CardDescription>Sunucudan banlanan tüm kullanıcılar</CardDescription>
              </div>
              <div className="relative w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                <Input placeholder="Ara..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 h-9" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {filteredBans.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">Yasaklı kullanıcı bulunamadı.</div>
                ) : (
                  filteredBans.map(ban => {
                    const isInfazli = infazlar.some(i => i.user_id === ban.user.id);
                    const isNumericId = ban.user?.id && /^\d+$/.test(String(ban.user.id));
                    const defaultIndex = isNumericId ? Number(BigInt(ban.user.id) % 5n) : 0;
                    const avatarUrl = ban.user?.avatar 
                      ? `https://cdn.discordapp.com/avatars/${ban.user.id}/${ban.user.avatar}.png` 
                      : `https://cdn.discordapp.com/embed/avatars/${defaultIndex}.png`;

                    return (
                      <div key={ban.user.id} className="flex items-center justify-between p-3 rounded-lg bg-white/[0.03] border border-white/5 hover:bg-white/[0.05] transition-colors">
                        <div className="flex items-center gap-3">
                          <img 
                            src={avatarUrl} 
                            onError={(e: any) => { e.target.onerror = null; e.target.src = 'https://cdn.discordapp.com/embed/avatars/0.png'; }} 
                            className="w-10 h-10 rounded-full border border-white/10 shrink-0" 
                            alt="avatar" 
                          />
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-semibold text-white">
                                {ban.user.global_name ? `${ban.user.global_name} (@${ban.user.username})` : `@${ban.user.username}`}
                              </span>
                              <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-white/5 text-gray-400 border border-white/5">
                                ID: {ban.user.id}
                              </span>
                              {isInfazli && <Badge variant="destructive" className="bg-red-500/10 text-red-400 border-red-500/20 text-[10px]">İnfazlı</Badge>}
                            </div>
                            <div className="text-xs text-gray-400 line-clamp-1 mt-0.5">{ban.reason || 'Sebep belirtilmemiş'}</div>
                          </div>
                        </div>
                        <div>
                          {isInfazli ? (
                            isAdmin ? (
                              <Button 
                                variant="outline" 
                                size="sm" 
                                className="h-8 text-xs border-red-500/20 text-red-400 hover:bg-red-500/10"
                                disabled={actionLoading[ban.user.id + 'remove_infaz']}
                                onClick={() => handleAction('remove_infaz', ban.user.id)}
                              >
                                <ShieldAlert className="w-3.5 h-3.5 mr-1" /> İnfazı Kaldır
                              </Button>
                            ) : (
                              <Badge variant="destructive" className="bg-red-500/10 text-red-400 text-[10px]">
                                Sadece Yönetici
                              </Badge>
                            )
                          ) : (
                            <Button 
                              variant="outline" 
                              size="sm" 
                              className="h-8 text-xs border-white/10 hover:bg-white/5"
                              disabled={actionLoading[ban.user.id + 'unban']}
                              onClick={() => handleAction('unban', ban.user.id)}
                            >
                              <UserMinus className="w-3.5 h-3.5 mr-1" /> Banı Aç
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="border-white/5 bg-white/[0.02]">
            <CardHeader>
              <CardTitle className="text-lg">Kullanıcı Yasakla</CardTitle>
              <CardDescription>ID üzerinden sunucuya girmesini engelleyin</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-gray-400">
                    {useManualId ? 'Discord Kullanıcı ID' : 'Sunucu Üyesi Seçin'}
                  </label>
                  <button 
                    type="button" 
                    className="text-[11px] text-violet-400 hover:underline cursor-pointer"
                    onClick={() => { setUseManualId(!useManualId); setNewBanId(''); }}
                  >
                    {useManualId ? 'Listeden Seç' : 'Manuel ID Gir'}
                  </button>
                </div>
                {useManualId ? (
                  <Input 
                    placeholder="Discord ID (Örn: 123456789012345678)" 
                    value={newBanId} 
                    onChange={e => setNewBanId(e.target.value)} 
                  />
                ) : (
                  <SearchableSelect 
                    options={memberOptions}
                    value={newBanId}
                    onChange={setNewBanId}
                    placeholder="Kullanıcı ara..."
                  />
                )}
              </div>
              <div className="space-y-2">
                <label className="text-xs font-medium text-gray-400">Sebep (İsteğe Bağlı)</label>
                <Input placeholder="Yasaklama sebebi..." value={newBanReason} onChange={e => setNewBanReason(e.target.value)} />
              </div>
              <Button 
                className="w-full bg-red-500/10 text-red-400 hover:bg-red-500/20 border border-red-500/20"
                disabled={!newBanId || actionLoading[newBanId + 'ban']}
                onClick={() => handleAction('ban', newBanId, newBanReason)}
              >
                {actionLoading[newBanId + 'ban'] ? <Spinner size="sm" className="mr-2" /> : <Ban className="w-4 h-4 mr-2" />}
                Yasakla
              </Button>
            </CardContent>
          </Card>

          <Card className="border-red-500/20 bg-red-500/[0.02]">
            <CardContent className="p-4 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              <div className="text-sm text-gray-400">
                <strong className="text-red-400 block mb-1">İnfaz Sistemi Nedir?</strong>
                İnfaz edilen kullanıcılar (`{prefix}infaz` komutu) banları açılsa dahi sunucuya katılamazlar. İnfazlı bir kullanıcının banını açmak için önce "İnfazı Kaldır" butonunu kullanmalısınız. <strong className="text-yellow-400">Bu işlemi sadece yöneticiler yapabilir.</strong>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Ban Affı Modal */}
      <Modal
        isOpen={affiModalOpen}
        onClose={() => setAffiModalOpen(false)}
        title="⚖️ Ban Affı"
        footer={
          <>
            <Button variant="outline" onClick={() => setAffiModalOpen(false)}>İptal</Button>
            <Button 
              className="bg-yellow-500/20 text-yellow-400 hover:bg-yellow-500/30 border border-yellow-500/30"
              onClick={handleBanAffi}
              isLoading={affiLoading}
            >
              <Shield className="w-4 h-4 mr-2" /> Affı Uygula
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-gray-300">
            Bu işlem sunucudaki <strong className="text-white">{nonInfazBanCount}</strong> banlı kullanıcının banını kaldıracaktır.
          </p>
          <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-sm text-red-400">
            <strong>⚠️ Dikkat:</strong> İnfazlı kullanıcılar ({infazlar.length} kişi) bu işlemden etkilenmez. Bu işlem geri alınamaz!
          </div>
        </div>
      </Modal>
    </div>
  );
}
