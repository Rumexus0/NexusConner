'use client';

import { useEffect, useState, use } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Spinner } from '@/components/ui/Spinner';
import { ChannelSelect } from '@/components/ui/ChannelSelect';
import { useToast } from '@/components/providers/ToastProvider';
import { secureFetch } from '@/lib/secureFetch';
import { Mail, Save, Trophy, Trash2, RotateCcw, User } from 'lucide-react';

export default function DashboardInvitesPage({ params }) {
  const { guildId } = (use(params) as any);
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resettingUser, setResettingUser] = useState<any>(null);

  const [channels, setChannels] = useState<any[]>([]);
  const [logChannelId, setLogChannelId] = useState<any>(null);
  const [originalLogChannelId, setOriginalLogChannelId] = useState<any>(null);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);

  const fetchData = async () => {
    try {
      const [channelsRes, invitesRes] = await Promise.all([
        secureFetch(`/api/guilds/${guildId}/channels`),
        secureFetch(`/api/guilds/${guildId}/invites`)
      ]);

      if (channelsRes.ok) {
        const channelsData = await channelsRes.json();
        const list = Array.isArray(channelsData) ? channelsData : (channelsData.channels || []);
        setChannels(list.filter(c => c.type === 0 || c.type === 'GUILD_TEXT' || c.type === '0' || c.type === 5));
      }

      if (invitesRes.ok) {
        const data = await invitesRes.json();
        setLogChannelId(data.logChannelId);
        setOriginalLogChannelId(data.logChannelId);
        setLeaderboard(data.leaderboard || []);
      }
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [guildId]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/invites`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ logChannelId }),
      });
      if (!res.ok) throw new Error((await res.json()).error || 'İşlem başarısız');
      setOriginalLogChannelId(logChannelId);
      toast({ title: 'Başarılı', description: 'Davet log kanalı güncellendi.', type: 'success' });
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleResetUser = async (userId, name) => {
    if (!confirm(`"${name}" kullanıcısının davet istatistiklerini sıfırlamak istediğinize emin misiniz?`)) return;

    setResettingUser(userId);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/invites?userId=${userId}`, {
        method: 'DELETE'
      });
      if (!res.ok) throw new Error((await res.json()).error || 'Sıfırlama başarısız');
      toast({ title: 'Başarılı', description: `${name} kullanıcısının davetleri sıfırlandı.`, type: 'success' });
      await fetchData();
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setResettingUser(null);
    }
  };

  const handleResetAll = async () => {
    if (!confirm('Sunucudaki TÜM kullanıcıların davet istatistiklerini sıfırlamak istediğinize emin misiniz? Bu işlem geri alınamaz!')) return;

    setResetting(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/invites?all=true`, {
        method: 'DELETE'
      });
      if (!res.ok) throw new Error((await res.json()).error || 'Sıfırlama başarısız');
      toast({ title: 'Başarılı', description: 'Tüm sunucu davet verileri sıfırlandı.', type: 'success' });
      await fetchData();
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setResetting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  const hasChanges = logChannelId !== originalLogChannelId;

  return (
    <div className="space-y-8 animate-fadeIn">
      <div>
        <h1 className="text-3xl font-bold text-white tracking-tight flex items-center gap-3">
          <Mail className="h-8 w-8 text-primary" />
          Davet Takip Sistemi
        </h1>
        <p className="text-sm text-gray-400 mt-2">
          Sunucuya katılan üyelerin hangi davet bağlantısı veya kimin davetiyle geldiğini anlık olarak takip edin.
        </p>
      </div>

      {/* Kanal Ayarları */}
      <Card>
        <CardHeader>
          <CardTitle className="text-white flex items-center gap-2">
            <Mail className="h-5 w-5 text-primary" />
            Davet Bildirim Kanalı
          </CardTitle>
          <CardDescription>
            Davet giriş ve çıkış mesajlarının gönderileceği metin kanalını seçin.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="max-w-md">
            <ChannelSelect
              channels={channels}
              value={logChannelId}
              onChange={setLogChannelId}
              placeholder="Davet bildirim kanalı seçin..."
            />
          </div>

          {hasChanges && (
            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-yellow-400 animate-pulse" />
                <span className="text-sm text-gray-400">Kaydedilmemiş değişiklikler var</span>
              </div>
              <Button onClick={handleSave} disabled={saving} size="sm">
                {saving ? <Spinner size="sm" /> : <Save className="mr-2 h-4 w-4" />}
                Kaydet
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Liderlik Sıralaması Tablosu */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-white flex items-center gap-2">
              <Trophy className="h-5 w-5 text-yellow-400" />
              Top Davetçiler (Liderlik Sıralaması)
            </CardTitle>
            <CardDescription>
              Sunucunuzda en çok üye davet eden kullanıcıların listesi.
            </CardDescription>
          </div>
          {leaderboard.length > 0 && (
            <Button
              onClick={handleResetAll}
              disabled={resetting}
              variant="outline"
              size="sm"
              className="text-red-400 border-red-500/20 hover:bg-red-500/10 hover:border-red-500/30"
            >
              {resetting ? <Spinner size="sm" /> : <RotateCcw className="mr-2 h-4 w-4" />}
              Tüm Davetleri Sıfırla
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {leaderboard.length === 0 ? (
            <div className="text-center py-8 text-gray-500 text-sm">
              Henüz bu sunucuda davet verisi bulunmuyor.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-gray-300">
                <thead className="border-b border-white/10 text-xs uppercase text-gray-400 bg-white/5">
                  <tr>
                    <th className="py-3 px-4">Sıra</th>
                    <th className="py-3 px-4">Kullanıcı</th>
                    <th className="py-3 px-4">Toplam Net Davet</th>
                    <th className="py-3 px-4">Gerçek (Regular)</th>
                    <th className="py-3 px-4">Ayrılan (Leave)</th>
                    <th className="py-3 px-4">Sahte (Fake)</th>
                    <th className="py-3 px-4 text-right">İşlemler</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {leaderboard.map((row, idx) => {
                    const userName = row.profile ? (row.profile.global_name || row.profile.username) : `ID: ${row.userId}`;

                    return (
                      <tr key={row.userId} className="hover:bg-white/5 transition-colors">
                        <td className="py-3 px-4 font-bold">
                          {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            {row.profile?.avatar ? (
                              <img
                                src={row.profile.avatar}
                                alt="Avatar"
                                className="w-8 h-8 rounded-full bg-white/10 object-cover"
                              />
                            ) : (
                              <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-xs text-gray-400 font-bold">
                                <User className="w-4 h-4" />
                              </div>
                            )}
                            <div>
                              {row.profile ? (
                                <>
                                  <span className="font-medium text-white block">
                                    {row.profile.global_name || row.profile.username}
                                  </span>
                                  <span className="text-xs text-gray-400 block font-mono">
                                    @{row.profile.username}
                                  </span>
                                </>
                              ) : (
                                <span className="font-mono text-gray-400">{row.userId}</span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 font-bold text-white">
                          <Badge variant="primary">{row.total} Davet</Badge>
                        </td>
                        <td className="py-3 px-4 text-green-400">+{row.regular}</td>
                        <td className="py-3 px-4 text-red-400">-{row.leave}</td>
                        <td className="py-3 px-4 text-yellow-400">{row.fake}</td>
                        <td className="py-3 px-4 text-right">
                          <Button
                            onClick={() => handleResetUser(row.userId, userName)}
                            disabled={resettingUser === row.userId}
                            size="sm"
                            variant="ghost"
                            className="h-8 px-2 text-xs text-red-400 hover:text-red-300 hover:bg-red-500/10"
                            title="Kullanıcının davetlerini sıfırla"
                          >
                            {resettingUser === row.userId ? (
                              <Spinner size="sm" />
                            ) : (
                              <>
                                <Trash2 className="h-3.5 w-3.5 mr-1" />
                                Sıfırla
                              </>
                            )}
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
