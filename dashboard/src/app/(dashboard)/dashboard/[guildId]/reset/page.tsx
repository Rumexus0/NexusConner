'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/providers/ToastProvider';
import { Input } from '@/components/ui/Input';
import { secureFetch } from '@/lib/secureFetch';
import { RefreshCw, AlertOctagon, Trash2, User, AlertTriangle } from 'lucide-react';
import { useEffect } from 'react';

export default function ResetPage() {
  const { guildId } = useParams();
  const { toast } = useToast();
  const [loading, setLoading] = useState<any>({});
  const [confirmState, setConfirmState] = useState<any>({});
  const [targetId, setTargetId] = useState('');
  const [users, setUsers] = useState<any[]>([]);

  useEffect(() => {
    async function fetchUsers() {
      try {
        const res = await secureFetch(`/api/guilds/${guildId}/reset`);
        if (!res.ok) return;
        const json = await res.json();
        if (json.users) setUsers(json.users);
      } catch (e) {}
    }
    fetchUsers();
  }, [guildId]);

  const handleReset = async (system) => {
    if (!confirmState[system]) {
      setConfirmState(prev => ({ ...prev, [system]: true }));
      setTimeout(() => setConfirmState(prev => ({ ...prev, [system]: false })), 5000);
      return;
    }

    setLoading(prev => ({ ...prev, [system]: true }));
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/reset`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ system, targetId: targetId.trim() || null })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Sıfırlama başarısız');
      
      toast({ title: 'Başarılı', description: `${json.deletedCount} kayıt silindi ve sistem sıfırlandı.`, type: 'success' });
      setConfirmState(prev => ({ ...prev, [system]: false }));
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setLoading(prev => ({ ...prev, [system]: false }));
    }
  };

  const systems = [
    { id: 'messages', name: 'Mesaj İstatistikleri', desc: 'Mesaj atma sayısını sıfırlar.', color: 'text-blue-400' },
    { id: 'voice', name: 'Ses İstatistikleri', desc: 'Ses kanallarındaki aktivite süresini sıfırlar.', color: 'text-emerald-400' },
    { id: 'levels', name: 'Seviye (Rank)', desc: 'Kazanılan seviye ve XP verilerini sıfırlar.', color: 'text-purple-400' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2"><RefreshCw className="h-6 w-6 text-red-500" /> Sistemi Sıfırla</h1>
        <p className="text-gray-400 mt-1">Veritabanı kayıtlarını kalıcı olarak siler. Bu işlem geri alınamaz!</p>
      </div>

      <Card className="border-red-500/20 bg-red-500/[0.02]">
        <CardContent className="p-4 flex items-start gap-3">
          <AlertOctagon className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
          <div className="text-sm text-gray-400">
            <strong className="text-red-400 block mb-1">DİKKAT: TEHLİKELİ BÖLGE</strong>
            Aşağıdaki butonlar ilgili sistemin veritabanı kayıtlarını kalıcı olarak siler. Tüm sunucuyu veya belirli bir kullanıcıyı seçebilirsiniz. Yanlışlıkla tıklamaları önlemek için butonlara iki kez tıklamanız gerekmektedir. İşlemler geri alınamaz.
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col sm:flex-row items-end gap-4 max-w-md">
        <div className="space-y-2 w-full relative">
          <label className="text-sm font-medium text-gray-300 flex items-center gap-2">
            <User className="w-4 h-4" /> Hedef Kullanıcı (İsteğe Bağlı)
          </label>
          <select
            value={targetId}
            onChange={(e) => setTargetId(e.target.value)}
            className="w-full appearance-none rounded-lg border border-white/10 bg-black py-2 pl-3 pr-8 text-sm text-white outline-none transition-colors focus:border-primary/50 focus:ring-1 focus:ring-primary/30"
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%236b7280' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`,
              backgroundRepeat: 'no-repeat',
              backgroundPosition: 'right 12px center',
            }}
          >
            <option value="">Tüm Sunucu İçin Sıfırla</option>
            {users.map(u => (
              <option key={u.id} value={u.id}>
                {u.username ? `${u.username} (${u.id})` : u.id}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {systems.map(sys => (
          <Card key={sys.id} className="border-white/5 bg-white/[0.02] hover:border-red-500/30 transition-all">
            <CardHeader className="pb-3">
              <CardTitle className={`text-base flex items-center gap-2 ${sys.color}`}>
                <Trash2 className="w-4 h-4" /> {sys.name}
              </CardTitle>
              <CardDescription className="h-10 text-xs">{sys.desc}</CardDescription>
            </CardHeader>
            <CardContent>
              <Button 
                className={`w-full ${confirmState[sys.id] ? 'bg-red-600 hover:bg-red-700 text-white' : 'bg-white/5 text-gray-300 hover:bg-white/10'}`}
                disabled={loading[sys.id]}
                onClick={() => handleReset(sys.id)}
              >
                {loading[sys.id] ? <Spinner size="sm" className="mr-2" /> : null}
                {confirmState[sys.id] ? 'Emin Misin? Onayla' : 'Sıfırla'}
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="pt-6 border-t border-white/10">
        <h2 className="text-xl font-bold text-red-500 flex items-center gap-2 mb-4">
          <AlertTriangle className="h-6 w-6" /> Tehlikeli İşlemler
        </h2>
        
        <Card className="border-red-500/50 bg-red-950/20 shadow-lg shadow-red-900/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-red-400 flex items-center gap-2">
              <AlertOctagon className="w-5 h-5" /> Fabrika Ayarlarına Dön
            </CardTitle>
            <CardDescription className="text-red-300/70">
              Botun bu sunucudaki TÜM ayarlarını, loglarını, özel komutlarını, biletlerini ve istatistiklerini siler. Sunucu ilk eklendiği güne döner. 
              <strong> Bu işlem geri alınamaz ve sadece yöneticiler yapabilir!</strong>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button 
              className={`w-full sm:w-auto font-bold ${confirmState['factory_reset'] ? 'bg-red-600 hover:bg-red-700 text-white border border-red-500 animate-pulse' : 'bg-red-500/20 text-red-400 hover:bg-red-500/30 border border-red-500/30'}`}
              disabled={loading['factory_reset']}
              onClick={() => handleReset('factory_reset')}
            >
              {loading['factory_reset'] ? <Spinner size="sm" className="mr-2" /> : null}
              {confirmState['factory_reset'] ? 'Emin Misin? Onayla (TÜM VERİLER SİLİNECEK)' : 'Fabrika Ayarlarına Dön'}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
