'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { secureFetch } from '@/lib/secureFetch';

export default function ReactionRolesPage() {
  const { guildId } = useParams();
  const [activeRoles, setActiveRoles] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [channels, setChannels] = useState<any[]>([]);
  const [customEmojis, setCustomEmojis] = useState<any[]>([]);
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);
  const [success, setSuccess] = useState<any>(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form State
  const [channelId, setChannelId] = useState('');
  const [messageId, setMessageId] = useState('');
  const [roleId, setRoleId] = useState('');
  const [emojiType, setEmojiType] = useState('custom'); // 'custom' or 'standard'
  const [selectedCustomEmojiId, setSelectedCustomEmojiId] = useState('');
  const [standardEmoji, setStandardEmoji] = useState('');

  useEffect(() => {
    fetchData();
  }, [guildId]);

  const fetchData = async () => {
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/reaction-roles`);
      if (!res.ok) throw new Error('Veriler alınamadı');
      const json = await res.json();
      
      setActiveRoles(json.activeRoles || []);
      setRoles(json.roles || []);
      setChannels(json.channels || []);
      setCustomEmojis(json.emojis || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    
    if (!channelId || !messageId || !roleId) {
      setError('Lütfen kanal, mesaj ID ve rol seçtiğinizden emin olun.');
      return;
    }

    let finalEmoji = '';
    let emojiName = '';
    let emojiId = '';

    if (emojiType === 'custom') {
      if (!selectedCustomEmojiId) {
        setError('Lütfen bir özel emoji seçin.');
        return;
      }
      const ce = customEmojis.find(e => e.id === selectedCustomEmojiId);
      finalEmoji = `${ce.name}:${ce.id}`;
      emojiName = ce.name;
      emojiId = ce.id;
    } else {
      if (!standardEmoji) {
        setError('Lütfen standart bir emoji girin (Örn: 🎮).');
        return;
      }
      finalEmoji = standardEmoji;
    }

    setIsSubmitting(true);
    setError(null);
    setSuccess(false);

    try {
      const res = await secureFetch(`/api/guilds/${guildId}/reaction-roles`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channelId,
          messageId,
          roleId,
          emoji: finalEmoji,
          emojiName,
          emojiId
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Tepki rol eklenemedi');

      setSuccess('Tepki rol başarıyla eklendi! Bota mesajı okuyabilmesi ve tepki bırakabilmesi için yetki verdiğinizden emin olun.');
      setMessageId('');
      setStandardEmoji('');
      fetchData();
      
      setTimeout(() => setSuccess(false), 5000);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Bu tepki rol eşleştirmesini silmek istediğinize emin misiniz?')) return;

    try {
      const res = await secureFetch(`/api/guilds/${guildId}/reaction-roles?id=${id}`, {
        method: 'DELETE',
      });

      if (!res.ok) throw new Error('Silinemedi');
      fetchData();
    } catch (err) {
      alert(err.message);
    }
  };

  const getRoleName = (rId) => {
    const r = roles.find(ro => ro.id === rId);
    return r ? r.name : 'Bilinmeyen Rol';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Tepki Rol Sistemi</h1>
          <p className="text-sm text-gray-400 mt-1">Kullanıcıların bir mesaja tepki (emoji) bırakarak rol almasını sağlayın.</p>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-md bg-red-500/10 border border-red-500/20 text-red-400">
          {error}
        </div>
      )}

      {success && (
        <div className="p-4 rounded-md bg-green-500/10 border border-green-500/20 text-green-400">
          {success}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Yeni Tepki Rol Ekle</CardTitle>
          <CardDescription>Botun kanalı görebildiğinden ve mesaj geçmişini okuyabildiğinden emin olun.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAdd} className="space-y-4">
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-white">Mesajın Bulunduğu Kanal</label>
                <select
                  value={channelId}
                  onChange={(e) => setChannelId(e.target.value)}
                  className="w-full rounded-md border border-white/10 bg-black px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="" className="bg-gray-900 text-gray-400">Kanal Seçin</option>
                  {channels.map(c => (
                    <option key={c.id} value={c.id} className="bg-gray-900 text-white">#{c.name}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-white">Mesaj ID</label>
                <input
                  type="text"
                  placeholder="Örn: 123456789012345678"
                  value={messageId}
                  onChange={(e) => setMessageId(e.target.value)}
                  className="w-full rounded-md border border-white/10 bg-black px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary placeholder:text-gray-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-white">Verilecek Rol</label>
                <select
                  value={roleId}
                  onChange={(e) => setRoleId(e.target.value)}
                  className="w-full rounded-md border border-white/10 bg-black px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="" className="bg-gray-900 text-gray-400">Rol Seçin</option>
                  {roles.filter(r => r.name !== '@everyone').map(r => (
                    <option key={r.id} value={r.id} className="bg-gray-900 text-white">@{r.name}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-white">Emoji Türü</label>
                <select
                  value={emojiType}
                  onChange={(e) => setEmojiType(e.target.value)}
                  className="w-full rounded-md border border-white/10 bg-black px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="custom" className="bg-gray-900 text-white">Sunucu Emojisi (Özel)</option>
                  <option value="standard" className="bg-gray-900 text-white">Standart Emoji (Varsayılan)</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-white">Emoji</label>
                {emojiType === 'custom' ? (
                  <select
                    value={selectedCustomEmojiId}
                    onChange={(e) => setSelectedCustomEmojiId(e.target.value)}
                    className="w-full rounded-md border border-white/10 bg-black px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    <option value="" className="bg-gray-900 text-gray-400">Özel Emoji Seçin</option>
                    {customEmojis.map(e => (
                      <option key={e.id} value={e.id} className="bg-gray-900 text-white">
                        :{e.name}:
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    placeholder="Örn: 🎮"
                    value={standardEmoji}
                    onChange={(e) => setStandardEmoji(e.target.value)}
                    className="w-full rounded-md border border-white/10 bg-black px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary placeholder:text-gray-600"
                  />
                )}
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" disabled={isSubmitting} className="w-full md:w-auto px-8">
                {isSubmitting ? 'Ekleniyor...' : 'Ekle ve Bota Tepki Attır'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Aktif Tepki Rolleri</CardTitle>
          <CardDescription>Şu anda çalışan tepki rol eşleştirmeleri, kanala göre gruplanmış.</CardDescription>
        </CardHeader>
        <CardContent>
          {activeRoles.length === 0 ? (
            <p className="text-gray-400 text-sm text-center py-4">Henüz tepki rol eklenmemiş.</p>
          ) : (() => {
            // Group by channel_id then message_id
            const grouped = {};
            activeRoles.forEach(ar => {
              const chId = ar.channel_id || 'unknown';
              if (!grouped[chId]) grouped[chId] = {};
              if (!grouped[chId][ar.message_id]) grouped[chId][ar.message_id] = [];
              grouped[chId][ar.message_id].push(ar);
            });

            return (
              <div className="space-y-6">
                {Object.entries(grouped).map(([chId, messages]: [string, any]) => {
                  const ch = channels.find(c => c.id === chId);
                  const channelName = ch ? `#${ch.name}` : `#bilinmeyen (${chId})`;
                  
                  return (
                    <div key={chId} className="border border-white/10 rounded-lg overflow-hidden">
                      {/* Channel Header */}
                      <div className="flex items-center gap-2 px-4 py-3 bg-white/5 border-b border-white/5">
                        <span className="text-lg">💬</span>
                        <span className="text-sm font-semibold text-white">{channelName}</span>
                        <span className="text-xs text-gray-500 ml-auto">
                          {Object.values(messages).flat().length} tepki rol
                        </span>
                      </div>
                      
                      {/* Messages under this channel */}
                      <div className="divide-y divide-white/5">
                        {Object.entries(messages).map(([msgId, items]: [string, any]) => (
                          <div key={msgId} className="px-4 py-3">
                            <p className="text-xs text-gray-500 mb-2 font-mono">Mesaj ID: {msgId}</p>
                            <div className="flex flex-wrap gap-2">
                              {items.map(ar => {
                                let displayEmoji = ar.emoji;
                                let emojiImg = null;
                                if (displayEmoji.includes(':')) {
                                  const split = displayEmoji.split(':');
                                  if (split.length >= 2) {
                                    emojiImg = `https://cdn.discordapp.com/emojis/${split[1]}.png?size=20`;
                                    displayEmoji = `:${split[0]}:`;
                                  }
                                }
                                
                                return (
                                  <div key={ar.id} className="flex items-center gap-2 bg-black border border-white/5 rounded-md px-3 py-2 hover:border-white/15 transition-colors group">
                                    {emojiImg ? (
                                      <img src={emojiImg} alt={displayEmoji} className="w-5 h-5" />
                                    ) : (
                                      <span className="text-lg">{displayEmoji}</span>
                                    )}
                                    <span className="text-xs text-primary font-medium">@{getRoleName(ar.role_id)}</span>
                                    <button
                                      onClick={() => handleDelete(ar.id)}
                                      className="ml-1 text-gray-600 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"
                                      title="Sil"
                                    >
                                      ✕
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </CardContent>
      </Card>
    </div>
  );
}
