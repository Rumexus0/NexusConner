'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Spinner } from '@/components/ui/Spinner';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/providers/ToastProvider';
import { secureFetch } from '@/lib/secureFetch';
import { History, Search, Shield, Clock, CheckCircle2, XCircle, User, Calendar, RefreshCw } from 'lucide-react';

export default function BanHistoryPage() {
  const { guildId } = useParams();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [userModal, setUserModal] = useState<any>(null);
  const [userLoading, setUserLoading] = useState(false);
  const [userData, setUserData] = useState<any>(null);

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/ban-history?page=${page}&query=${encodeURIComponent(search)}`);
      if (!res.ok) throw new Error('Ban geçmişi verileri alınamadı');
      const json = await res.json();
      setData(json);
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [guildId, page, search]);

  const handleUserClick = async (userId) => {
    setUserModal(userId);
    setUserLoading(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/ban-history?userId=${userId}`);
      if (!res.ok) throw new Error('Kullanıcı ban geçmişi alınamadı');
      const json = await res.json();
      setUserData(json);
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setUserLoading(false);
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      return dateStr;
    }
  };

  const stats = data?.overallStats || { total: 0, active: 0, unbanned: 0, permanent: 0, temporary: 0 };
  const logs = data?.logs || [];
  const pagination = data?.pagination || { page: 1, totalPages: 1, total: 0 };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <History className="h-6 w-6 text-red-500" /> Ban Geçmişi & Sicil Kayıtları
          </h1>
          <p className="text-gray-400 mt-1">Sunucuda uygulanan tüm ban cezaları ve kullanıcı sicil istatistikleri</p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchHistory} className="border-white/10">
          <RefreshCw className="w-4 h-4 mr-2" /> Yenile
        </Button>
      </div>

      {/* STATS CARDS */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        <Card className="bg-white/[0.02] border-white/5">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-400">
              <History className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-gray-400">Toplam Ban</p>
              <p className="text-xl font-bold text-white">{stats.total}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white/[0.02] border-white/5">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-gray-400">Aktif Ban</p>
              <p className="text-xl font-bold text-white">{stats.active}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white/[0.02] border-white/5">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-red-500/10 text-red-400">
              <XCircle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-gray-400">Kaldırılan Ban</p>
              <p className="text-xl font-bold text-white">{stats.unbanned}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white/[0.02] border-white/5">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-400">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-gray-400">Süresiz Ban</p>
              <p className="text-xl font-bold text-white">{stats.permanent}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white/[0.02] border-white/5">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-purple-500/10 text-purple-400">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-gray-400">Süreli Ban</p>
              <p className="text-xl font-bold text-white">{stats.temporary}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* TABLE CARD */}
      <Card className="border-white/5 bg-white/[0.02]">
        <CardHeader className="pb-3 flex flex-col sm:flex-row justify-between sm:items-center gap-4">
          <div>
            <CardTitle className="text-lg">Ceza Kayıtları</CardTitle>
            <CardDescription>Kullanıcı ID, İsim veya Yetkiliye göre arama yapabilirsiniz</CardDescription>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
            <Input 
              placeholder="Kullanıcı, ID veya Yetkili ara..." 
              value={search} 
              onChange={e => { setSearch(e.target.value); setPage(1); }} 
              className="pl-9 h-9" 
            />
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex h-48 items-center justify-center"><Spinner size="lg" /></div>
          ) : logs.length === 0 ? (
            <div className="text-center py-12 text-gray-500">Ban kaydı bulunamadı.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse table-auto">
                <thead>
                  <tr className="border-b border-white/10 text-gray-400 text-xs">
                    <th className="py-3 px-3 font-medium text-left whitespace-nowrap w-16">ID</th>
                    <th className="py-3 px-3 font-medium text-left">Kullanıcı</th>
                    <th className="py-3 px-3 font-medium text-left whitespace-nowrap">Yetkili</th>
                    <th className="py-3 px-3 font-medium text-left">Sebep</th>
                    <th className="py-3 px-3 font-medium text-left whitespace-nowrap w-32">Süre</th>
                    <th className="py-3 px-3 font-medium text-left whitespace-nowrap w-36">Tarih</th>
                    <th className="py-3 px-3 font-medium text-left whitespace-nowrap w-32">Durum</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {logs.map(log => {
                    const isNumericId = log.user_id && /^\d+$/.test(String(log.user_id));
                    const defaultIndex = isNumericId ? Number(BigInt(log.user_id) % 5n) : 0;
                    const userAvatarUrl = log.user_avatar
                      ? `https://cdn.discordapp.com/avatars/${log.user_id}/${log.user_avatar}.png`
                      : `https://cdn.discordapp.com/embed/avatars/${defaultIndex}.png`;

                    return (
                      <tr key={log.id} className="hover:bg-white/[0.02] transition-colors align-middle">
                        <td className="py-3 px-3 text-xs font-mono text-gray-400 text-left whitespace-nowrap">#{log.id}</td>
                        <td className="py-3 px-3 text-left">
                          <button 
                            onClick={() => handleUserClick(log.user_id)}
                            className="flex items-center gap-3 text-left hover:text-blue-400 group"
                          >
                            <img 
                              src={userAvatarUrl} 
                              onError={(e: any) => { e.target.onerror = null; e.target.src = 'https://cdn.discordapp.com/embed/avatars/0.png'; }} 
                              className="w-8 h-8 rounded-full border border-white/10 shrink-0" 
                              alt="avatar" 
                            />
                            <div>
                              <p className="font-semibold text-white group-hover:text-blue-400 text-sm">
                                {log.user_tag || 'Bilinmeyen Kullanıcı'}
                              </p>
                              <p className="text-[11px] font-mono text-gray-400">ID: {log.user_id}</p>
                            </div>
                          </button>
                        </td>
                        <td className="py-3 px-3 text-xs text-gray-300 text-left whitespace-nowrap">
                          <div className="flex flex-col text-left">
                            <span className="flex items-center gap-1 font-medium text-gray-200">
                              <Shield className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                              {log.moderator_tag || log.moderator_id}
                            </span>
                            {log.moderator_id && log.moderator_tag && (
                              <span className="text-[10px] font-mono text-gray-500 pl-4">ID: {log.moderator_id}</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-xs text-gray-300 max-w-xs truncate text-left">
                          {log.reason || 'Sebep belirtilmedi'}
                        </td>
                        <td className="py-3 px-3 text-xs text-gray-400 text-left whitespace-nowrap">
                          <Badge variant="neutral" className="border-white/10 text-gray-300 font-normal text-[11px]">
                            ⏰ {log.duration || 'Süresiz'}
                          </Badge>
                        </td>
                        <td className="py-3 px-3 text-xs text-gray-400 text-left whitespace-nowrap">
                          {formatDate(log.created_at)}
                        </td>
                        <td className="py-3 px-3 text-left whitespace-nowrap">
                          {log.status === 'unbanned' ? (
                            <Badge variant="error" className="bg-red-500/10 text-red-400 border-red-500/20 text-[11px]">
                              🔴 Kaldırıldı
                            </Badge>
                          ) : (
                            <Badge variant="success" className="bg-emerald-500/10 text-emerald-400 border-emerald-500/20 text-[11px]">
                              🟢 Aktif Ban
                            </Badge>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* PAGINATION */}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between pt-4 mt-4 border-t border-white/10 text-xs text-gray-400">
              <p>Toplam {pagination.total} kayıttan {(page - 1) * pagination.limit + 1} - {Math.min(page * pagination.limit, pagination.total)} arası gösteriliyor</p>
              <div className="flex gap-2">
                <Button 
                  size="sm" 
                  variant="outline" 
                  disabled={page <= 1} 
                  onClick={() => setPage(p => p - 1)}
                  className="h-8 text-xs border-white/10"
                >
                  Önceki
                </Button>
                <Button 
                  size="sm" 
                  variant="outline" 
                  disabled={page >= pagination.totalPages} 
                  onClick={() => setPage(p => p + 1)}
                  className="h-8 text-xs border-white/10"
                >
                  Sonraki
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* USER BAN HISTORY MODAL (SS #1 & SS #2 STYLE) */}
      <Modal
        isOpen={!!userModal}
        onClose={() => { setUserModal(null); setUserData(null); }}
        title="🔨 Kullanıcı Ban Sicil Kartı"
      >
        {userLoading || !userData ? (
          <div className="flex h-48 items-center justify-center"><Spinner size="lg" /></div>
        ) : (
          <div className="space-y-6">
            {/* SUMMARY CARD */}
            <div className="p-4 rounded-xl bg-black/60 border border-white/10 space-y-3">
              <div className="flex items-center gap-3">
                <img 
                  src={userData.logs[0]?.user_avatar 
                    ? `https://cdn.discordapp.com/avatars/${userData.userId}/${userData.logs[0].user_avatar}.png` 
                    : `https://cdn.discordapp.com/embed/avatars/${userData.userId && /^\d+$/.test(String(userData.userId)) ? Number(BigInt(userData.userId) % 5n) : 0}.png`} 
                  onError={(e: any) => { e.target.onerror = null; e.target.src = 'https://cdn.discordapp.com/embed/avatars/0.png'; }}
                  className="w-12 h-12 rounded-full border-2 border-red-500/40 shrink-0" 
                  alt="avatar" 
                />
                <div>
                  <h3 className="font-bold text-white text-base">Ban Geçmişi – {userData.logs[0]?.user_tag || userData.userId}</h3>
                  <p className="text-xs text-gray-400 font-mono">ID: {userData.userId}</p>
                </div>
              </div>
              <p className="text-sm text-gray-300">Bu kullanıcı <strong className="text-red-400">{userData.stats.total}</strong> kez banlanmış.</p>
              
              {/* STATS GRID */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 text-xs">
                <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-center">
                  <p className="text-gray-400">🟢 Aktif Ban</p>
                  <p className="font-bold text-emerald-400 text-lg">{userData.stats.active}</p>
                </div>
                <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/20 text-center">
                  <p className="text-gray-400">🔴 Kaldırılan Ban</p>
                  <p className="font-bold text-red-400 text-lg">{userData.stats.unbanned}</p>
                </div>
                <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-center">
                  <p className="text-gray-400">⏰ Süresiz Ban</p>
                  <p className="font-bold text-amber-400 text-lg">{userData.stats.permanent}</p>
                </div>
                <div className="p-2.5 rounded-lg bg-purple-500/10 border border-purple-500/20 text-center">
                  <p className="text-gray-400">⌛ Süreli Ban</p>
                  <p className="font-bold text-purple-400 text-lg">{userData.stats.temporary}</p>
                </div>
              </div>
            </div>

            {/* DETAILED LIST (SS #2) */}
            <div className="space-y-3 max-h-[50vh] overflow-y-auto pr-1">
              <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Ban Geçmiş Listesi</h4>
              {userData.logs.map(log => (
                <div key={log.id} className="p-3 rounded-lg bg-white/[0.03] border border-white/10 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white flex items-center gap-1.5">
                      {log.status === 'unbanned' ? '🔴' : '🟢'} Ban #{log.id} – {log.status === 'unbanned' ? 'Kaldırıldı' : 'Aktif'}
                    </span>
                    <span className="text-gray-500 font-mono">{formatDate(log.created_at)}</span>
                  </div>
                  <div className="text-gray-300 grid grid-cols-1 sm:grid-cols-2 gap-1 pt-1">
                    <p>👮 <strong>Yetkili:</strong> {log.moderator_tag || log.moderator_id}</p>
                    <p>⏰ <strong>Süre:</strong> {log.duration || 'Süresiz'}</p>
                    <p className="col-span-2">📝 <strong>Sebep:</strong> {log.reason || 'Sebep belirtilmedi'}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end pt-2 border-t border-white/10">
              <Button variant="outline" onClick={() => { setUserModal(null); setUserData(null); }}>Kapat</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
