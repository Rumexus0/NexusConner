'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/providers/ToastProvider';
import { ScrollText, ChevronLeft, ChevronRight, Clock, Settings2, Shield, Gavel, Star, Ticket, Users, Bell, Zap } from 'lucide-react';
import { secureFetch } from '@/lib/secureFetch';

const ACTION_LABELS = {
  settings_update: { label: 'Ayar Güncelleme', variant: 'info', icon: Settings2 },
  moderation_update: { label: 'Moderasyon', variant: 'warning', icon: Shield },
  levels_update: { label: 'Level Ayarı', variant: 'discord', icon: Star },
  tickets_update: { label: 'Ticket Ayarı', variant: 'neutral', icon: Ticket },
  protection_update: { label: 'Koruma Güncelleme', variant: 'destructive', icon: Shield },
  log_channel_update: { label: 'Log Kanalı', variant: 'info', icon: Bell },
  welcome_update: { label: 'Karşılama Ayarı', variant: 'success', icon: Users },
  command_settings_update: { label: 'Komut Ayarı', variant: 'discord', icon: Zap },
  penalty_settings_update: { label: 'Ceza Ayarı', variant: 'warning', icon: Gavel },
  registration_update: { label: 'Kayıt Ayarı', variant: 'neutral', icon: Users },
};

function formatDetails(details) {
  if (!details) return null;
  try {
    const obj = typeof details === 'string' ? JSON.parse(details) : details;
    const entries = Object.entries(obj);
    if (entries.length === 0) return null;
    return entries.map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(' • ');
  } catch {
    return String(details);
  }
}

export default function LogsPage() {
  const params = useParams();
  const guildId = params.guildId;
  const { toast } = useToast();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  const fetchData = async (p = 1) => {
    try {
      setLoading(true);
      const res = await secureFetch(`/api/guilds/${guildId}/logs?page=${p}&limit=25`);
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

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white">Panel Geçmişi</h1>
        <p className="text-gray-400">Dashboard üzerinden yapılan tüm değişikliklerin kronolojik kaydı.</p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <ScrollText className="h-5 w-5 text-blue-400" />
              İşlem Geçmişi
              {data && <Badge variant="info">{data.totalCount || 0} kayıt</Badge>}
            </CardTitle>
            {data && (
              <p className="text-xs text-gray-500">
                Sayfa {page} / {data.totalPages || 1}
              </p>
            )}
          </div>
          <CardDescription>Panelden yapılan ayar değişiklikleri, moderasyon işlemleri ve diğer eylemler.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex h-32 items-center justify-center"><Spinner /></div>
          ) : !data?.logs?.length ? (
            <div className="py-12 text-center">
              <ScrollText className="mx-auto mb-3 h-12 w-12 text-gray-600" />
              <p className="text-sm text-gray-500">Henüz log kaydı bulunmuyor.</p>
              <p className="text-xs text-gray-600 mt-1">Panelden bir ayar değiştirdiğinizde burada görünecektir.</p>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                {data.logs.map((log) => {
                  const actionInfo = ACTION_LABELS[log.action] || { label: log.action, variant: 'neutral', icon: Clock };
                  const ActionIcon = actionInfo.icon;
                  const detailStr = formatDetails(log.details);
                  
                  return (
                    <div key={log.id} className="flex items-start gap-4 rounded-lg border border-white/5 bg-black/20 p-4 transition-colors hover:bg-black">
                      <div className="mt-0.5 rounded-full bg-white/5 p-2 shrink-0">
                        <ActionIcon className="h-4 w-4 text-gray-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={actionInfo.variant}>{actionInfo.label}</Badge>
                          <span className="text-xs text-gray-500">
                            {new Date(log.created_at).toLocaleString('tr-TR', {
                              day: '2-digit', month: '2-digit', year: 'numeric',
                              hour: '2-digit', minute: '2-digit'
                            })}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-gray-300">
                          Kullanıcı: <span className="font-mono text-white bg-white/5 px-1.5 py-0.5 rounded text-xs">{log.user_id}</span>
                        </p>
                        {detailStr && (
                          <p className="mt-1 text-xs text-gray-500 bg-black rounded px-2 py-1 border border-white/5 truncate">
                            {detailStr}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Pagination */}
              <div className="mt-6 flex items-center justify-between border-t border-white/5 pt-4">
                <p className="text-sm text-gray-500">
                  Toplam {data.totalCount || 0} kayıt • Sayfa {page} / {data.totalPages || 1}
                </p>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => fetchData(page - 1)}>
                    <ChevronLeft className="h-4 w-4 mr-1" /> Önceki
                  </Button>
                  <Button variant="outline" size="sm" disabled={page >= (data.totalPages || 1)} onClick={() => fetchData(page + 1)}>
                    Sonraki <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

