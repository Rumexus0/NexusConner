'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Gamepad2,
  HelpCircle,
  Monitor,
  Pencil,
  Plus,
  Save,
  Search,
  Share2,
  Smartphone,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { secureFetch } from '@/lib/secureFetch';
import {
  DEFAULT_RPC_CONFIG,
  buildRpcPayloadJson,
  formatElapsedSeconds,
  generateNodeRunnerScript,
  generatePythonRunnerScript,
  getActivityHeader,
  type RpcActivityType,
  type RpcConfig,
  type RpcTimerMode,
} from '@/lib/rpcGenerator';

interface SavedPreset {
  id: number;
  name: string;
  config: RpcConfig;
  updatedAt: number;
}

const GAME_CATALOG = [
  { name: 'VALORANT', details: 'Dereceli Maç', state: 'Lobide', icon: '' },
  { name: 'Minecraft', details: 'Hayatta Kalma', state: 'Dünya inşa ediyor', icon: '' },
  { name: 'Counter-Strike 2', details: 'Premier', state: 'Mirage', icon: '' },
  { name: 'League of Legends', details: 'Sihirdar Vadisi', state: 'Dereceli Tek/Çift', icon: '' },
  { name: 'Grand Theft Auto V', details: 'Los Santos', state: 'Serbest dolaşım', icon: '' },
  { name: 'Roblox', details: 'Arkadaşlarla oynuyor', state: 'Çevrimiçi', icon: '' },
  { name: 'Spotify', details: 'Favori Playlist', state: 'Gece Modu', icon: '' },
  { name: 'Visual Studio Code', details: 'Kod yazıyor', state: 'TypeScript', icon: '' },
  { name: 'Menekşe', details: "Menekşe'de takılıyor", state: 'Gel sen de', icon: '' },
];

const ACTIVITY_TABS: [RpcActivityType, string][] = [
  ['playing', 'Oynuyor'],
  ['listening', 'Dinliyor'],
  ['watching', 'İzliyor'],
  ['competing', 'Yarışıyor'],
];

const DYNAMIC_CHIPS: { label: string; value: string }[] = [
  { label: 'Saat', value: '{saat}' },
  { label: 'Tarih', value: '{tarih}' },
  { label: 'Kalan gün', value: '3 gün kaldı' },
  { label: 'Söz', value: 'Gece sessiz.' },
];

function isHttpUrl(value: string): boolean {
  return /^https?:\/\//i.test(value.trim());
}

function resolveLiveTokens(text: string): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const dateStr = now.toLocaleDateString('tr-TR');
  return text.replace(/\{saat\}/g, `${hh}:${mm}`).replace(/\{tarih\}/g, dateStr);
}

function downloadFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function CustomRpcPage() {
  const { user, login } = useAuth();
  const { toast } = useToast();

  const [config, setConfig] = useState<RpcConfig>({
    ...DEFAULT_RPC_CONFIG,
    headerLang: 'tr',
    name: 'Menekşe',
    details: "Menekşe'de takılıyor",
    state: 'Gel sen de',
    timerMode: 'elapsed',
    buttons: [{ label: 'Siteye git', url: 'https://discord.com' }],
  });
  const [gameQuery, setGameQuery] = useState('');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [presetName, setPresetName] = useState('Menekşe');
  const [activePresetId, setActivePresetId] = useState<number | null>(null);
  const [presets, setPresets] = useState<SavedPreset[]>([]);
  const [saving, setSaving] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [tick, setTick] = useState(0);
  const [mountedAt] = useState(() => Date.now());
  const [isElectron, setIsElectron] = useState(false);
  const [rpcActive, setRpcActive] = useState(false);
  const [rpcBusy, setRpcBusy] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.nexusRpc?.isElectron) {
      setIsElectron(true);
      window.nexusRpc.status().then((st) => {
        if (st?.active) setRpcActive(true);
      }).catch(() => {});
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/rpc/presets');
        if (!res.ok) return;
        const data = await res.json();
        if (active && Array.isArray(data.presets)) setPresets(data.presets);
      } catch {}
    })();
    return () => {
      active = false;
    };
  }, [user?.id]);

  const timerDisplay = useMemo(() => {
    const elapsedSinceMount = Math.floor((Date.now() - mountedAt) / 1000) + tick * 0;
    if (config.timerMode === 'none') return null;
    if (config.timerMode === 'elapsed') {
      const m = Math.floor(elapsedSinceMount / 60);
      const s = elapsedSinceMount % 60;
      const h = Math.floor(m / 60);
      if (h > 0) return `${h}:${String(m % 60).padStart(2, '0')}:${String(s).padStart(2, '0')} geçti`;
      return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')} geçti`;
    }
    if (config.timerMode === 'custom_elapsed') {
      const base =
        Math.max(0, Number(config.customHours) || 0) * 3600 +
        Math.max(0, Number(config.customMinutes) || 0) * 60 +
        Math.max(0, Number(config.customSeconds) || 0);
      return `${formatElapsedSeconds(base + elapsedSinceMount)} geçti`;
    }
    const totalCountdown = Math.max(1, Number(config.countdownMinutes) || 1) * 60;
    return `${formatElapsedSeconds(Math.max(0, totalCountdown - elapsedSinceMount))} kaldı`;
  }, [config.timerMode, config.customHours, config.customMinutes, config.customSeconds, config.countdownMinutes, tick, mountedAt]);

  const update = <K extends keyof RpcConfig>(key: K, value: RpcConfig[K]) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
  };

  const handleToggleRpc = async () => {
    if (!isElectron || !window.nexusRpc) {
      setShowHelp(true);
      toast({
        title: 'Masaüstü uygulaması gerekli',
        description: 'Kişisel profil RPC’sini tek tıkla açmak için Nexus Platform Masaüstü uygulamasını kullanın.',
        type: 'info',
      });
      return;
    }
    setRpcBusy(true);
    try {
      if (rpcActive) {
        await window.nexusRpc.clear();
        setRpcActive(false);
        toast({ title: 'Kapatıldı', description: 'Durumun kapatıldı.', type: 'info' });
      } else {
        const res = await window.nexusRpc.setActivity({
          ...config,
          details: resolveLiveTokens(config.details),
          state: resolveLiveTokens(config.state),
        });
        if (!res.ok) throw new Error(res.error || 'Discord bağlantısı kurulamadı.');
        setRpcActive(true);
        toast({ title: 'Açık', description: 'RPC kartın Discord profilinde yayında.', type: 'success' });
      }
    } catch (err: any) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setRpcBusy(false);
    }
  };

  const handleSavePreset = async () => {
    if (!user) {
      toast({ title: 'Giriş gerekli', description: 'Preset kaydetmek için Discord ile giriş yapın.', type: 'info' });
      login();
      return;
    }
    const name = (config.name.trim() || presetName.trim() || 'RPC Kartım').slice(0, 60);
    setSaving(true);
    try {
      const res = await secureFetch('/api/rpc/presets', {
        method: 'POST',
        body: JSON.stringify({ id: activePresetId, name, config }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Kaydedilemedi');
      setActivePresetId(data.id);
      setPresetName(name);
      const listRes = await fetch('/api/rpc/presets');
      if (listRes.ok) {
        const listData = await listRes.json();
        setPresets(listData.presets || []);
      }
      if (rpcActive && isElectron && window.nexusRpc) {
        await window.nexusRpc.setActivity({
          ...config,
          details: resolveLiveTokens(config.details),
          state: resolveLiveTokens(config.state),
        });
      }
      toast({ title: 'Kaydedildi', description: `"${name}" kaydedildi.`, type: 'success' });
    } catch (err: any) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePreset = async (id: number) => {
    try {
      const res = await secureFetch(`/api/rpc/presets?id=${id}`, { method: 'DELETE' });
      if (!res.ok) return;
      setPresets((prev) => prev.filter((p) => p.id !== id));
      if (activePresetId === id) setActivePresetId(null);
      toast({ title: 'Silindi', description: 'Kart kaldırıldı.', type: 'success' });
    } catch {}
  };

  const copyText = async (key: string, text: string, label?: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      if (label) toast({ title: 'Kopyalandı', description: label, type: 'success' });
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {}
  };

  const filteredGames = useMemo(() => {
    const q = gameQuery.trim().toLowerCase();
    if (!q) return [];
    return GAME_CATALOG.filter((g) => g.name.toLowerCase().includes(q)).slice(0, 6);
  }, [gameQuery]);

  const headerText = getActivityHeader(config.activityType, 'tr');
  const liveDetails = resolveLiveTokens(config.details);
  const liveState = resolveLiveTokens(config.state);
  const jsonOutput = useMemo(() => JSON.stringify(buildRpcPayloadJson(config), null, 2), [config]);
  const nodeScript = useMemo(() => generateNodeRunnerScript(config), [config]);
  const pythonScript = useMemo(() => generatePythonRunnerScript(config), [config]);

  const userAvatar = user?.avatar
    ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=128`
    : '/logo.png';
  const displayName = user?.global_name || user?.username || 'Kullanıcı';
  const username = user?.username || 'nexus_user';

  const inputClass =
    'w-full rounded-xl bg-[#0e0c14] border border-white/[0.08] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-violet-500/60 transition-colors';

  return (
    <div className="min-h-screen bg-[#0c0a12] text-[#f1f3f7]">
      {/* Top Studio Bar */}
      <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#0f0c17]/95 backdrop-blur-md">
        <div className="max-w-[1360px] mx-auto px-5 h-16 flex items-center justify-between gap-4">
          {/* Breadcrumb */}
          <div className="flex items-center gap-2 text-sm min-w-0">
            <Link href="/" className="text-zinc-400 hover:text-white transition-colors truncate">
              Nexus RPC
            </Link>
            <span className="text-zinc-600">/</span>
            <span className="font-semibold text-white">Durumun</span>
          </div>

          {/* Center Card Tabs */}
          <div className="hidden md:flex items-center gap-2 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActivePresetId(null)}
              className={`flex items-center gap-2.5 px-3 py-1.5 rounded-xl border text-left transition-colors cursor-pointer ${
                activePresetId === null
                  ? 'border-violet-500/60 bg-violet-500/10'
                  : 'border-white/[0.08] bg-[#161222] hover:border-white/20'
              }`}
            >
              <div className="h-7 w-7 rounded-lg bg-[#23202e] flex items-center justify-center shrink-0">
                <Gamepad2 className="h-4 w-4 text-violet-300" />
              </div>
              <div className="leading-tight">
                <div className="text-xs font-semibold text-white truncate max-w-[110px]">
                  {config.name || 'Ana kart'}
                </div>
                <div className="text-[10px] text-zinc-400">Ana kart</div>
              </div>
            </button>

            {presets.slice(0, 3).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setConfig({ ...DEFAULT_RPC_CONFIG, ...p.config });
                  setPresetName(p.name);
                  setActivePresetId(p.id);
                }}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  activePresetId === p.id
                    ? 'border-violet-500/60 bg-violet-500/10'
                    : 'border-white/[0.08] bg-[#161222] hover:border-white/20'
                }`}
              >
                <span className="text-xs font-medium text-zinc-200 truncate max-w-[100px]">{p.name}</span>
              </button>
            ))}

            <button
              type="button"
              onClick={() => {
                setActivePresetId(null);
                setConfig(DEFAULT_RPC_CONFIG);
                setPresetName('Yeni kart');
              }}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-dashed border-white/[0.12] text-zinc-400 hover:text-white hover:border-white/25 transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <div className="leading-tight text-left">
                <div className="text-xs font-medium">Kart ekle</div>
                <div className="text-[10px] text-zinc-500">Ücretsiz</div>
              </div>
            </button>
          </div>

          {/* Right Live Status Toggle */}
          <button
            type="button"
            disabled={rpcBusy}
            onClick={handleToggleRpc}
            className="flex items-center gap-3 px-3.5 py-2 rounded-full border border-white/[0.09] bg-[#161222] hover:border-white/20 transition-colors cursor-pointer shrink-0"
          >
            <span className={`h-2 w-2 rounded-full ${rpcActive ? 'bg-emerald-400' : 'bg-zinc-500'}`} />
            <span className="text-xs text-zinc-300">
              Durumun <strong className="text-white">{rpcActive ? 'açık' : 'kapalı'}</strong>
            </span>
            <span
              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                rpcActive ? 'bg-violet-500' : 'bg-zinc-700'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                  rpcActive ? 'translate-x-4.5' : 'translate-x-1'
                }`}
              />
            </span>
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <main className="max-w-[1180px] mx-auto px-5 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT: Editor Cards */}
          <div className="lg:col-span-7 space-y-5">
            {/* Oyun Ara */}
            <section className="rounded-2xl border border-white/[0.07] bg-[#13101c] p-5 space-y-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-violet-500/15 border border-violet-500/20 flex items-center justify-center shrink-0">
                  <Gamepad2 className="h-5 w-5 text-violet-300" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-white">Oyun ara</h2>
                  <p className="text-xs text-zinc-400">Seçtiğin oyunun adı ve bilgileri karta yerleşir</p>
                </div>
              </div>

              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
                <input
                  className={`${inputClass} pl-10`}
                  placeholder="Oyun adı yaz: VALORANT, Minecraft..."
                  value={gameQuery}
                  onChange={(e) => setGameQuery(e.target.value)}
                />
                {filteredGames.length > 0 && (
                  <div className="absolute z-20 mt-1.5 w-full rounded-xl border border-white/10 bg-[#171324] shadow-xl overflow-hidden">
                    {filteredGames.map((g) => (
                      <button
                        key={g.name}
                        type="button"
                        onClick={() => {
                          setConfig((prev) => ({
                            ...prev,
                            name: g.name,
                            details: g.details,
                            state: g.state,
                            largeText: g.name,
                          }));
                          setGameQuery('');
                        }}
                        className="w-full px-4 py-2.5 text-left text-sm text-zinc-200 hover:bg-violet-500/15 flex items-center justify-between cursor-pointer"
                      >
                        <span className="font-medium">{g.name}</span>
                        <span className="text-xs text-zinc-500">{g.details}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* Metin */}
            <section className="rounded-2xl border border-white/[0.07] bg-[#13101c] p-5 space-y-5">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-violet-500/15 border border-violet-500/20 flex items-center justify-center shrink-0">
                  <Type className="h-5 w-5 text-violet-300" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-white">Metin</h2>
                  <p className="text-xs text-zinc-400">Kartında ne yazacak</p>
                </div>
              </div>

              {/* Tür segmented control */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-zinc-300">Tür</span>
                  <span className="text-[11px] text-zinc-500">Kartın üstünde görünen kelime</span>
                </div>
                <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#0e0c14] border border-white/[0.07]">
                  {ACTIVITY_TABS.map(([type, lbl]) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => update('activityType', type)}
                      className={`py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                        config.activityType === type
                          ? 'bg-violet-600/80 text-white'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              {/* Başlık */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-zinc-300">
                    Başlık <span className="text-violet-400">*</span>
                  </label>
                  <span className="text-[11px] text-zinc-500 tabular-nums">{config.name.length}/128</span>
                </div>
                <input
                  maxLength={128}
                  className={inputClass}
                  placeholder="Menekşe"
                  value={config.name}
                  onChange={(e) => update('name', e.target.value)}
                />
              </div>

              {/* 1. & 2. satır */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-zinc-300">Birinci satır</label>
                    <span className="text-[11px] text-zinc-500 tabular-nums">{config.details.length}/128</span>
                  </div>
                  <input
                    maxLength={128}
                    className={inputClass}
                    placeholder="Menekşe'de takılıyor"
                    value={config.details}
                    onChange={(e) => update('details', e.target.value)}
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-zinc-300">İkinci satır</label>
                    <span className="text-[11px] text-zinc-500 tabular-nums">{config.state.length}/128</span>
                  </div>
                  <input
                    maxLength={128}
                    className={inputClass}
                    placeholder="Gel sen de"
                    value={config.state}
                    onChange={(e) => update('state', e.target.value)}
                  />
                </div>
              </div>

              {/* Kişi sayısı toggle */}
              <div className="rounded-xl bg-[#0e0c14] border border-white/[0.07] p-4 space-y-3">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-semibold text-white">Kişi sayısı</div>
                    <div className="text-[11px] text-zinc-500">İkinci satırın yanında “3/5” gibi görünür.</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => update('partyEnabled', !config.partyEnabled)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                      config.partyEnabled ? 'bg-violet-500' : 'bg-zinc-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        config.partyEnabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {config.partyEnabled && (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-[11px] text-zinc-400 mb-1">Mevcut</label>
                      <input
                        type="number"
                        min={1}
                        className={`${inputClass} tabular-nums`}
                        value={config.partySize}
                        onChange={(e) => update('partySize', Math.max(1, Number(e.target.value) || 1))}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-zinc-400 mb-1">Maksimum</label>
                      <input
                        type="number"
                        min={1}
                        className={`${inputClass} tabular-nums`}
                        value={config.partyMax}
                        onChange={(e) => update('partyMax', Math.max(1, Number(e.target.value) || 1))}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Canlı bilgi ekle */}
              <div className="rounded-xl bg-[#0e0c14] border border-white/[0.07] p-4 space-y-2.5">
                <div>
                  <div className="text-xs font-semibold text-white">Canlı bilgi ekle</div>
                  <div className="text-[11px] text-zinc-500">Tıkla ve ikinci satıra otomatik ekle</div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {DYNAMIC_CHIPS.map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => update('state', config.state ? `${config.state} • ${chip.value}` : chip.value)}
                      className="px-3 py-1.5 rounded-lg border border-white/[0.08] bg-[#161222] hover:border-violet-400/50 text-xs text-zinc-300 hover:text-white transition-colors cursor-pointer"
                    >
                      + {chip.label}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Süre sayacı */}
            <section className="rounded-2xl border border-white/[0.07] bg-[#13101c] p-5 space-y-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-violet-500/15 border border-violet-500/20 flex items-center justify-center shrink-0">
                  <Clock className="h-5 w-5 text-violet-300" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-white">Süre sayacı</h2>
                  <p className="text-xs text-zinc-400">Karttaki yeşil süre sayacı nasıl çalışsın</p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  [
                    ['none', 'Gizli'],
                    ['elapsed', 'Canlı sayaç'],
                    ['custom_elapsed', 'Özel süre'],
                    ['countdown', 'Geri sayım'],
                  ] as [RpcTimerMode, string][]
                ).map(([mode, lbl]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => update('timerMode', mode)}
                    className={`py-2 px-3 text-xs font-medium rounded-xl border transition-colors cursor-pointer ${
                      config.timerMode === mode
                        ? 'bg-violet-600/80 border-violet-500 text-white'
                        : 'bg-[#0e0c14] border-white/[0.07] text-zinc-400 hover:text-white'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              {config.timerMode === 'custom_elapsed' && (
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Saat</label>
                    <input
                      type="number"
                      min={0}
                      className={`${inputClass} tabular-nums`}
                      value={config.customHours}
                      onChange={(e) => update('customHours', Number(e.target.value) || 0)}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Dakika</label>
                    <input
                      type="number"
                      min={0}
                      max={59}
                      className={`${inputClass} tabular-nums`}
                      value={config.customMinutes}
                      onChange={(e) => update('customMinutes', Math.min(59, Math.max(0, Number(e.target.value) || 0)))}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Saniye</label>
                    <input
                      type="number"
                      min={0}
                      max={59}
                      className={`${inputClass} tabular-nums`}
                      value={config.customSeconds}
                      onChange={(e) => update('customSeconds', Math.min(59, Math.max(0, Number(e.target.value) || 0)))}
                    />
                  </div>
                </div>
              )}

              {config.timerMode === 'countdown' && (
                <div className="max-w-[200px]">
                  <label className="block text-[11px] text-zinc-400 mb-1">Geri sayım (dakika)</label>
                  <input
                    type="number"
                    min={1}
                    className={`${inputClass} tabular-nums`}
                    value={config.countdownMinutes}
                    onChange={(e) => update('countdownMinutes', Math.max(1, Number(e.target.value) || 1))}
                  />
                </div>
              )}
            </section>

            {/* Görseller, Client ID & Butonlar */}
            <section className="rounded-2xl border border-white/[0.07] bg-[#13101c] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">Görseller, Bağlantı ve Butonlar</h2>
                <a
                  href="https://discord.com/developers/applications"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white"
                >
                  Client ID al <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Application / Client ID</label>
                  <input
                    className={inputClass}
                    placeholder="Örn: 123456789012345678"
                    value={config.clientId}
                    onChange={(e) => update('clientId', e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Büyük Görsel (URL veya Asset Key)</label>
                  <input
                    className={inputClass}
                    placeholder="https://... veya asset_adi"
                    value={config.largeImage}
                    onChange={(e) => update('largeImage', e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Büyük Görsel Hover Yazısı</label>
                  <input
                    className={inputClass}
                    placeholder="Menekşe"
                    value={config.largeText}
                    onChange={(e) => update('largeText', e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Küçük Rozet Görseli (opsiyonel)</label>
                  <input
                    className={inputClass}
                    placeholder="https://... veya key"
                    value={config.smallImage}
                    onChange={(e) => update('smallImage', e.target.value)}
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-white/[0.06] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-300">Butonlar ({config.buttons.length}/2)</span>
                  <button
                    type="button"
                    disabled={config.buttons.length >= 2}
                    onClick={() => update('buttons', [...config.buttons, { label: 'Siteye git', url: 'https://discord.com' }])}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-white/10 bg-[#0e0c14] text-xs text-zinc-200 hover:text-white disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Ekle
                  </button>
                </div>
                {config.buttons.map((btn, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-[1fr_1.4fr_auto] gap-2">
                    <input
                      className={inputClass}
                      placeholder="Buton adı"
                      maxLength={32}
                      value={btn.label}
                      onChange={(e) => {
                        const next = config.buttons.map((b, i) => (i === idx ? { ...b, label: e.target.value } : b));
                        update('buttons', next);
                      }}
                    />
                    <input
                      className={inputClass}
                      placeholder="https://..."
                      value={btn.url}
                      onChange={(e) => {
                        const next = config.buttons.map((b, i) => (i === idx ? { ...b, url: e.target.value } : b));
                        update('buttons', next);
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => update('buttons', config.buttons.filter((_, i) => i !== idx))}
                      className="p-2.5 rounded-xl border border-white/[0.08] text-zinc-400 hover:text-red-400 cursor-pointer"
                      aria-label="Butonu sil"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* RIGHT: Sticky Authentic Discord Profile Preview */}
          <div className="lg:col-span-5 lg:sticky lg:top-22 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-zinc-300">Canlı önizleme</span>
              <div className="inline-flex p-1 rounded-xl bg-[#13101c] border border-white/[0.07] gap-1">
                <button
                  type="button"
                  onClick={() => setPreviewDevice('desktop')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    previewDevice === 'desktop' ? 'bg-violet-600/30 border border-violet-500/40 text-violet-200' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" /> Bilgisayar
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('mobile')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    previewDevice === 'mobile' ? 'bg-violet-600/30 border border-violet-500/40 text-violet-200' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" /> Telefon
                </button>
              </div>
            </div>

            {/* Outer preview frame */}
            <div className="rounded-3xl border border-white/[0.08] bg-[#100d17] p-5 flex justify-center">
              <div className={`w-full rounded-2xl bg-[#111214] border border-white/[0.06] overflow-hidden shadow-2xl transition-all ${previewDevice === 'mobile' ? 'max-w-[300px]' : 'max-w-[370px]'}`}>
                {/* Profile banner */}
                <div className="h-24 bg-[#252236] relative" />

                {/* Avatar + Info */}
                <div className="px-4 pb-4">
                  <div className="relative -mt-11 mb-3 w-20 h-20">
                    <img
                      src={userAvatar}
                      alt={displayName}
                      className="w-20 h-20 rounded-full object-cover border-[5px] border-[#111214] bg-[#1e1f22]"
                    />
                    <span className="absolute bottom-1 right-1 h-4 w-4 rounded-full bg-[#23a55a] border-[3px] border-[#111214]" />
                  </div>

                  <div className="text-lg font-bold text-white leading-tight">{displayName}</div>
                  <div className="text-xs text-[#b5bac1] mb-4">{username}</div>

                  {/* Embedded RPC Activity Card */}
                  <div className="rounded-xl bg-[#1a1b1e] border border-white/[0.05] p-3.5 space-y-3">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-[#dbdee1]">
                      <span>{headerText}</span>
                      <span className="text-zinc-500">•••</span>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="relative h-16 w-16 shrink-0">
                        {isHttpUrl(config.largeImage) ? (
                          <img
                            src={config.largeImage}
                            alt={config.largeText || config.name}
                            title={config.largeText || undefined}
                            className="h-full w-full rounded-lg object-cover bg-[#232428]"
                          />
                        ) : (
                          <div
                            title={config.largeText || undefined}
                            className="h-full w-full rounded-lg bg-[#232428] flex items-center justify-center"
                          >
                            <Gamepad2 className="h-7 w-7 text-violet-300" />
                          </div>
                        )}
                        {config.smallImage.trim() && (
                          <div
                            title={config.smallText || undefined}
                            className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full bg-[#1a1b1e] p-[2px]"
                          >
                            {isHttpUrl(config.smallImage) ? (
                              <img src={config.smallImage} alt="" className="h-full w-full rounded-full object-cover" />
                            ) : (
                              <div className="h-full w-full rounded-full bg-[#2b2d31]" />
                            )}
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="text-[14px] font-bold text-[#f2f3f5] truncate leading-tight">
                          {config.name || 'Başlık'}
                        </div>
                        {liveDetails && (
                          <div className="text-[12px] text-[#dbdee1] truncate">{liveDetails}</div>
                        )}
                        {(liveState || config.partyEnabled) && (
                          <div className="text-[12px] text-[#dbdee1] truncate">
                            {liveState}
                            {config.partyEnabled && config.partyMax > 0
                              ? ` (${Math.max(1, Math.min(config.partySize, config.partyMax))}/${config.partyMax})`
                              : ''}
                          </div>
                        )}
                        {timerDisplay && (
                          <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#57f287] tabular-nums pt-0.5">
                            <Gamepad2 className="h-3.5 w-3.5 shrink-0" />
                            <span>{timerDisplay}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {config.buttons.length > 0 && (
                      <div className="space-y-1.5 pt-0.5">
                        {config.buttons.map((btn, idx) => (
                          <a
                            key={idx}
                            href={isHttpUrl(btn.url) ? btn.url : '#'}
                            target={isHttpUrl(btn.url) ? '_blank' : undefined}
                            rel="noreferrer"
                            className="block w-full text-center py-1.5 rounded-md bg-[#2b2d31] hover:bg-[#35373c] text-xs font-medium text-[#f2f3f5] transition-colors truncate px-3"
                          >
                            {btn.label || 'Buton'}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Decorative Profile Edit Button */}
                  <button
                    type="button"
                    onClick={handleSavePreset}
                    className="mt-3 w-full py-2 rounded-lg bg-[#2b2d31] hover:bg-[#35373c] text-xs font-medium text-[#f2f3f5] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Profili düzenle
                  </button>
                </div>
              </div>
            </div>

            <p className="text-center text-[11px] text-zinc-500">
              Discord’un cihazına göre ufak farklar olabilir.
            </p>

            {/* Action Buttons */}
            <button
              type="button"
              disabled={saving}
              onClick={handleSavePreset}
              className="w-full py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-sm font-semibold text-white inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Save className="h-4 w-4" /> {saving ? 'Kaydediliyor...' : 'Kaydet'}
            </button>

            <button
              type="button"
              onClick={() => copyText('share', jsonOutput, 'RPC şablonu JSON olarak kopyalandı.')}
              className="w-full py-2.5 rounded-xl border border-white/[0.08] bg-[#13101c] hover:border-white/20 text-sm font-medium text-zinc-200 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {copiedKey === 'share' ? <Check className="h-4 w-4 text-emerald-400" /> : <Share2 className="h-4 w-4" />}
              {copiedKey === 'share' ? 'Şablon kopyalandı' : 'Şablon olarak paylaş'}
            </button>

            <div className="flex items-center justify-center gap-4 pt-1">
              <button
                type="button"
                onClick={() => setShowHelp(true)}
                className="text-xs text-zinc-400 underline underline-offset-4 hover:text-white cursor-pointer inline-flex items-center gap-1"
              >
                <HelpCircle className="h-3.5 w-3.5" /> Kartım neden görünmüyor?
              </button>
              <button
                type="button"
                onClick={() => setShowExport((v) => !v)}
                className="text-xs text-zinc-400 underline underline-offset-4 hover:text-white cursor-pointer"
              >
                Script indir
              </button>
            </div>

            {showExport && (
              <div className="rounded-xl border border-white/[0.08] bg-[#13101c] p-4 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => downloadFile('rpc-runner.mjs', nodeScript, 'text/javascript;charset=utf-8')}
                  className="py-2 rounded-lg bg-[#5865F2] text-xs font-medium text-white inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" /> Node.js
                </button>
                <button
                  type="button"
                  onClick={() => downloadFile('rpc_runner.py', pythonScript, 'text/x-python;charset=utf-8')}
                  className="py-2 rounded-lg border border-white/10 bg-[#0e0c14] text-xs font-medium text-zinc-200 inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" /> Python
                </button>
                <button
                  type="button"
                  onClick={() => copyText('json', jsonOutput, 'JSON kopyalandı.')}
                  className="py-2 rounded-lg border border-white/10 bg-[#0e0c14] text-xs font-medium text-zinc-200 inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" /> JSON
                </button>
              </div>
            )}

            {presets.length > 0 && (
              <div className="rounded-xl border border-white/[0.08] bg-[#13101c] p-4 space-y-2">
                <div className="text-xs font-semibold text-zinc-300">Kayıtlı kartların</div>
                {presets.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setConfig({ ...DEFAULT_RPC_CONFIG, ...p.config });
                        setPresetName(p.name);
                        setActivePresetId(p.id);
                      }}
                      className="text-left text-zinc-300 hover:text-white truncate flex-1 cursor-pointer"
                    >
                      {p.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeletePreset(p.id)}
                      className="text-zinc-500 hover:text-red-400 cursor-pointer"
                      aria-label="Kartı sil"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Help Modal */}
      {showHelp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#13101c] p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Kartım neden görünmüyor?</h3>
              <button
                type="button"
                onClick={() => setShowHelp(false)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <ul className="space-y-2 text-sm text-zinc-300 list-disc pl-5">
              <li>Discord güvenlik nedeniyle normal tarayıcıdan kişisel profil RPC’si açmaya izin vermez.</li>
              <li>Tek tıkla açmak için bu sayfayı <strong>Nexus Platform Masaüstü</strong> (Electron) uygulamasından açın.</li>
              <li><strong>Discord Masaüstü</strong> açık olmalı ve <strong>Ayarlar → Etkinlik Gizliliği</strong> etkin olmalı.</li>
              <li>Discord Developer Portal’dan oluşturduğunuz <strong>Application / Client ID</strong> alanını doldurun.</li>
            </ul>
            <button
              type="button"
              onClick={() => setShowHelp(false)}
              className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-sm font-semibold text-white cursor-pointer"
            >
              Anladım
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
