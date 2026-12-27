'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { secureFetch } from '@/lib/secureFetch';

export default function ServerStatsPage() {
  const { guildId } = useParams();
  const [data, setData] = useState({ settings: {}, categories: [], channels: [] });
  const [original, setOriginal] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<any>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await secureFetch(`/api/guilds/${guildId}/server-stats`);
        if (!res.ok) throw new Error('Veriler alınamadı');
        const json = await res.json();
        setData(json);
        setOriginal(json.settings);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [guildId]);

  const hasChanges = JSON.stringify(data.settings) !== JSON.stringify(original);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSuccess(false);

    try {
      const res = await secureFetch(`/api/guilds/${guildId}/server-stats`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data.settings),
      });

      if (!res.ok) throw new Error('Ayarlar kaydedilemedi');
      setOriginal(data.settings);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const SelectChannel = ({ label, field, isCategory = false }) => (
    <div className="space-y-2">
      <label className="text-sm font-medium text-white">{label}</label>
      <select
        value={data.settings[field] || ''}
        onChange={(e) => setData(prev => ({
          ...prev,
          settings: { ...prev.settings, [field]: e.target.value || null }
        }))}
        className="w-full rounded-md border border-white/10 bg-black px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary"
      >
        <option value="" className="bg-gray-900 text-gray-400">Seçin (Kapalı)</option>
        {(isCategory ? data.categories : data.channels)?.map(c => (
          <option key={c.id} value={c.id} className="bg-gray-900 text-white">
            {isCategory ? '📂' : (c.type === 2 ? '🔊' : '#')} {c.name}
          </option>
        ))}
      </select>
    </div>
  );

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
          <h1 className="text-2xl font-bold text-white">Sunucu İstatistikleri</h1>
          <p className="text-sm text-gray-400 mt-1">Sunucunuzun istatistiklerini (üye sayısı, aktiflik vs.) gösteren kanalları ayarlayın.</p>
        </div>
        <Button
          onClick={handleSave}
          disabled={!hasChanges || saving}
          className="min-w-[120px]"
        >
          {saving ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
        </Button>
      </div>

      {error && (
        <div className="p-4 rounded-md bg-red-500/10 border border-red-500/20 text-red-400">
          {error}
        </div>
      )}

      {success && (
        <div className="p-4 rounded-md bg-green-500/10 border border-green-500/20 text-green-400">
          Ayarlar başarıyla kaydedildi!
        </div>
      )}

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Temel İstatistikler</CardTitle>
            <CardDescription>Ana istatistik kanalları ve kategori ayarı.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <SelectChannel label="📊 Sunucu İstatistikleri (Kategori)" field="categoryId" isCategory={true} />
            <SelectChannel label="🔊 Aktif Üye • 1 / 6 (Ses Kanalı)" field="memberChannelId" />
            <SelectChannel label="🔊 🟢 0 ⛔ 0 🌙 1 (Ses Kanalı)" field="statusChannelId" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
