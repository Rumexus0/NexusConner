'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { secureFetch } from '@/lib/secureFetch';

export default function CustomCommandsPage() {
  const { guildId } = useParams();
  const [commands, setCommands] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);
  const [success, setSuccess] = useState<any>(false);

  // New Command State
  const [newCommandName, setNewCommandName] = useState('');
  const [newCommandRoleId, setNewCommandRoleId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    fetchData();
  }, [guildId]);

  const fetchData = async () => {
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/custom-commands`);
      if (!res.ok) throw new Error('Veriler alınamadı');
      const json = await res.json();
      setCommands(json.commands || []);
      setRoles(json.roles || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAddCommand = async (e) => {
    e.preventDefault();
    if (!newCommandName || !newCommandRoleId) {
      setError('Komut adı ve rol seçimi zorunludur.');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setSuccess(false);

    try {
      const res = await secureFetch(`/api/guilds/${guildId}/custom-commands`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          commandName: newCommandName,
          roleId: newCommandRoleId
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Komut eklenemedi');

      setSuccess('Komut başarıyla eklendi!');
      setNewCommandName('');
      setNewCommandRoleId('');
      fetchData();
      
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteCommand = async (commandName) => {
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/custom-commands?commandName=${commandName}`, {
        method: 'DELETE',
      });

      if (!res.ok) throw new Error('Komut silinemedi');
      fetchData();
    } catch (err) {
      alert(err.message);
    }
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
          <h1 className="text-2xl font-bold text-white">Özel Komutlar</h1>
          <p className="text-sm text-gray-400 mt-1">Belirli bir komut yazıldığında etiketlenen kişiye rol verme sistemi oluşturun. (Örn: !vip @kişi)</p>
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
          <CardTitle>Yeni Komut Ekle</CardTitle>
          <CardDescription>Komut adı (ön eke gerek yok) ve verilecek rolü seçin.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAddCommand} className="flex flex-col md:flex-row gap-4 items-end">
            <div className="flex-1 space-y-2 w-full">
              <label className="text-sm font-medium text-white">Komut Adı</label>
              <input
                type="text"
                placeholder="Örn: vip"
                value={newCommandName}
                onChange={(e) => setNewCommandName(e.target.value)}
                className="w-full rounded-md border border-white/10 bg-black px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary placeholder:text-gray-600"
              />
            </div>
            <div className="flex-1 space-y-2 w-full">
              <label className="text-sm font-medium text-white">Verilecek Rol</label>
              <select
                value={newCommandRoleId}
                onChange={(e) => setNewCommandRoleId(e.target.value)}
                className="w-full rounded-md border border-white/10 bg-black px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="" className="bg-gray-900 text-gray-400">Rol Seçin</option>
                {roles.filter(r => r.name !== '@everyone').map(r => (
                  <option key={r.id} value={r.id} className="bg-gray-900 text-white">
                    @{r.name}
                  </option>
                ))}
              </select>
            </div>
            <Button type="submit" disabled={isSubmitting} className="w-full md:w-auto">
              {isSubmitting ? 'Ekleniyor...' : 'Ekle'}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Mevcut Özel Komutlar</CardTitle>
          <CardDescription>Sunucunuzda kayıtlı olan özel komutlar.</CardDescription>
        </CardHeader>
        <CardContent>
          {commands.length === 0 ? (
            <p className="text-gray-400 text-sm text-center py-4">Henüz özel komut oluşturulmamış.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left text-gray-400">
                <thead className="text-xs text-gray-400 uppercase bg-white/5">
                  <tr>
                    <th className="px-4 py-3 rounded-tl-lg">Komut</th>
                    <th className="px-4 py-3">Verilecek Rol</th>
                    <th className="px-4 py-3">Kullanım</th>
                    <th className="px-4 py-3 text-right rounded-tr-lg">İşlem</th>
                  </tr>
                </thead>
                <tbody>
                  {commands.map((cmd) => (
                    <tr key={cmd.command_name} className="border-b border-white/5 last:border-0 hover:bg-white/5 transition-colors">
                      <td className="px-4 py-3 font-medium text-white">!{cmd.command_name}</td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-1 bg-primary/20 text-primary rounded-md text-xs">
                          @{cmd.role_name}
                        </span>
                      </td>
                      <td className="px-4 py-3">{cmd.usage_count || 0} kez</td>
                      <td className="px-4 py-3 text-right">
                        <Button 
                          variant="destructive" 
                          size="sm"
                          onClick={() => handleDeleteCommand(cmd.command_name)}
                        >
                          Sil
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
