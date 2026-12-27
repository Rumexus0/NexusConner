'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Spinner } from '@/components/ui/Spinner';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/providers/ToastProvider';
import { Gift, Clock, Trash2, XCircle, Users, CheckCircle2, Search, ChevronLeft, ChevronRight, Edit } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { CreateGiveawayModal } from './CreateGiveawayModal';
import { EditGiveawayModal } from './EditGiveawayModal';
import { secureFetch } from '@/lib/secureFetch';

// Timer hook
function useCountdown(endTime) {
  const [timeLeft, setTimeLeft] = useState(endTime - Date.now());

  useEffect(() => {
    if (timeLeft <= 0) return;
    const interval = setInterval(() => {
      setTimeLeft(endTime - Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [endTime, timeLeft]);

  if (timeLeft <= 0) return 'Süresi Doldu';

  const d = Math.floor(timeLeft / (1000 * 60 * 60 * 24));
  const h = Math.floor((timeLeft % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const m = Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60));
  const s = Math.floor((timeLeft % (1000 * 60)) / 1000);

  if (d > 0) return `${d}g ${h}s ${m}d`;
  if (h > 0) return `${h}s ${m}d ${s}sn`;
  return `${m}d ${s}sn`;
}

export default function GiveawaysPage() {
  const params = useParams();
  const guildId = params.guildId;
  const { toast } = useToast();
  
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  
  // Modals
  const [participantsModal, setParticipantsModal] = useState<any>(null);
  const [participantsLoading, setParticipantsLoading] = useState(false);
  const [participantsData, setParticipantsData] = useState<any[]>([]);
  
  const [cancelModal, setCancelModal] = useState<any>(null);
  const [canceling, setCanceling] = useState(false);
  
  const [deleteModal, setDeleteModal] = useState<any>(null);
  const [deleting, setDeleting] = useState(false);
  
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState<any>(null);
  
  const [endModal, setEndModal] = useState<any>(null);
  const [ending, setEnding] = useState(false);
  
  const [rerollModal, setRerollModal] = useState<any>(null);
  const [rerolling, setRerolling] = useState(false);

  const fetchData = async (p = 1) => {
    try {
      setLoading(true);
      const res = await secureFetch(`/api/guilds/${guildId}/giveaways?page=${p}&limit=10`);
      if (!res.ok) throw new Error('Failed to fetch giveaways');
      const json = await res.json();
      setData(json);
      setPage(p);
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, [guildId]);

  const handleCancelGiveaway = async () => {
    if (!cancelModal) return;
    setCanceling(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/giveaways/${cancelModal.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'cancel' }),
      });
      if (!res.ok) throw new Error('Failed to cancel giveaway');
      toast({ title: 'Başarılı', description: 'Çekiliş iptal edildi.', type: 'success' });
      setCancelModal(null);
      fetchData(page);
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setCanceling(false);
    }
  };

  const handleDeleteGiveaway = async () => {
    if (!deleteModal) return;
    setDeleting(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/giveaways?giveawayId=${deleteModal.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete giveaway');
      toast({ title: 'Başarılı', description: 'Çekiliş silindi.', type: 'success' });
      setDeleteModal(null);
      fetchData(page);
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  const handleEndGiveaway = async () => {
    if (!endModal) return;
    setEnding(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/giveaways/${endModal.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'end' }),
      });
      if (!res.ok) throw new Error('Failed to end giveaway');
      toast({ title: 'Başarılı', description: 'Çekiliş başarıyla sonlandırıldı ve kazanan(lar) belirlendi.', type: 'success' });
      setEndModal(null);
      fetchData(page);
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setEnding(false);
    }
  };

  const handleRerollGiveaway = async () => {
    if (!rerollModal) return;
    setRerolling(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/giveaways/${rerollModal.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reroll', winnerCount: rerollModal.winner_count }),
      });
      if (!res.ok) throw new Error('Failed to reroll giveaway');
      toast({ title: 'Başarılı', description: 'Yeni kazanan(lar) başarıyla seçildi.', type: 'success' });
      setRerollModal(null);
      fetchData(page);
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setRerolling(false);
    }
  };

  const loadParticipants = async (giveaway) => {
    setParticipantsModal(giveaway);
    setParticipantsLoading(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/giveaways/${giveaway.id}`);
      if (!res.ok) throw new Error('Failed to fetch participants');
      const json = await res.json();
      setParticipantsData(json.entries || []);
    } catch (err) {
      toast({ title: 'Hata', description: 'Katılımcılar yüklenemedi.', type: 'error' });
      setParticipantsModal(null);
    } finally {
      setParticipantsLoading(false);
    }
  };

  const handleRemoveParticipant = async (userId) => {
    if (!participantsModal) return;
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/giveaways/${participantsModal.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'remove_participant', userId }),
      });
      if (!res.ok) throw new Error('Katılımcı kaldırılamadı');
      
      toast({ title: 'Başarılı', description: 'Katılımcı çıkarıldı.', type: 'success' });
      // Update local state directly
      setParticipantsData(prev => prev.filter(p => p.user_id !== userId));
      setParticipantsModal(prev => ({ ...prev, entry_count: prev.entry_count - 1 }));
      fetchData(page);
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    }
  };

  const filteredEnded = data?.ended?.filter(gw => 
    gw.prize.toLowerCase().includes(search.toLowerCase())
  ) || [];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Gift className="h-6 w-6 text-primary" />
            Çekiliş Yönetimi
          </h1>
          <p className="text-gray-400 mt-1">Sunucudaki aktif ve bitmiş çekilişleri yönetin.</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="hover:border-primary/50 transition-colors">
          <CardContent className="p-6">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-sm text-gray-400">Toplam Çekiliş</p>
                <p className="mt-2 text-3xl font-bold text-white">{data?.stats?.total || 0}</p>
              </div>
              <div className="p-3 bg-primary/10 rounded-xl">
                <Gift className="h-5 w-5 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card className="hover:border-green-500/50 transition-colors">
          <CardContent className="p-6">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-sm text-gray-400">Aktif Çekilişler</p>
                <p className="mt-2 text-3xl font-bold text-white">{data?.stats?.active || 0}</p>
              </div>
              <div className="p-3 bg-green-500/10 rounded-xl">
                <Clock className="h-5 w-5 text-green-400" />
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card className="hover:border-blue-500/50 transition-colors">
          <CardContent className="p-6">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-sm text-gray-400">Biten Çekilişler</p>
                <p className="mt-2 text-3xl font-bold text-white">{data?.stats?.ended || 0}</p>
              </div>
              <div className="p-3 bg-blue-500/10 rounded-xl">
                <CheckCircle2 className="h-5 w-5 text-blue-400" />
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card className="hover:border-yellow-500/50 transition-colors">
          <CardContent className="p-6">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-sm text-gray-400">Toplam Katılım</p>
                <p className="mt-2 text-3xl font-bold text-white">{data?.stats?.totalEntries || 0}</p>
              </div>
              <div className="p-3 bg-yellow-500/10 rounded-xl">
                <Users className="h-5 w-5 text-yellow-400" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {loading && !data ? (
        <div className="flex h-40 items-center justify-center">
          <Spinner size="lg" />
        </div>
      ) : (
        <>
          {/* Active Giveaways */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                <span className="relative flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
                </span>
                Aktif Çekilişler
              </h2>
              <Button variant="primary" size="sm" onClick={() => setCreateModalOpen(true)}>
                <Gift className="mr-2 h-4 w-4" />
                Yeni Çekiliş Başlat
              </Button>
            </div>
            
            {data?.active?.length === 0 ? (
              <Card className="border-dashed border-white/10 bg-transparent">
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <Gift className="h-10 w-10 text-gray-500 mb-4" />
                  <p className="text-gray-400">Şu anda aktif çekiliş bulunmuyor.</p>
                  <Button variant="secondary" className="mt-4" onClick={() => setCreateModalOpen(true)}>
                    İlk Çekilişi Başlat
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {data?.active?.map(gw => (
                  <ActiveGiveawayCard 
                    key={gw.id} 
                    giveaway={gw} 
                    onEdit={() => setEditModalOpen(gw)}
                    onEnd={() => setEndModal(gw)}
                    onCancel={() => setCancelModal(gw)}
                    onViewParticipants={() => loadParticipants(gw)}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Ended Giveaways Table */}
          <Card className="mt-8">
            <CardHeader>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-gray-400" />
                    Biten Çekilişler
                  </CardTitle>
                </div>
                <div className="relative max-w-xs">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Ödül ara..."
                    className="pl-9 bg-white/5 border-white/10"
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {filteredEnded.length === 0 ? (
                <p className="text-center text-sm text-gray-500 py-8">Çekiliş bulunamadı.</p>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-white/10 text-left">
                          <th className="pb-3 text-gray-400 font-medium">Ödül</th>
                          <th className="pb-3 text-gray-400 font-medium">Katılımcı</th>
                          <th className="pb-3 text-gray-400 font-medium">Kazananlar</th>
                          <th className="pb-3 text-gray-400 font-medium">Bitiş Tarihi</th>
                          <th className="pb-3 text-gray-400 font-medium text-right">İşlemler</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredEnded.map((gw) => (
                          <tr key={gw.id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                            <td className="py-3">
                              <span className="font-medium text-white">{gw.prize}</span>
                              {gw.cancelled === 1 && <Badge variant="error" className="ml-2 text-[10px] h-4">İPTAL EDİLDİ</Badge>}
                            </td>
                            <td className="py-3">
                              <Badge variant="secondary" className="font-mono">
                                <Users className="h-3 w-3 mr-1 inline" />
                                {gw.entry_count}
                              </Badge>
                            </td>
                            <td className="py-3">
                              {gw.winners && gw.winners.length > 0 ? (
                                <div className="flex flex-wrap gap-1">
                                  {gw.winners.map(wId => (
                                    <Badge key={wId} variant="success" className="font-mono text-[10px]">
                                      {wId}
                                    </Badge>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-gray-500 italic">Yok</span>
                              )}
                            </td>
                            <td className="py-3 text-gray-400">
                              {new Date(gw.end_time).toLocaleDateString('tr-TR', { 
                                day: '2-digit', month: 'short', year: 'numeric',
                                hour: '2-digit', minute: '2-digit'
                              })}
                            </td>
                            <td className="py-3 text-right">
                              <div className="flex justify-end gap-2">
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => loadParticipants(gw)}
                                  title="Katılımcılar"
                                >
                                  <Users className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="border-green-500/30 text-green-400 hover:bg-green-500/10 hover:text-green-300"
                                  onClick={() => setRerollModal(gw)}
                                  title="Yeniden Çek"
                                >
                                  <Gift className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="destructive"
                                  size="sm"
                                  onClick={() => setDeleteModal(gw)}
                                  title="Sil"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination */}
                  <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4">
                    <p className="text-sm text-gray-500">
                      Toplam {data?.totalCount || 0} biten çekiliş
                    </p>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={page <= 1}
                        onClick={() => fetchData(page - 1)}
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={page >= (data?.totalPages || 1)}
                        onClick={() => fetchData(page + 1)}
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* Cancel Modal */}
      <Modal
        isOpen={!!cancelModal}
        onClose={() => setCancelModal(null)}
        title="Çekilişi İptal Et"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCancelModal(null)}>Vazgeç</Button>
            <Button variant="destructive" onClick={handleCancelGiveaway} isLoading={canceling}>
              Evet, İptal Et
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="p-4 rounded-md bg-yellow-500/10 border border-yellow-500/20 text-yellow-200 text-sm">
            Bu çekilişi iptal etmek istediğinize emin misiniz? Çekiliş sonlandırılacak ve kimse kazanamayacak.
          </div>
          <p className="text-sm font-medium text-white break-all">Ödül: {cancelModal?.prize}</p>
        </div>
      </Modal>

      {/* Delete Modal */}
      <Modal
        isOpen={!!deleteModal}
        onClose={() => setDeleteModal(null)}
        title="Çekilişi Sil"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteModal(null)}>Vazgeç</Button>
            <Button variant="destructive" onClick={handleDeleteGiveaway} isLoading={deleting}>
              Kalıcı Olarak Sil
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="p-4 rounded-md bg-red-500/10 border border-red-500/20 text-red-200 text-sm">
            Bu çekilişi ve tüm katılım geçmişini silmek istediğinize emin misiniz? Bu işlem geri alınamaz.
          </div>
          <p className="text-sm font-medium text-white break-all">Ödül: {deleteModal?.prize}</p>
        </div>
      </Modal>

      {/* End Modal */}
      <Modal
        isOpen={!!endModal}
        onClose={() => setEndModal(null)}
        title="Çekilişi Erken Bitir"
        footer={
          <>
            <Button variant="ghost" onClick={() => setEndModal(null)}>Vazgeç</Button>
            <Button variant="primary" onClick={handleEndGiveaway} isLoading={ending}>
              Hemen Bitir
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="p-4 rounded-md bg-blue-500/10 border border-blue-500/20 text-blue-200 text-sm">
            Bu çekilişi süresini beklemeden hemen bitirmek istediğinize emin misiniz? Kazanan(lar) anında seçilip duyurulacaktır.
          </div>
          <p className="text-sm font-medium text-white break-all">Ödül: {endModal?.prize}</p>
        </div>
      </Modal>

      {/* Reroll Modal */}
      <Modal
        isOpen={!!rerollModal}
        onClose={() => setRerollModal(null)}
        title="Yeniden Kazanan Seç (Reroll)"
        footer={
          <>
            <Button variant="ghost" onClick={() => setRerollModal(null)}>Vazgeç</Button>
            <Button variant="primary" onClick={handleRerollGiveaway} isLoading={rerolling}>
              Yeniden Seç
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="p-4 rounded-md bg-green-500/10 border border-green-500/20 text-green-200 text-sm">
            Mevcut kazananların yerine yeni kazanan(lar) seçeceksiniz. Önceki kazananlar listeden silinmeyecek fakat bu eylemle Discord üzerinde yeni bir kazanan anonsu yapılacaktır.
          </div>
          <p className="text-sm font-medium text-white break-all">Ödül: {rerollModal?.prize}</p>
          <div>
            <label className="text-sm font-medium text-gray-300 mb-1.5 block">Seçilecek Kazanan Sayısı</label>
            <Input 
              type="number" 
              min="1" 
              max="50" 
              value={rerollModal?.winner_count || 1} 
              onChange={(e) => setRerollModal({...rerollModal, winner_count: parseInt(e.target.value) || 1})} 
            />
          </div>
        </div>
      </Modal>

      {/* Participants Modal */}
      <Modal
        isOpen={!!participantsModal}
        onClose={() => setParticipantsModal(null)}
        title="Katılımcı Listesi"
        maxWidth="max-w-2xl"
      >
        <div className="space-y-4">
          <div className="flex justify-between items-center pb-2 border-b border-white/10">
            <h3 className="font-medium text-white truncate max-w-[70%]">{participantsModal?.prize}</h3>
            <Badge variant="primary">{participantsModal?.entry_count} Katılım</Badge>
          </div>
          
          <div className="max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
            {participantsLoading ? (
              <div className="flex justify-center py-8">
                <Spinner />
              </div>
            ) : participantsData.length === 0 ? (
              <p className="text-center text-sm text-gray-500 py-8">Henüz katılımcı yok.</p>
            ) : (
              <div className="space-y-2">
                {participantsData.map((p, i) => (
                  <div key={p.id} className="flex items-center justify-between p-3 rounded-lg bg-white/5 border border-white/5">
                    <div className="flex items-center gap-3">
                      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-black flex items-center justify-center font-medium text-xs text-gray-400">
                        {p.profile?.avatar ? (
                          <img src={p.profile.avatar} alt="" className="w-full h-full rounded-full" />
                        ) : i + 1}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-white">
                          {p.profile ? (p.profile.global_name || p.profile.username) : p.user_id}
                        </p>
                        {p.profile && <p className="text-xs text-gray-500">@{p.profile.username}</p>}
                      </div>
                    </div>
                    <div className="flex items-center gap-4 text-right">
                      <div>
                        <p className="text-xs text-gray-400">Hak</p>
                        <p className="text-sm font-semibold text-primary">{p.entries}x</p>
                      </div>
                      <div className="hidden sm:block text-right">
                        <p className="text-xs text-gray-400">Tarih</p>
                        <p className="text-xs text-gray-300">
                          {new Date(p.entered_at).toLocaleDateString('tr-TR')}
                        </p>
                      </div>
                      <Button 
                        variant="ghost" 
                        className="p-1 h-7 w-7 text-red-400 hover:bg-red-500/10" 
                        onClick={() => handleRemoveParticipant(p.user_id)}
                        title="Katılımcıyı Çıkar"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
                {participantsModal?.entry_count > 50 && (
                  <p className="text-center text-xs text-gray-500 pt-4">
                    Sadece son 50 katılımcı gösterilmektedir. Toplam {participantsModal.entry_count} kişi.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </Modal>

      {/* Create Giveaway Modal */}
      <CreateGiveawayModal 
        isOpen={createModalOpen} 
        onClose={() => setCreateModalOpen(false)} 
        guildId={guildId} 
        channels={data?.channels || []} 
        roles={data?.roles || []} 
        onSuccess={() => fetchData(1)} 
      />

      {/* Edit Giveaway Modal */}
      <EditGiveawayModal 
        isOpen={!!editModalOpen} 
        onClose={() => setEditModalOpen(null)} 
        guildId={guildId} 
        giveaway={editModalOpen}
        roles={data?.roles || []}
        onSuccess={() => fetchData(1)} 
      />
    </div>
  );
}

// Active Giveaway Card Component
function ActiveGiveawayCard({ giveaway, onEdit, onEnd, onCancel, onViewParticipants }) {
  const timeLeft = useCountdown(giveaway.end_time);
  
  // Progress calculation
  const totalDuration = giveaway.end_time - giveaway.start_time;
  const elapsed = Date.now() - giveaway.start_time;
  const progressPercent = Math.min(100, Math.max(0, (elapsed / totalDuration) * 100));
  
  return (
    <Card className="flex flex-col relative overflow-hidden group border-white/10 hover:border-primary/50 transition-all duration-300">
      {/* Progress bar background */}
      <div className="absolute top-0 left-0 w-full h-1 bg-white/5">
        <div 
          className="h-full bg-gradient-to-r from-primary to-blue-500 transition-all duration-1000"
          style={{ width: `${progressPercent}%` }}
        />
      </div>
      
      <CardContent className="p-6 flex flex-col flex-1 gap-4 mt-2">
        <div className="flex justify-between items-start gap-4">
          <div className="flex-1">
            <h3 className="text-lg font-bold text-white line-clamp-1 group-hover:text-primary transition-colors">
              {giveaway.prize}
            </h3>
            <p className="text-sm text-gray-400 mt-1 line-clamp-2">
              {giveaway.description || 'Açıklama yok'}
            </p>
          </div>
          <Badge variant="discord" className="animate-pulse bg-primary/20 text-primary border-primary/30 shrink-0">
            {timeLeft}
          </Badge>
        </div>
        
        <div className="grid grid-cols-2 gap-2 mt-auto pt-4 border-t border-white/5 text-sm">
          <div className="bg-white/5 p-2 rounded-md">
            <span className="text-gray-500 text-xs block mb-1">Katılımcı</span>
            <span className="font-semibold text-white flex items-center gap-1">
              <Users className="h-3 w-3 text-primary" />
              {giveaway.entry_count}
            </span>
          </div>
          <div className="bg-white/5 p-2 rounded-md">
            <span className="text-gray-500 text-xs block mb-1">Kazanan(lar)</span>
            <span className="font-semibold text-white flex items-center gap-1">
              <Gift className="h-3 w-3 text-yellow-400" />
              {giveaway.winner_count} Kişi
            </span>
          </div>
        </div>
        
        <div className="flex gap-2 mt-2">
          <Button variant="secondary" className="flex-1 text-xs h-9" onClick={onViewParticipants}>
            <Users className="mr-2 h-4 w-4" />
            Katılımcılar
          </Button>
          <Button variant="outline" className="w-9 h-9 p-0 border-blue-500/30 text-blue-400 hover:bg-blue-500/10 hover:text-blue-300 shrink-0" onClick={onEdit} title="Düzenle">
            <Edit className="h-4 w-4" />
          </Button>
          <Button variant="outline" className="w-9 h-9 p-0 border-green-500/30 text-green-400 hover:bg-green-500/10 hover:text-green-300 shrink-0" onClick={onEnd} title="Erken Bitir">
            <CheckCircle2 className="h-4 w-4" />
          </Button>
          <Button variant="outline" className="w-9 h-9 p-0 border-red-500/30 text-red-400 hover:bg-red-500/10 hover:text-red-300 shrink-0" onClick={onCancel} title="İptal Et">
            <XCircle className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
