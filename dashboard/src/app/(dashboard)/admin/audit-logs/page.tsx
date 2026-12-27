'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/providers/ToastProvider';
import { secureFetch } from '@/lib/secureFetch';
import { History, Search } from 'lucide-react';

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const { toast } = useToast();

  const fetchLogs = async () => {
    try {
      const res = await secureFetch('/api/admin/audit-logs?limit=200');
      if (!res.ok) throw new Error('Veriler alınamadı');
      const data = await res.json();
      setLogs(data.logs || []);
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  if (loading) {
    return <div className="flex h-[60vh] items-center justify-center"><Spinner size="lg" /></div>;
  }

  // Arama filtresi
  const filteredLogs = logs.filter(log => 
    (log.discord_id && log.discord_id.includes(search)) ||
    (log.ip_address && log.ip_address.includes(search)) ||
    (log.action && log.action.toLowerCase().includes(search.toLowerCase())) ||
    (log.event_type && log.event_type.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="space-y-8 animate-fadeIn">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight flex items-center gap-3">
            <History className="h-8 w-8 text-blue-500" /> Güvenlik Kayıtları
          </h1>
          <p className="text-sm text-gray-400 mt-2">Sistemdeki girişler ve diğer güvenlik etkinlikleri üzerinden IP adreslerini görüntüleyin.</p>
        </div>
        
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
          <input 
            type="text" 
            placeholder="IP veya ID Ara..." 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-lg border border-white/10 bg-black/40 text-sm text-white focus:border-primary/50 outline-none transition-colors"
          />
        </div>
      </div>

      <Card className="border-white/5 bg-white/[0.02]">
        <CardHeader>
          <CardTitle>Son Etkinlikler</CardTitle>
        </CardHeader>
        <CardContent>
          {filteredLogs.length === 0 ? (
            <div className="text-center py-12 text-gray-500">Hiç kayıt bulunamadı.</div>
          ) : (
            <div className="relative overflow-x-auto rounded-lg border border-white/5">
              <table className="w-full text-left text-sm text-gray-400">
                <thead className="bg-white/[0.02] text-xs uppercase text-gray-300">
                  <tr>
                    <th className="px-6 py-4">Tarih</th>
                    <th className="px-6 py-4">Olay Tipi</th>
                    <th className="px-6 py-4">IP Adresi</th>
                    <th className="px-6 py-4">Discord ID</th>
                    <th className="px-6 py-4">İşlem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filteredLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-white/[0.02]">
                      <td className="px-6 py-4 whitespace-nowrap">
                        {new Intl.DateTimeFormat('tr-TR', { 
                          day: '2-digit', month: 'short', year: 'numeric', 
                          hour: '2-digit', minute: '2-digit', second: '2-digit' 
                        }).format(new Date(log.created_at))}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-2 py-1 rounded text-xs font-medium ${
                          log.severity === 'alert' || log.severity === 'critical' ? 'bg-red-500/20 text-red-400' :
                          log.severity === 'warning' ? 'bg-yellow-500/20 text-yellow-400' :
                          'bg-blue-500/20 text-blue-400'
                        }`}>
                          {log.event_type}
                        </span>
                      </td>
                      <td className="px-6 py-4 font-mono text-white">{log.ip_address}</td>
                      <td className="px-6 py-4">{log.discord_id || '-'}</td>
                      <td className="px-6 py-4 truncate max-w-xs" title={log.action}>{log.action}</td>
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
