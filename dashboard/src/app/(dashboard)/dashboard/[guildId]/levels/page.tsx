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
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { Star, Plus, Trash2, Save, Trophy, User, Megaphone, Hash } from 'lucide-react';
import { secureFetch } from '@/lib/secureFetch';

export default function LevelsPage() {
  const params = useParams();
  const guildId = params.guildId;
  const { toast } = useToast();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [rewardModal, setRewardModal] = useState(false);
  const [newReward, setNewReward] = useState({ level: '', role_id: '' });
  const [members, setMembers] = useState<any[]>([]);
  const [editUser, setEditUser] = useState({ user_id: '', level: '', xp: '' });
  const [editUserLoading, setEditUserLoading] = useState(false);
  const [announceChannelId, setAnnounceChannelId] = useState('');
  const [savingAnnounceChannel, setSavingAnnounceChannel] = useState(false);

  const fetchData = async () => {
    try {
      const [res, memRes] = await Promise.all([
        secureFetch(`/api/guilds/${guildId}/levels`),
        secureFetch(`/api/guilds/${guildId}/members`)
      ]);
      if (!res.ok) throw new Error('Failed to fetch levels');
      const json = await res.json();
      setData(json);
      setAnnounceChannelId(json.announceChannelId || '');
      if (memRes.ok) setMembers(await memRes.json());
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, [guildId]);

  const handleSaveAnnounceChannel = async (channelId) => {
    setSavingAnnounceChannel(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/levels`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ announceChannelId: channelId || null }),
      });
      if (!res.ok) throw new Error('Duyuru kanalı güncellenemedi.');
      setAnnounceChannelId(channelId || '');
      toast({ title: 'Başarılı', description: 'Level duyuru kanalı güncellendi.', type: 'success' });
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setSavingAnnounceChannel(false);
    }
  };

  const addReward = async () => {
    if (!newReward.level || !newReward.role_id) return;
    setSaving(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/levels`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reward: { level: parseInt(newReward.level), role_id: newReward.role_id } }),
      });
      if (!res.ok) throw new Error('Failed');
      toast({ title: 'Başarılı', description: 'Ödül eklendi.', type: 'success' });
      setRewardModal(false);
      setNewReward({ level: '', role_id: '' });
      fetchData();
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const deleteReward = async (level) => {
    try {
      await secureFetch(`/api/guilds/${guildId}/levels`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deleteRewardLevel: level }),
      });
      toast({ title: 'Silindi', description: `Level ${level} ödülü kaldırıldı.`, type: 'success' });
      fetchData();
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    }
  };

  const handleEditUser = async () => {
    if (!editUser.user_id || editUser.level === '' || editUser.xp === '') {
      toast({ title: 'Hata', description: 'Lütfen tüm alanları doldurun.', type: 'error' });
      return;
    }
    setEditUserLoading(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/levels`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          editUser: { 
            user_id: editUser.user_id, 
            level: parseInt(editUser.level), 
            xp: parseInt(editUser.xp) 
          } 
        }),
      });
      if (!res.ok) throw new Error('Failed');
      toast({ title: 'Başarılı', description: 'Kullanıcı seviyesi güncellendi.', type: 'success' });
      setEditUser({ user_id: '', level: '', xp: '' });
      fetchData();
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setEditUserLoading(false);
    }
  };

  if (loading) {
    return <div className="flex h-64 items-center justify-center"><Spinner size="lg" /></div>;
  }

  const users = data?.users || [];
  const rewards = data?.rewards || [];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white">Seviye Sistemi</h1>
        <p className="text-gray-400">XP sıralamasını, duyuru kanalını ve level ödüllerini yönetin.</p>
      </div>

      {/* Level Announcement Channel */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-white">
            <Megaphone className="h-4 w-4 text-blue-400" />
            Level Atlama Duyuru Kanalı
          </CardTitle>
          <CardDescription>
            Bir üye seviye atladığında tebrik mesajının gönderileceği kanalı belirleyin.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1">
              <Hash className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500 pointer-events-none" />
              <select
                value={announceChannelId}
                onChange={(e) => {
                  const val = e.target.value;
                  setAnnounceChannelId(val);
                  handleSaveAnnounceChannel(val);
                }}
                disabled={savingAnnounceChannel}
                className="w-full appearance-none rounded-lg border border-white/10 bg-black py-2.5 pl-9 pr-8 text-sm text-white outline-none transition-colors focus:border-primary/50 focus:ring-1 focus:ring-primary/30 hover:border-white/20"
                style={{
                  backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%236b7280' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`,
                  backgroundRepeat: 'no-repeat',
                  backgroundPosition: 'right 12px center',
                }}
              >
                <option value="" className="bg-gray-900 text-gray-400">Kanal seçilmedi (Duyurular deaktif)</option>
                {(data?.channels || []).map(ch => (
                  <option key={ch.id} value={ch.id} className="bg-gray-900 text-white">
                    #{ch.name}
                  </option>
                ))}
              </select>
            </div>
            {announceChannelId && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setAnnounceChannelId('');
                  handleSaveAnnounceChannel('');
                }}
                disabled={savingAnnounceChannel}
                className="border-red-500/30 text-red-400 hover:bg-red-500/10"
              >
                Kanalı Kaldır
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Level Rewards */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Trophy className="h-4 w-4 text-yellow-400" />
              Level Ödülleri
              <Badge variant="warning">{rewards.length}</Badge>
            </CardTitle>
            <Button size="sm" onClick={() => setRewardModal(true)} className="discord-gradient">
              <Plus className="mr-1 h-3 w-3" /> Ödül Ekle
            </Button>
          </div>
          <CardDescription>Belirli seviyeye ulaşan kullanıcılara otomatik rol verin.</CardDescription>
        </CardHeader>
        <CardContent>
          {rewards.length === 0 ? (
            <p className="text-sm text-gray-500 py-4 text-center">Henüz level ödülü eklenmemiş.</p>
          ) : (
            <div className="space-y-2">
              {rewards.map((r) => {
                const roleObj = (data?.serverRoles || []).find(role => role.id === r.role_id);
                const roleName = roleObj ? roleObj.name : r.role_id;
                const roleColor = roleObj?.color && roleObj.color !== 0 ? `#${roleObj.color.toString(16).padStart(6, '0')}` : null;

                return (
                  <div key={r.level} className="flex items-center justify-between rounded-lg border border-white/10 bg-black px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Badge variant="discord">Level {r.level}</Badge>
                      <span className="text-sm text-gray-300">→</span>
                      <div className="flex items-center gap-2 px-2.5 py-1 rounded-md bg-white/5 border border-white/10">
                        {roleColor && (
                          <span className="w-2.5 h-2.5 rounded-full inline-block shrink-0" style={{ backgroundColor: roleColor }} />
                        )}
                        <span className="text-sm font-medium text-white">@{roleName}</span>
                      </div>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => deleteReward(r.level)}>
                      <Trash2 className="h-4 w-4 text-red-400" />
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit User Level */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-4 w-4 text-blue-400" />
            Kullanıcı Seviyesi Düzenle
          </CardTitle>
          <CardDescription>Sunucudaki bir üyenin level ve xp değerini manuel olarak değiştirin.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-4 items-end">
            <div className="sm:col-span-2 space-y-2">
              <label className="text-xs font-medium text-gray-400">Kullanıcı Seçin</label>
              <SearchableSelect 
                options={members.map(m => ({
                  value: m.id,
                  label: m.global_name ? `${m.global_name} (@${m.username})` : `@${m.username}`,
                  avatar: m.avatar
                }))}
                value={editUser.user_id}
                onChange={(val) => {
                  const existingUser = users.find(u => u.user_id === val);
                  setEditUser({ 
                    user_id: val, 
                    level: existingUser ? existingUser.level : 0, 
                    xp: existingUser ? existingUser.xp : 0 
                  });
                }}
                placeholder="Kullanıcı ara..."
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-medium text-gray-400">Level</label>
              <Input 
                type="number" 
                value={editUser.level} 
                onChange={(e) => setEditUser({ ...editUser, level: e.target.value })} 
                placeholder="Örn: 10" 
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-medium text-gray-400">XP</label>
              <div className="flex gap-2">
                <Input 
                  type="number" 
                  value={editUser.xp} 
                  onChange={(e) => setEditUser({ ...editUser, xp: e.target.value })} 
                  placeholder="Örn: 5000" 
                />
                <Button 
                  onClick={handleEditUser} 
                  disabled={!editUser.user_id || editUserLoading}
                  className="bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 border border-blue-500/20"
                >
                  {editUserLoading ? <Spinner size="sm" /> : <Save className="h-4 w-4" />}
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Leaderboard */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Star className="h-4 w-4 text-green-400" />
            XP Sıralaması
            <Badge variant="success">{users.length}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {users.length === 0 ? (
            <p className="text-sm text-gray-500 py-4 text-center">Henüz level verisi bulunmuyor.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-left">
                    <th className="pb-3 text-gray-400 font-medium w-12">#</th>
                    <th className="pb-3 text-gray-400 font-medium w-12">Profil</th>
                    <th className="pb-3 text-gray-400 font-medium">Kullanıcı</th>
                    <th className="pb-3 text-gray-400 font-medium">Level</th>
                    <th className="pb-3 text-gray-400 font-medium">XP</th>
                  </tr>
                </thead>
                <tbody>
                  {users.slice(0, 25).map((u, i) => {
                    const memberObj = members.find(m => m.id === u.user_id);
                    const isNumericId = /^\d+$/.test(String(u.user_id));
                    const defaultIndex = isNumericId ? Number(BigInt(u.user_id) % 5n) : 0;
                    
                    let avatarUrl = u.profile?.avatarUrl || u.profile?.avatar;
                    if (!avatarUrl || avatarUrl.length < 15 || !avatarUrl.startsWith('http')) {
                      if (memberObj?.avatar) {
                        avatarUrl = `https://cdn.discordapp.com/avatars/${u.user_id}/${memberObj.avatar}.png`;
                      } else {
                        avatarUrl = `https://cdn.discordapp.com/embed/avatars/${defaultIndex}.png`;
                      }
                    }

                    const displayName = u.profile?.global_name || memberObj?.global_name || u.profile?.username || memberObj?.username || null;
                    const username = u.profile?.username || memberObj?.username || null;

                    return (
                      <tr key={u.user_id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                        <td className="py-3">
                          {i < 3 ? (
                            <span className={`text-lg ${i === 0 ? 'text-yellow-400' : i === 1 ? 'text-gray-300' : 'text-orange-400'}`}>
                              {i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉'}
                            </span>
                          ) : (
                            <span className="text-gray-500 font-mono">{i + 1}</span>
                          )}
                        </td>
                        <td className="py-3">
                          <img 
                            src={avatarUrl} 
                            onError={(e: any) => { e.target.onerror = null; e.target.src = 'https://cdn.discordapp.com/embed/avatars/0.png'; }} 
                            alt="Avatar" 
                            className="w-8 h-8 rounded-full border border-white/10 shrink-0" 
                          />
                        </td>
                        <td className="py-3 text-white">
                          <div className="flex flex-col">
                            {displayName ? (
                              <>
                                <span className="font-semibold text-white text-sm">{displayName}</span>
                                <span className="text-xs text-gray-500 font-mono">@{username || u.user_id}</span>
                              </>
                            ) : (
                              <span className="font-mono text-xs text-gray-300">ID: {u.user_id}</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3"><Badge variant="discord">{u.level || 0}</Badge></td>
                        <td className="py-3 text-gray-300 font-mono font-medium">{(u.xp || 0).toLocaleString()} XP</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Reward Modal */}
      <Modal
        isOpen={rewardModal}
        onClose={() => setRewardModal(false)}
        title="Level Ödülü Ekle"
        footer={
          <>
            <Button variant="outline" onClick={() => setRewardModal(false)}>İptal</Button>
            <Button onClick={addReward} isLoading={saving} className="discord-gradient">
              <Save className="mr-2 h-4 w-4" /> Ekle
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium text-white">Level</label>
            <Input type="number" value={newReward.level} onChange={(e) => setNewReward(p => ({ ...p, level: e.target.value }))} placeholder="5" min={1} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-white">Rol</label>
            <div className="relative">
              <select
                value={newReward.role_id}
                onChange={(e) => setNewReward(p => ({ ...p, role_id: e.target.value }))}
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
          </div>
        </div>
      </Modal>
    </div>
  );
}
