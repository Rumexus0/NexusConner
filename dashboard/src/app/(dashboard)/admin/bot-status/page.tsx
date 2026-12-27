'use client';

import { useEffect, useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/providers/ToastProvider';
import { secureFetch } from '@/lib/secureFetch';
import {
  Monitor, Wifi, Server, Terminal, Database, Settings,
  Clock, Cpu, HardDrive, Users, Crown, Zap, ChevronDown,
  ChevronUp, Globe, Hash, Shield, RefreshCw, Activity, Layers,
  Music, Radio, Disc, Sparkles, Link2, CheckCircle2, XCircle,
  Search, ExternalLink, Sliders, Box, AlertTriangle, AlertCircle,
  Copy, Check, History, Filter
} from 'lucide-react';
import { Button } from '@/components/ui/Button';

function formatDuration(seconds) {
  if (!seconds || isNaN(seconds)) return '-';
  const sec = Math.floor(seconds);
  const days = Math.floor(sec / 86400);
  const hours = Math.floor((sec % 86400) / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const parts = [];
  if (days > 0) parts.push(`${days}g`);
  if (hours > 0) parts.push(`${hours}s`);
  if (minutes > 0) parts.push(`${minutes}dk`);
  if (s > 0 || parts.length === 0) parts.push(`${s}sn`);
  return parts.join(' ');
}

function formatDate(timestampOrIso) {
  if (!timestampOrIso) return '-';
  const date = typeof timestampOrIso === 'number' ? new Date(timestampOrIso) : new Date(timestampOrIso);
  if (isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('tr-TR', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  }).format(date);
}

function StatusDot({ active }) {
  return (
    <span className="relative flex h-3 w-3">
      {active && (
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
      )}
      <span className={`relative inline-flex rounded-full h-3 w-3 ${active ? 'bg-green-500' : 'bg-red-500'}`} />
    </span>
  );
}

// Kategori Renkleri & İkonları
const categoryConfig = {
  Genel: { color: 'text-blue-400 bg-blue-500/10 border-blue-500/20' },
  Moderasyon: { color: 'text-red-400 bg-red-500/10 border-red-500/20' },
  Ekonomi: { color: 'text-amber-400 bg-amber-500/10 border-amber-500/20' },
  Kayit: { color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20' },
  Level: { color: 'text-purple-400 bg-purple-500/10 border-purple-500/20' },
  Log: { color: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20' },
  Oyun: { color: 'text-pink-400 bg-pink-500/10 border-pink-500/20' },
  Rol: { color: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20' },
  Sosyal: { color: 'text-orange-400 bg-orange-500/10 border-orange-500/20' },
  Ticket: { color: 'text-teal-400 bg-teal-500/10 border-teal-500/20' },
  UyariCeza: { color: 'text-rose-400 bg-rose-500/10 border-rose-500/20' },
  Muzik: { color: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20' },
  Sistemler: { color: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20' },
  Istatistik: { color: 'text-sky-400 bg-sky-500/10 border-sky-500/20' }
};

export default function BotStatusPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  
  // Tab states
  const [activeBotTab, setActiveBotTab] = useState('all'); // all, conner, music
  const [commandBotSelect, setCommandBotSelect] = useState('conner'); // conner, music
  const [commandTypeSelect, setCommandTypeSelect] = useState('slash'); // slash, message
  const [commandSearch, setCommandSearch] = useState('');
  const [expandedCategory, setExpandedCategory] = useState<any>(null);
  const [expandAllCategories, setExpandAllCategories] = useState(false);
  const [serverSearch, setServerSearch] = useState('');
  const [showAllServers, setShowAllServers] = useState(false);
  const [tableSearch, setTableSearch] = useState('');
  const [copiedId, setCopiedId] = useState<any>(null);
  
  const { toast } = useToast();

  const handleCopy = (text) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedId(text);
    setTimeout(() => setCopiedId(null), 2000);
    toast({ title: 'Kopyalandı', description: `ID panoya kopyalandı: ${text}`, type: 'success' });
  };

  const fetchData = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const res = await secureFetch('/api/admin/bot-status');
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Veriler alınamadı');
      }
      const result = await res.json();
      setData(result);
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="flex h-[70vh] flex-col items-center justify-center gap-4">
        <Spinner size="lg" />
        <p className="text-sm text-gray-400 animate-pulse">Sistem donanımı, botlar ve tüm veritabanları taranıyor...</p>
      </div>
    );
  }

  if (!data) return null;

  const hardware = data.hardware || {};
  const bots = data.bots || {};
  const conner = bots.conner || { info: {}, servers: { count: 0, totalMembers: 0, list: [] }, commands: { slash: {}, message: {}, totalCount: 0 }, systems: [] };
  const music = bots.music || { info: {}, servers: { count: 0, totalMembers: 0, list: [] }, commands: { slash: {}, message: {}, totalCount: 0 }, systems: [] };
  const databases = data.databases || { main: {}, music: {}, tickets: {}, giveaways: {} };
  const apis = data.apis || {};
  const activities = data.activities || { recentAudits: [], recentWarnings: [], recentSnipes: [] };

  // Sunucu listesi filtreleme
  const getAllServers = () => {
    const list = [];
    if (activeBotTab === 'all' || activeBotTab === 'conner') {
      (conner.servers?.list || []).forEach(g => {
        list.push({ ...g, botType: 'conner', botLabel: 'NexusConner' });
      });
    }
    if (activeBotTab === 'all' || activeBotTab === 'music') {
      (music.servers?.list || []).forEach(g => {
        const existing = list.find(item => item.id === g.id);
        if (existing) {
          existing.bothBots = true;
        } else {
          list.push({ ...g, botType: 'music', botLabel: 'NexusMusic' });
        }
      });
    }

    if (!serverSearch.trim()) return list;
    return list.filter(g => 
      (g.name || '').toLowerCase().includes(serverSearch.toLowerCase()) || 
      (g.id || '').includes(serverSearch)
    );
  };

  const filteredServers = getAllServers();
  const visibleServers = showAllServers ? filteredServers : filteredServers.slice(0, 8);

  // Komut listesi filtreleme
  const currentBotCommands = commandBotSelect === 'conner' ? conner.commands : music.commands;
  const currentCommandSet = (commandTypeSelect === 'slash' ? currentBotCommands?.slash : currentBotCommands?.message) || {};
  const currentPrefix = commandBotSelect === 'conner' ? (conner.config?.bot?.prefix || '.') : (music.config?.bot?.prefix || 'n+');

  // Arama filtresi uygulanmış komutlar
  const filteredCommandCategories = Object.entries(currentCommandSet).reduce((acc, [category, cmds]) => {
    const commandList = Array.isArray(cmds) ? cmds : [];
    if (!commandSearch.trim()) {
      acc[category] = commandList;
      return acc;
    }
    const q = commandSearch.toLowerCase();
    const matched = commandList.filter(cmd => 
      cmd.name.toLowerCase().includes(q) || 
      category.toLowerCase().includes(q)
    );
    if (matched.length > 0) {
      acc[category] = matched;
    }
    return acc;
  }, {});

  const totalFilteredCommands = Object.values(filteredCommandCategories).reduce((s: number, c: any) => s + c.length, 0);

  // Bot seçici tıklama
  const selectBotFocus = (botKey) => {
    if (activeBotTab === botKey) {
      setActiveBotTab('all');
    } else {
      setActiveBotTab(botKey);
      setCommandBotSelect(botKey);
    }
  };

  return (
    <div className="space-y-8 animate-fadeIn pb-12">
      {/* ═══════════════════════════════════════════════ */}
      {/* BAŞLIK & YENİLEME                               */}
      {/* ═══════════════════════════════════════════════ */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-white/5 pb-6">
        <div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight flex items-center gap-3">
            <Sliders className="h-8 w-8 text-violet-400" />
            Bot & Sistem Kontrol Merkezi
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            NexusConner ve NexusMusic botlarının, donanım kaynaklarının ve veritabanlarının tam teşekküllü canlı kontrol paneli.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start">
          <Button
            variant="ghost"
            className="text-gray-300 hover:text-white hover:bg-white/10 border border-white/10"
            onClick={() => fetchData(true)}
            disabled={refreshing}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${refreshing ? 'animate-spin text-violet-400' : ''}`} />
            Yenile
          </Button>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════ */}
      {/* İKİ BOTUN BİRDEN TIKLANABİLİR HERO KARTLARI     */}
      {/* ═══════════════════════════════════════════════ */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-gray-400 uppercase tracking-wider">
            Bot Odak Modu: Bir bot kartına tıklayarak tüm sayfayı o bota göre filtreleyin
          </span>
          {activeBotTab !== 'all' && (
            <button
              onClick={() => setActiveBotTab('all')}
              className="text-xs text-violet-400 hover:underline flex items-center gap-1"
            >
              Filtreyi Sıfırla (Tümünü Göster)
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* BOT 1: NexusConner */}
          <div
            onClick={() => selectBotFocus('conner')}
            className={`cursor-pointer rounded-2xl border transition-all duration-300 overflow-hidden relative ${
              activeBotTab === 'conner' 
                ? 'border-violet-500 bg-violet-500/[0.08] ring-2 ring-violet-500/40 shadow-xl shadow-violet-500/10' 
                : 'border-white/10 bg-white/[0.02] hover:bg-white/[0.04] hover:border-violet-500/30'
            }`}
          >
            <div className="absolute top-0 right-0 p-4">
              <span className="text-[11px] font-mono tracking-wider uppercase px-2.5 py-1 rounded-full bg-violet-500/20 text-violet-300 border border-violet-500/30">
                Ana Moderasyon Botu
              </span>
            </div>

            <div className="p-6">
              <div className="flex items-center gap-4">
                <div className="relative">
                  {conner.info?.avatar ? (
                    <img src={conner.info.avatar} alt={conner.info.name} className="h-20 w-20 rounded-2xl border-2 border-violet-500/30 shadow-xl" />
                  ) : (
                    <div className="h-20 w-20 rounded-2xl bg-violet-500/20 flex items-center justify-center border-2 border-violet-500/30">
                      <Monitor className="h-10 w-10 text-violet-400" />
                    </div>
                  )}
                  <div className="absolute -bottom-1 -right-1">
                    <StatusDot active={conner.info?.online} />
                  </div>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h2 className="text-2xl font-bold text-white truncate">{conner.info?.name || 'NexusConner'}</h2>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                      conner.info?.online ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
                    }`}>
                      {conner.info?.online ? 'Çevrimiçi' : 'Çevrimdışı'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 mt-0.5">
                    <p className="text-xs text-gray-500 font-mono">ID: {conner.info?.id || '-'}</p>
                    {conner.info?.id && (
                      <button
                        onClick={(e) => { e.stopPropagation(); handleCopy(conner.info.id); }}
                        className="text-gray-500 hover:text-white"
                        title="ID Kopyala"
                      >
                        {copiedId === conner.info.id ? <Check className="h-3 w-3 text-green-400" /> : <Copy className="h-3 w-3" />}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-3 mt-2 text-xs text-gray-400">
                    <span className="flex items-center gap-1 font-mono text-green-400 font-semibold">
                      <Wifi className="h-3.5 w-3.5" /> {conner.info?.ping || '-'}
                    </span>
                    <span>•</span>
                    <span>Prefix: <b className="text-white font-mono bg-white/10 px-1.5 py-0.5 rounded">{conner.config?.bot?.prefix || '.'}</b></span>
                    <span>•</span>
                    <span>AutoDeploy: <b className="text-gray-300">{conner.config?.settings?.autoDeploySlash ? 'Açık' : 'Kapalı'}</b></span>
                  </div>
                </div>
              </div>

              {/* Metrikler */}
              <div className="grid grid-cols-3 gap-3 mt-5 pt-4 border-t border-white/5">
                <div className="p-2.5 rounded-xl bg-white/[0.03] text-center">
                  <p className="text-xs text-gray-400">Sunucu</p>
                  <p className="text-lg font-bold text-white mt-0.5">{conner.servers?.count || 0}</p>
                </div>
                <div className="p-2.5 rounded-xl bg-white/[0.03] text-center">
                  <p className="text-xs text-gray-400">Toplam Üye</p>
                  <p className="text-lg font-bold text-violet-300 mt-0.5">{conner.servers?.totalMembers?.toLocaleString('tr-TR') || 0}</p>
                </div>
                <div className="p-2.5 rounded-xl bg-white/[0.03] text-center">
                  <p className="text-xs text-gray-400">Komutlar</p>
                  <p className="text-lg font-bold text-yellow-300 mt-0.5">{conner.commands?.totalCount || 0}</p>
                </div>
              </div>
            </div>
          </div>

          {/* BOT 2: NexusMusic */}
          <div
            onClick={() => selectBotFocus('music')}
            className={`cursor-pointer rounded-2xl border transition-all duration-300 overflow-hidden relative ${
              activeBotTab === 'music' 
                ? 'border-cyan-500 bg-cyan-500/[0.08] ring-2 ring-cyan-500/40 shadow-xl shadow-cyan-500/10' 
                : 'border-white/10 bg-white/[0.02] hover:bg-white/[0.04] hover:border-cyan-500/30'
            }`}
          >
            <div className="absolute top-0 right-0 p-4">
              <span className="text-[11px] font-mono tracking-wider uppercase px-2.5 py-1 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                Müzik & Ses Botu
              </span>
            </div>

            <div className="p-6">
              <div className="flex items-center gap-4">
                <div className="relative">
                  {music.info?.avatar ? (
                    <img src={music.info.avatar} alt={music.info.name} className="h-20 w-20 rounded-2xl border-2 border-cyan-500/30 shadow-xl" />
                  ) : (
                    <div className="h-20 w-20 rounded-2xl bg-cyan-500/20 flex items-center justify-center border-2 border-cyan-500/30">
                      <Music className="h-10 w-10 text-cyan-400" />
                    </div>
                  )}
                  <div className="absolute -bottom-1 -right-1">
                    <StatusDot active={music.info?.online} />
                  </div>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h2 className="text-2xl font-bold text-white truncate">{music.info?.name || 'NexusMusic'}</h2>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                      music.info?.online ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
                    }`}>
                      {music.info?.online ? 'Çevrimiçi' : 'Çevrimdışı'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 mt-0.5">
                    <p className="text-xs text-gray-500 font-mono">ID: {music.info?.id || '-'}</p>
                    {music.info?.id && (
                      <button
                        onClick={(e) => { e.stopPropagation(); handleCopy(music.info.id); }}
                        className="text-gray-500 hover:text-white"
                        title="ID Kopyala"
                      >
                        {copiedId === music.info.id ? <Check className="h-3 w-3 text-green-400" /> : <Copy className="h-3 w-3" />}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-3 mt-2 text-xs text-gray-400">
                    <span className="flex items-center gap-1 font-mono text-green-400 font-semibold">
                      <Wifi className="h-3.5 w-3.5" /> {music.info?.ping || '-'}
                    </span>
                    <span>•</span>
                    <span>Prefix: <b className="text-white font-mono bg-white/10 px-1.5 py-0.5 rounded">{music.config?.bot?.prefix || 'n+'}</b></span>
                    <span>•</span>
                    <span>Engine: <b className="text-cyan-300">Discord-Player v7</b></span>
                  </div>
                </div>
              </div>

              {/* Metrikler */}
              <div className="grid grid-cols-3 gap-3 mt-5 pt-4 border-t border-white/5">
                <div className="p-2.5 rounded-xl bg-white/[0.03] text-center">
                  <p className="text-xs text-gray-400">Sunucu</p>
                  <p className="text-lg font-bold text-white mt-0.5">{music.servers?.count || 0}</p>
                </div>
                <div className="p-2.5 rounded-xl bg-white/[0.03] text-center">
                  <p className="text-xs text-gray-400">Toplam Üye</p>
                  <p className="text-lg font-bold text-cyan-300 mt-0.5">{music.servers?.totalMembers?.toLocaleString('tr-TR') || 0}</p>
                </div>
                <div className="p-2.5 rounded-xl bg-white/[0.03] text-center">
                  <p className="text-xs text-gray-400">Müzik Komutları</p>
                  <p className="text-lg font-bold text-yellow-300 mt-0.5">{music.commands?.totalCount || 0}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════ */}
      {/* SİSTEM DONANIM VE KAYNAKLAR (CPU, RAM, OS)     */}
      {/* ═══════════════════════════════════════════════ */}
      <div>
        <h2 className="text-xl font-bold text-white flex items-center gap-2 mb-4">
          <Cpu className="h-5 w-5 text-indigo-400" />
          Sunucu Donanımı ve Sistem Kaynakları
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* RAM Kullanımı */}
          <Card className="border-white/10 bg-white/[0.02]">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium text-gray-400">Bellek (RAM) Durumu</CardTitle>
                <HardDrive className="h-4 w-4 text-violet-400" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline justify-between">
                <div className="text-2xl font-bold text-white">%{hardware.memory?.percent || 0}</div>
                <div className="text-xs text-gray-400">{hardware.memory?.used || '0 MB'} / {hardware.memory?.total || '0 MB'}</div>
              </div>
              {/* Progress Bar */}
              <div className="w-full bg-white/10 rounded-full h-2 mt-3 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    (hardware.memory?.percent || 0) > 85 ? 'bg-red-500' :
                    (hardware.memory?.percent || 0) > 65 ? 'bg-yellow-500' : 'bg-violet-500'
                  }`}
                  style={{ width: `${hardware.memory?.percent || 0}%` }}
                />
              </div>
              <p className="text-[11px] text-gray-500 mt-2">Boş Bellek: {hardware.memory?.free || '0 MB'}</p>
            </CardContent>
          </Card>

          {/* İşlemci (CPU) */}
          <Card className="border-white/10 bg-white/[0.02]">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium text-gray-400">İşlemci (CPU)</CardTitle>
                <Cpu className="h-4 w-4 text-cyan-400" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-xl font-bold text-white truncate" title={hardware.cpu?.model}>
                {(hardware.cpu?.model || 'Bilinmeyen CPU').split('@')[0]}
              </div>
              <div className="flex items-center gap-3 mt-2 text-xs text-gray-400">
                <span>{hardware.cpu?.cores || 1} Çekirdek</span>
                <span>•</span>
                <span>{hardware.cpu?.speed || '-'}</span>
              </div>
              <p className="text-[11px] text-gray-500 mt-2 font-mono">Platform: {hardware.os?.platform} ({hardware.os?.arch})</p>
            </CardContent>
          </Card>

          {/* Çalışma Süresi (Uptime) */}
          <Card className="border-white/10 bg-white/[0.02]">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium text-gray-400">Çalışma Süresi (Uptime)</CardTitle>
                <Clock className="h-4 w-4 text-emerald-400" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-xl font-bold text-white">
                {formatDuration(hardware.os?.systemUptimeSeconds)}
              </div>
              <p className="text-xs text-gray-400 mt-1">
                Node Process: <b className="text-emerald-400">{formatDuration(hardware.os?.nodeUptimeSeconds)}</b>
              </p>
              <p className="text-[11px] text-gray-500 mt-2">Sunucu Adı: {hardware.os?.hostname || 'localhost'}</p>
            </CardContent>
          </Card>

          {/* Node.js & Heap Memory */}
          <Card className="border-white/10 bg-white/[0.02]">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium text-gray-400">Node.js Süreci</CardTitle>
                <Activity className="h-4 w-4 text-amber-400" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-xl font-bold text-white">
                {hardware.os?.nodeVersion || 'v20+'}
              </div>
              <div className="flex items-center justify-between text-xs text-gray-400 mt-2">
                <span>Heap Kullanımı:</span>
                <span className="font-mono text-amber-300">{hardware.memory?.processHeapUsed || '0 MB'}</span>
              </div>
              <div className="flex items-center justify-between text-xs text-gray-400 mt-1">
                <span>Toplam RSS:</span>
                <span className="font-mono text-gray-300">{hardware.memory?.processRss || '0 MB'}</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════ */}
      {/* BULUNDUKLARI TÜM SUNUCULAR                     */}
      {/* ═══════════════════════════════════════════════ */}
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
          <div>
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <Globe className="h-5 w-5 text-blue-400" />
              Tüm Sunucular
              <span className="text-sm font-normal text-gray-500 ml-2">({filteredServers.length} sunucu)</span>
            </h2>
          </div>

          <div className="flex items-center gap-3">
            {/* Arama */}
            <div className="relative w-64">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-500" />
              <input
                type="text"
                placeholder="Sunucu adı veya ID ara..."
                value={serverSearch}
                onChange={(e) => setServerSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-white/10 bg-white/[0.03] text-sm text-white placeholder-gray-500 outline-none focus:border-violet-500"
              />
            </div>

            {/* Bot Filtresi */}
            <div className="flex rounded-lg border border-white/10 p-0.5 bg-white/[0.02]">
              <button
                onClick={() => setActiveBotTab('all')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${
                  activeBotTab === 'all' ? 'bg-violet-500 text-white' : 'text-gray-400 hover:text-white'
                }`}
              >
                Tümü
              </button>
              <button
                onClick={() => setActiveBotTab('conner')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${
                  activeBotTab === 'conner' ? 'bg-violet-500 text-white' : 'text-gray-400 hover:text-white'
                }`}
              >
                NexusConner
              </button>
              <button
                onClick={() => setActiveBotTab('music')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${
                  activeBotTab === 'music' ? 'bg-cyan-500 text-white' : 'text-gray-400 hover:text-white'
                }`}
              >
                NexusMusic
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {visibleServers.map((guild) => (
            <Card key={`${guild.botType}_${guild.id}`} className="border-white/10 bg-white/[0.02] hover:bg-white/[0.05] transition-all">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  {guild.icon ? (
                    <img src={guild.icon} alt={guild.name} className="h-12 w-12 rounded-xl border border-white/10" />
                  ) : (
                    <div className="h-12 w-12 rounded-xl bg-gray-800 flex items-center justify-center border border-white/10 text-white font-bold text-lg">
                      {(guild.name || 'S').charAt(0)}
                    </div>
                  )}

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-sm font-semibold text-white truncate" title={guild.name}>
                        {guild.name}
                      </h3>
                      {guild.owner && <Crown className="h-3.5 w-3.5 text-yellow-400 shrink-0" aria-label="Sunucu Sahibi" />}
                    </div>
                    <div className="flex items-center gap-1 mt-0.5">
                      <p className="text-[11px] text-gray-500 font-mono truncate">{guild.id}</p>
                      <button
                        onClick={() => handleCopy(guild.id)}
                        className="text-gray-500 hover:text-white shrink-0"
                        title="Sunucu ID Kopyala"
                      >
                        {copiedId === guild.id ? <Check className="h-3 w-3 text-green-400" /> : <Copy className="h-3 w-3" />}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between mt-3 pt-3 border-t border-white/5 text-xs text-gray-400">
                  <span className="flex items-center gap-1">
                    <Users className="h-3.5 w-3.5 text-gray-400" />
                    {guild.memberCount?.toLocaleString('tr-TR') || 0} üye
                  </span>
                  {guild.onlineCount > 0 && (
                    <span className="flex items-center gap-1 text-green-400 font-mono">
                      <Activity className="h-3.5 w-3.5" />
                      {guild.onlineCount} online
                    </span>
                  )}
                </div>

                {/* Bot Rozeti */}
                <div className="mt-2.5 flex items-center gap-1">
                  {guild.bothBots ? (
                    <span className="text-[10px] px-2 py-0.5 rounded bg-gradient-to-r from-violet-500/20 to-cyan-500/20 text-white border border-white/10">
                      NexusConner & NexusMusic
                    </span>
                  ) : (
                    <span className={`text-[10px] px-2 py-0.5 rounded ${
                      guild.botType === 'music' 
                        ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30' 
                        : 'bg-violet-500/20 text-violet-300 border border-violet-500/30'
                    }`}>
                      {guild.botLabel}
                    </span>
                  )}
                  {guild.boostLevel > 0 && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-pink-500/20 text-pink-300 border border-pink-500/30">
                      Tier {guild.boostLevel}
                    </span>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {filteredServers.length > 8 && (
          <div className="flex justify-center mt-4">
            <Button
              variant="ghost"
              className="text-gray-400 hover:text-white"
              onClick={() => setShowAllServers(!showAllServers)}
            >
              {showAllServers ? (
                <>
                  <ChevronUp className="h-4 w-4 mr-2" /> Daha Az Göster
                </>
              ) : (
                <>
                  <ChevronDown className="h-4 w-4 mr-2" /> Tümünü Göster ({filteredServers.length} Sunucu)
                </>
              )}
            </Button>
          </div>
        )}
      </div>

      {/* ═══════════════════════════════════════════════ */}
      {/* TÜM KOMUTLAR (ARAMA & AKORDEON KÜTÜPHANE)      */}
      {/* ═══════════════════════════════════════════════ */}
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
          <div>
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <Terminal className="h-5 w-5 text-yellow-400" />
              Komut Kütüphanesi
              <span className="text-sm font-normal text-gray-500 ml-2">
                ({commandSearch.trim() ? `${totalFilteredCommands} sonuç / ` : ''}{currentBotCommands?.totalCount || 0} yüklü)
              </span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Canlı Komut Arama */}
            <div className="relative w-52">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-gray-500" />
              <input
                type="text"
                placeholder="Komut ara (play, ban...)"
                value={commandSearch}
                onChange={(e) => setCommandSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-white/10 bg-white/[0.03] text-xs text-white placeholder-gray-500 outline-none focus:border-yellow-400"
              />
            </div>

            {/* Bot Seçici */}
            <div className="flex rounded-lg border border-white/10 p-0.5 bg-white/[0.02]">
              <button
                onClick={() => { setCommandBotSelect('conner'); setExpandedCategory(null); }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                  commandBotSelect === 'conner' ? 'bg-violet-500 text-white' : 'text-gray-400 hover:text-white'
                }`}
              >
                NexusConner ({conner.commands?.totalCount || 0})
              </button>
              <button
                onClick={() => { setCommandBotSelect('music'); setExpandedCategory(null); }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                  commandBotSelect === 'music' ? 'bg-cyan-500 text-white' : 'text-gray-400 hover:text-white'
                }`}
              >
                NexusMusic ({music.commands?.totalCount || 0})
              </button>
            </div>

            {/* Komut Türü (Slash vs Prefix) */}
            <div className="flex rounded-lg border border-white/10 p-0.5 bg-white/[0.02]">
              <button
                onClick={() => { setCommandTypeSelect('slash'); setExpandedCategory(null); }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                  commandTypeSelect === 'slash' ? 'bg-white/20 text-white' : 'text-gray-400 hover:text-white'
                }`}
              >
                Slash (/) {commandBotSelect === 'conner' ? conner.commands?.slashCount || 0 : music.commands?.slashCount || 0}
              </button>
              <button
                onClick={() => { setCommandTypeSelect('message'); setExpandedCategory(null); }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                  commandTypeSelect === 'message' ? 'bg-white/20 text-white' : 'text-gray-400 hover:text-white'
                }`}
              >
                Mesaj ({currentPrefix}) {commandBotSelect === 'conner' ? conner.commands?.messageCount || 0 : music.commands?.messageCount || 0}
              </button>
            </div>

            {/* Tümünü Aç / Kapat */}
            <button
              onClick={() => setExpandAllCategories(!expandAllCategories)}
              className="text-xs text-gray-400 hover:text-white px-2 py-1.5 rounded border border-white/10 bg-white/[0.02]"
              title="Tüm kategorileri genişlet / topla"
            >
              {expandAllCategories ? 'Hepsini Topla' : 'Hepsini Aç'}
            </button>
          </div>
        </div>

        {/* Kategoriler */}
        {Object.keys(filteredCommandCategories).length === 0 ? (
          <Card className="border-white/10 bg-white/[0.02] p-8 text-center text-gray-400">
            "{commandSearch}" ile eşleşen bir komut bulunamadı.
          </Card>
        ) : (
          <div className="space-y-2">
            {Object.entries(filteredCommandCategories).map(([category, cmds]: [string, any]) => {
              const isSearchActive = commandSearch.trim().length > 0;
              const isExpanded = isSearchActive || expandAllCategories || expandedCategory === category;
              const categoryBadge = categoryConfig[category] || { color: 'text-gray-300 bg-white/5 border-white/10' };

              return (
                <Card key={category} className="border-white/10 bg-white/[0.02] overflow-hidden">
                  <button
                    onClick={() => setExpandedCategory(isExpanded ? null : category)}
                    className="w-full flex items-center justify-between p-4 text-left hover:bg-white/[0.03] transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <span className={`text-xs px-2.5 py-1 rounded-md font-semibold border ${categoryBadge.color}`}>
                        {category}
                      </span>
                      <span className="text-xs bg-white/10 text-gray-300 px-2 py-0.5 rounded-full font-mono">
                        {cmds.length} komut
                      </span>
                    </div>
                    {isExpanded ? <ChevronUp className="h-4 w-4 text-gray-400" /> : <ChevronDown className="h-4 w-4 text-gray-400" />}
                  </button>

                  {isExpanded && (
                    <div className="border-t border-white/5 p-4 bg-black/20">
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
                        {cmds.map(cmd => (
                          <div
                            key={cmd.name}
                            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/5 hover:border-yellow-400/40 transition-colors"
                          >
                            <span className="text-xs text-yellow-400 font-mono">
                              {commandTypeSelect === 'slash' ? '/' : currentPrefix}
                            </span>
                            <span className="text-xs text-gray-200 truncate font-mono">{cmd.name}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* ═══════════════════════════════════════════════ */}
      {/* SON SİSTEM & MODERASYON AKTİVİTELERİ           */}
      {/* ═══════════════════════════════════════════════ */}
      <div>
        <h2 className="text-xl font-bold text-white flex items-center gap-2 mb-4">
          <History className="h-5 w-5 text-amber-400" />
          Son Sistem & Moderasyon Aktiviteleri
        </h2>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Güvenlik & Oturum Denetim Kayıtları */}
          <Card className="border-white/10 bg-white/[0.02]">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-white flex items-center gap-2">
                <Shield className="h-4 w-4 text-violet-400" />
                Güvenlik ve Yönetici Giriş Olayları ({activities.recentAudits?.length || 0})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {activities.recentAudits?.length === 0 ? (
                <p className="text-xs text-gray-500 py-4 text-center">Henüz kaydedilmiş güvenlik olayı yok.</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {activities.recentAudits?.map(log => (
                    <div key={log.id} className="p-2.5 rounded-lg bg-white/[0.02] border border-white/5 flex items-start justify-between gap-3 text-xs">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] uppercase font-mono font-bold ${
                            log.severity === 'alert' ? 'bg-red-500/20 text-red-400 border border-red-500/30' :
                            log.severity === 'warn' ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30' :
                            'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                          }`}>
                            {log.event_type}
                          </span>
                          <span className="text-gray-200 font-medium truncate">{log.action}</span>
                        </div>
                        <p className="text-[11px] text-gray-500 font-mono mt-1">
                          IP: {log.ip_address || '-'} • Kullanıcı: {log.user_id || '-'}
                        </p>
                      </div>
                      <span className="text-[10px] text-gray-500 shrink-0 font-mono">
                        {formatDate(log.created_at)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Son Moderasyon & Uyarı İşlemleri */}
          <Card className="border-white/10 bg-white/[0.02]">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-white flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-rose-400" />
                Son Uyarı & Ceza Kayıtları ({activities.recentWarnings?.length || 0})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {activities.recentWarnings?.length === 0 ? (
                <p className="text-xs text-gray-500 py-4 text-center">Henüz kaydedilmiş uyarı kaydı yok.</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {activities.recentWarnings?.map(warn => (
                    <div key={warn.id} className="p-2.5 rounded-lg bg-white/[0.02] border border-white/5 flex items-start justify-between gap-3 text-xs">
                      <div className="min-w-0 flex-1">
                        <p className="text-white font-medium truncate">
                          Sebep: <span className="text-rose-300 font-normal">"{warn.reason || 'Belirtilmedi'}"</span>
                        </p>
                        <p className="text-[11px] text-gray-500 font-mono mt-0.5">
                          Üye ID: {warn.user_id} • Yetkili: {warn.moderator_id}
                        </p>
                      </div>
                      <span className="text-[10px] text-gray-500 shrink-0 font-mono">
                        {formatDate(warn.created_at)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════ */}
      {/* TÜM VERİTABANLARI (4 SQLITE VERİTABANI)        */}
      {/* ═══════════════════════════════════════════════ */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Database className="h-5 w-5 text-emerald-400" />
            Tüm SQLite Veritabanları (Storage & Tables)
          </h2>
          <div className="relative w-48">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-gray-500" />
            <input
              type="text"
              placeholder="Tablo ara..."
              value={tableSearch}
              onChange={(e) => setTableSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-white/10 bg-white/[0.03] text-xs text-white placeholder-gray-500 outline-none focus:border-emerald-400"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Main Bot DB */}
          <Card className="border-white/10 bg-white/[0.02]">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-white flex items-center justify-between">
                <span>bot.db (Ana Bot)</span>
                <span className="text-xs font-mono text-emerald-400">{databases.main?.fileSize || '0 KB'}</span>
              </CardTitle>
              <CardDescription className="text-xs">NexusConner moderasyon & ayarlar</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-xs text-gray-400 mb-2 font-mono">Toplam: {databases.main?.tables || 0} Tablo</div>
              <div className="space-y-1 max-h-48 overflow-y-auto pr-1 text-xs">
                {Object.entries(databases.main?.records || {})
                  .filter(([t]) => !tableSearch.trim() || t.toLowerCase().includes(tableSearch.toLowerCase()))
                  .map(([t, count]: [string, any]) => (
                    <div key={t} className="flex justify-between py-1 border-b border-white/5 hover:bg-white/[0.02] px-1 rounded">
                      <span className="text-gray-400 truncate font-mono">{t}</span>
                      <span className="text-white font-mono font-semibold">{count}</span>
                    </div>
                  ))}
              </div>
            </CardContent>
          </Card>

          {/* Music DB */}
          <Card className="border-white/10 bg-white/[0.02]">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-white flex items-center justify-between">
                <span>NexusMusic/bot.db</span>
                <span className="text-xs font-mono text-cyan-400">{databases.music?.fileSize || '0 KB'}</span>
              </CardTitle>
              <CardDescription className="text-xs">Çalma listeleri & Spotify verileri</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-xs text-gray-400 mb-2 font-mono">Toplam: {databases.music?.tables || 0} Tablo</div>
              <div className="space-y-1 max-h-48 overflow-y-auto pr-1 text-xs">
                {Object.entries(databases.music?.records || {})
                  .filter(([t]) => !tableSearch.trim() || t.toLowerCase().includes(tableSearch.toLowerCase()))
                  .map(([t, count]: [string, any]) => (
                    <div key={t} className="flex justify-between py-1 border-b border-white/5 hover:bg-white/[0.02] px-1 rounded">
                      <span className="text-gray-400 truncate font-mono">{t}</span>
                      <span className="text-white font-mono font-semibold">{count}</span>
                    </div>
                  ))}
              </div>
            </CardContent>
          </Card>

          {/* Tickets DB */}
          <Card className="border-white/10 bg-white/[0.02]">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-white flex items-center justify-between">
                <span>tickets.db</span>
                <span className="text-xs font-mono text-violet-400">{databases.tickets?.fileSize || '0 KB'}</span>
              </CardTitle>
              <CardDescription className="text-xs">Destek biletleri ve logları</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-xs text-gray-400 mb-2 font-mono">Toplam: {databases.tickets?.tables || 0} Tablo</div>
              <div className="space-y-1 max-h-48 overflow-y-auto pr-1 text-xs">
                {Object.entries(databases.tickets?.records || {})
                  .filter(([t]) => !tableSearch.trim() || t.toLowerCase().includes(tableSearch.toLowerCase()))
                  .map(([t, count]: [string, any]) => (
                    <div key={t} className="flex justify-between py-1 border-b border-white/5 hover:bg-white/[0.02] px-1 rounded">
                      <span className="text-gray-400 truncate font-mono">{t}</span>
                      <span className="text-white font-mono font-semibold">{count}</span>
                    </div>
                  ))}
              </div>
            </CardContent>
          </Card>

          {/* Giveaways DB */}
          <Card className="border-white/10 bg-white/[0.02]">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-white flex items-center justify-between">
                <span>giveaways.db</span>
                <span className="text-xs font-mono text-amber-400">{databases.giveaways?.fileSize || '0 KB'}</span>
              </CardTitle>
              <CardDescription className="text-xs">Çekiliş kayıtları ve kazananlar</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-xs text-gray-400 mb-2 font-mono">Toplam: {databases.giveaways?.tables || 0} Tablo</div>
              <div className="space-y-1 max-h-48 overflow-y-auto pr-1 text-xs">
                {Object.entries(databases.giveaways?.records || {})
                  .filter(([t]) => !tableSearch.trim() || t.toLowerCase().includes(tableSearch.toLowerCase()))
                  .map(([t, count]: [string, any]) => (
                    <div key={t} className="flex justify-between py-1 border-b border-white/5 hover:bg-white/[0.02] px-1 rounded">
                      <span className="text-gray-400 truncate font-mono">{t}</span>
                      <span className="text-white font-mono font-semibold">{count}</span>
                    </div>
                  ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════ */}
      {/* HARİCİ APILER VE ENTEGRASYONLAR               */}
      {/* ═══════════════════════════════════════════════ */}
      <div>
        <h2 className="text-xl font-bold text-white flex items-center gap-2 mb-4">
          <Link2 className="h-5 w-5 text-purple-400" />
          Harici API ve Servis Entegrasyonları
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="border-white/10 bg-white/[0.02]">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-white">Groq AI (Llama/Qwen)</p>
                <p className="text-xs text-gray-400">{apis.groqAi?.model || 'Varsayılan Model'}</p>
              </div>
              {apis.groqAi?.configured ? (
                <span className="flex items-center gap-1 text-xs text-green-400 bg-green-500/10 px-2 py-1 rounded">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Bağlı
                </span>
              ) : (
                <span className="flex items-center gap-1 text-xs text-red-400 bg-red-500/10 px-2 py-1 rounded">
                  <XCircle className="h-3.5 w-3.5" /> Eksik
                </span>
              )}
            </CardContent>
          </Card>

          <Card className="border-white/10 bg-white/[0.02]">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-white">ElevenLabs Ultra TTS</p>
                <p className="text-xs text-gray-400">Gerçekçi AI Seslendirme</p>
              </div>
              {apis.elevenlabs?.configured ? (
                <span className="flex items-center gap-1 text-xs text-green-400 bg-green-500/10 px-2 py-1 rounded">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Aktif
                </span>
              ) : (
                <span className="flex items-center gap-1 text-xs text-gray-500 bg-white/5 px-2 py-1 rounded">
                  Yapılandırılmadı
                </span>
              )}
            </CardContent>
          </Card>

          <Card className="border-white/10 bg-white/[0.02]">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-white">Replicate AI Müzik</p>
                <p className="text-xs text-gray-400">MusicGen / Ses Üretimi</p>
              </div>
              {apis.replicate?.configured ? (
                <span className="flex items-center gap-1 text-xs text-green-400 bg-green-500/10 px-2 py-1 rounded">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Aktif
                </span>
              ) : (
                <span className="flex items-center gap-1 text-xs text-gray-500 bg-white/5 px-2 py-1 rounded">
                  Yapılandırılmadı
                </span>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════ */}
      {/* SİSTEM MODÜLLERİ (HANDLERS)                    */}
      {/* ═══════════════════════════════════════════════ */}
      <div>
        <h2 className="text-xl font-bold text-white flex items-center gap-2 mb-4">
          <Shield className="h-5 w-5 text-green-400" />
          Bot Çekirdek Sistem Modülleri (Handlers)
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {(conner.systems || []).concat(music.systems || []).map(sys => (
            <Card key={sys.name} className="border-white/10 bg-white/[0.02]">
              <CardContent className="p-3.5 flex items-center justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-xl">{sys.icon}</span>
                  <div className="min-w-0">
                    <h3 className="text-xs font-semibold text-white truncate">{sys.name}</h3>
                    <p className="text-[11px] text-gray-400 truncate">{sys.description}</p>
                  </div>
                </div>
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                  sys.status === 'active' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
                }`}>
                  {sys.status === 'active' ? 'Aktif' : 'Eksik'}
                </span>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* FOOTER */}
      <div className="text-center text-xs text-gray-600 pt-6 border-t border-white/5">
        Son sistem analizi: {new Intl.DateTimeFormat('tr-TR', {
          day: '2-digit', month: 'long', year: 'numeric',
          hour: '2-digit', minute: '2-digit', second: '2-digit'
        }).format(new Date(data.timestamp))}
      </div>
    </div>
  );
}
