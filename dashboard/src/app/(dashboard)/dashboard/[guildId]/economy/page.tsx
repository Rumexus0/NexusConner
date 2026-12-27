'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Spinner } from '@/components/ui/Spinner';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/providers/ToastProvider';
import { Coins, Search, ChevronLeft, ChevronRight, Edit3, Save } from 'lucide-react';
import { secureFetch } from '@/lib/secureFetch';

export default function EconomyPage() {
  const params = useParams();
  const guildId = params.guildId;
  const { toast } = useToast();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [editModal, setEditModal] = useState<any>(null);
  const [editBalance, setEditBalance] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchData = async (p = 1) => {
    try {
      setLoading(true);
      const res = await secureFetch(`/api/guilds/${guildId}/economy?page=${p}&limit=25`);
      if (!res.ok) throw new Error('Failed to fetch');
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

  const handleEditBalance = async () => {
    if (!editModal) return;
    setSaving(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/economy`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: editModal.user_id, balance: parseInt(editBalance) || 0 }),
      });
      if (!res.ok) throw new Error('Failed to update');
      toast({ title: 'Başarılı', description: 'Bakiye güncellendi.', type: 'success' });
      setEditModal(null);
      fetchData(page);
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const users = data?.users || [];
  const filteredUsers = search
    ? users.filter(u => u.user_id?.includes(search))
    : users;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white">Ekonomi Sistemi</h1>
        <p className="text-gray-400">Kullanıcı bakiyelerini görüntüleyin ve düzenleyin.</p>
      </div>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-6">
            <p className="text-sm text-gray-400">Toplam Kullanıcı</p>
            <p className="mt-1 text-2xl font-bold text-white">{data?.totalCount || 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <p className="text-sm text-gray-400">Bu Sayfa</p>
            <p className="mt-1 text-2xl font-bold text-white">{users.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <p className="text-sm text-gray-400">Sayfa</p>
            <p className="mt-1 text-2xl font-bold text-white">{page} / {data?.totalPages || 1}</p>
          </CardContent>
        </Card>
      </div>

      {/* User Table */}
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="flex items-center gap-2">
              <Coins className="h-4 w-4 text-yellow-400" />
              Kullanıcı Bakiyeleri
            </CardTitle>
            <div className="relative max-w-xs">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Kullanıcı ID ara..."
                className="pl-9"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex h-32 items-center justify-center">
              <Spinner />
            </div>
          ) : filteredUsers.length === 0 ? (
            <p className="text-center text-sm text-gray-500 py-8">Kullanıcı bulunamadı.</p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-white/10 text-left">
                      <th className="pb-3 text-gray-400 font-medium w-12">Profil</th>
                      <th className="pb-3 text-gray-400 font-medium">Kullanıcı</th>
                      <th className="pb-3 text-gray-400 font-medium">Bakiye</th>
                      <th className="pb-3 text-gray-400 font-medium">Banka</th>
                      <th className="pb-3 text-gray-400 font-medium text-right">İşlem</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map((u, i) => (
                      <tr key={u.user_id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                        <td className="py-3">
                          {u.profile ? (
                            <img src={u.profile.avatar} alt="Avatar" className="w-8 h-8 rounded-full bg-white/10" />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-xs text-gray-500">?</div>
                          )}
                        </td>
                        <td className="py-3 text-white">
                          {u.profile ? (
                            <div className="flex flex-col">
                              <span className="font-medium">{u.profile.global_name || u.profile.username}</span>
                              <span className="text-xs text-gray-500 font-mono">@{u.profile.username}</span>
                            </div>
                          ) : (
                            <span className="font-mono text-xs">{u.user_id}</span>
                          )}
                        </td>
                        <td className="py-3">
                          <Badge variant="success">{(u.balance || 0).toLocaleString()} 💰</Badge>
                        </td>
                        <td className="py-3">
                          <Badge variant="info">{(u.bank || 0).toLocaleString()} 🏦</Badge>
                        </td>
                        <td className="py-3 text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setEditModal(u);
                              setEditBalance(String(u.balance || 0));
                            }}
                          >
                            <Edit3 className="h-3 w-3" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="mt-4 flex items-center justify-between">
                <p className="text-sm text-gray-500">
                  Toplam {data?.totalCount || 0} kullanıcı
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

      {/* Edit Balance Modal */}
      <Modal
        isOpen={!!editModal}
        onClose={() => setEditModal(null)}
        title="Bakiye Düzenle"
        footer={
          <>
            <Button variant="outline" onClick={() => setEditModal(null)}>İptal</Button>
            <Button onClick={handleEditBalance} isLoading={saving} className="discord-gradient">
              <Save className="mr-2 h-4 w-4" />
              Kaydet
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-400">
            Kullanıcı: <span className="font-mono text-white">{editModal?.user_id}</span>
          </p>
          <div className="space-y-2">
            <label className="text-sm font-medium text-white">Yeni Bakiye</label>
            <Input
              type="number"
              value={editBalance}
              onChange={(e) => setEditBalance(e.target.value)}
              placeholder="0"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
