export type RpcActivityType = 'playing' | 'listening' | 'watching' | 'competing' | 'streaming';
export type RpcTimerMode = 'none' | 'elapsed' | 'custom_elapsed' | 'countdown';
export type RpcHeaderLang = 'tr' | 'en' | 'fr';

export interface RpcButton {
  label: string;
  url: string;
}

export interface RpcConfig {
  clientId: string;
  activityType: RpcActivityType;
  headerLang: RpcHeaderLang;
  name: string;
  details: string;
  state: string;
  largeImage: string;
  largeText: string;
  smallImage: string;
  smallText: string;
  timerMode: RpcTimerMode;
  customHours: number;
  customMinutes: number;
  customSeconds: number;
  countdownMinutes: number;
  partyEnabled: boolean;
  partySize: number;
  partyMax: number;
  buttons: RpcButton[];
}

export const DEFAULT_RPC_CONFIG: RpcConfig = {
  clientId: '',
  activityType: 'playing',
  headerLang: 'tr',
  name: 'menekşe',
  details: "menekşe'de takılıyor",
  state: 'gel sen de',
  largeImage: '',
  largeText: 'menekşe',
  smallImage: '',
  smallText: '',
  timerMode: 'custom_elapsed',
  customHours: 431,
  customMinutes: 55,
  customSeconds: 20,
  countdownMinutes: 30,
  partyEnabled: false,
  partySize: 1,
  partyMax: 5,
  buttons: [],
};

export const QUICK_TEMPLATES: { id: string; label: string; config: Partial<RpcConfig> }[] = [
  {
    id: 'menekse',
    label: 'menekşe',
    config: {
      activityType: 'playing',
      headerLang: 'fr',
      name: 'menekşe',
      details: "menekşe'de takılıyor",
      state: 'gel sen de',
      largeText: 'menekşe',
      smallText: '',
      timerMode: 'custom_elapsed',
      customHours: 431,
      customMinutes: 55,
      customSeconds: 20,
      partyEnabled: false,
      buttons: [],
    },
  },
  {
    id: 'coding',
    label: 'Kodlama',
    config: {
      activityType: 'playing',
      headerLang: 'tr',
      name: 'Visual Studio Code',
      details: 'TypeScript üzerinde çalışıyor',
      state: 'NexusConner • src/index.ts',
      largeText: 'TypeScript',
      smallText: 'VS Code',
      timerMode: 'elapsed',
      partyEnabled: false,
      buttons: [{ label: 'Projeye Bak', url: 'https://github.com' }],
    },
  },
  {
    id: 'music',
    label: 'Müzik',
    config: {
      activityType: 'listening',
      headerLang: 'tr',
      name: 'NexusMusic',
      details: 'Favori Playlist',
      state: 'Gece Modu',
      largeText: 'NexusMusic',
      smallText: '',
      timerMode: 'elapsed',
      partyEnabled: false,
      buttons: [],
    },
  },
  {
    id: 'gaming',
    label: 'Oyun',
    config: {
      activityType: 'playing',
      headerLang: 'tr',
      name: 'Valorant',
      details: 'Dereceli Maç',
      state: 'Lobide',
      largeText: 'Valorant',
      smallText: '',
      timerMode: 'elapsed',
      partyEnabled: true,
      partySize: 3,
      partyMax: 5,
      buttons: [],
    },
  },
];

const HEADER_LABELS: Record<RpcHeaderLang, Record<RpcActivityType, string>> = {
  tr: {
    playing: 'Oynuyor',
    listening: 'Dinliyor',
    watching: 'İzliyor',
    competing: 'Yarışıyor',
    streaming: 'Yayında',
  },
  en: {
    playing: 'Playing',
    listening: 'Listening to',
    watching: 'Watching',
    competing: 'Competing in',
    streaming: 'Streaming',
  },
  fr: {
    playing: 'Joue à',
    listening: 'Écoute',
    watching: 'Regarde',
    competing: 'Participe à',
    streaming: 'En direct sur',
  },
};

export function getActivityHeader(type: RpcActivityType, lang: RpcHeaderLang): string {
  return HEADER_LABELS[lang]?.[type] || HEADER_LABELS.tr.playing;
}

export function formatElapsedSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function buildRpcPayloadJson(cfg: RpcConfig) {
  const payload: Record<string, any> = {};
  if (cfg.details.trim()) payload.details = cfg.details.trim();
  if (cfg.state.trim()) payload.state = cfg.state.trim();

  if (cfg.largeImage.trim()) payload.largeImageKey = cfg.largeImage.trim();
  if (cfg.largeText.trim()) payload.largeImageText = cfg.largeText.trim();
  if (cfg.smallImage.trim()) payload.smallImageKey = cfg.smallImage.trim();
  if (cfg.smallText.trim()) payload.smallImageText = cfg.smallText.trim();

  if (cfg.partyEnabled && cfg.partyMax > 0) {
    payload.partySize = Math.max(1, Math.min(cfg.partySize, cfg.partyMax));
    payload.partyMax = Math.max(1, cfg.partyMax);
  }

  const validButtons = cfg.buttons
    .filter((b) => b.label.trim() && /^https?:\/\//i.test(b.url.trim()))
    .slice(0, 2)
    .map((b) => ({ label: b.label.trim().slice(0, 32), url: b.url.trim() }));
  if (validButtons.length > 0) payload.buttons = validButtons;

  return payload;
}

export function generateNodeRunnerScript(cfg: RpcConfig): string {
  const clientId = cfg.clientId.trim() || 'DISCORD_APPLICATION_CLIENT_ID';
  const payload = buildRpcPayloadJson(cfg);
  const offsetSeconds =
    cfg.timerMode === 'custom_elapsed'
      ? Math.max(0, cfg.customHours) * 3600 + Math.max(0, cfg.customMinutes) * 60 + Math.max(0, cfg.customSeconds)
      : 0;

  let timestampCode = '// Zamanlayici kapali';
  if (cfg.timerMode === 'elapsed') {
    timestampCode = 'activity.startTimestamp = Date.now();';
  } else if (cfg.timerMode === 'custom_elapsed') {
    timestampCode = `activity.startTimestamp = Date.now() - (${offsetSeconds} * 1000);`;
  } else if (cfg.timerMode === 'countdown') {
    timestampCode = `activity.endTimestamp = Date.now() + (${Math.max(1, cfg.countdownMinutes)} * 60 * 1000);`;
  }

  return `// Kurulum: npm install discord-rpc
// Calistirma: node rpc-runner.mjs
// Not: Discord Masaustu uygulamasi acik olmalidir.
import RPC from 'discord-rpc';

const clientId = ${JSON.stringify(clientId)};
const rpc = new RPC.Client({ transport: 'ipc' });

rpc.on('ready', async () => {
  const activity = ${JSON.stringify(payload, null, 2)};
  ${timestampCode}

  await rpc.setActivity(activity);
  console.log('Custom RPC aktif:', ${JSON.stringify(cfg.name || 'RPC')});
});

rpc.login({ clientId }).catch((err) => {
  console.error('RPC baglanti hatasi:', err);
  process.exit(1);
});
`;
}

export function generatePythonRunnerScript(cfg: RpcConfig): string {
  const clientId = cfg.clientId.trim() || 'DISCORD_APPLICATION_CLIENT_ID';
  const offsetSeconds =
    cfg.timerMode === 'custom_elapsed'
      ? Math.max(0, cfg.customHours) * 3600 + Math.max(0, cfg.customMinutes) * 60 + Math.max(0, cfg.customSeconds)
      : 0;

  const kwargs: string[] = [];
  if (cfg.details.trim()) kwargs.push(`    details=${JSON.stringify(cfg.details.trim())},`);
  if (cfg.state.trim()) kwargs.push(`    state=${JSON.stringify(cfg.state.trim())},`);
  if (cfg.largeImage.trim()) kwargs.push(`    large_image=${JSON.stringify(cfg.largeImage.trim())},`);
  if (cfg.largeText.trim()) kwargs.push(`    large_text=${JSON.stringify(cfg.largeText.trim())},`);
  if (cfg.smallImage.trim()) kwargs.push(`    small_image=${JSON.stringify(cfg.smallImage.trim())},`);
  if (cfg.smallText.trim()) kwargs.push(`    small_text=${JSON.stringify(cfg.smallText.trim())},`);
  if (cfg.partyEnabled && cfg.partyMax > 0) {
    kwargs.push(`    party_size=[${Math.max(1, Math.min(cfg.partySize, cfg.partyMax))}, ${Math.max(1, cfg.partyMax)}],`);
  }
  const validButtons = cfg.buttons
    .filter((b) => b.label.trim() && /^https?:\/\//i.test(b.url.trim()))
    .slice(0, 2)
    .map((b) => `{"label": ${JSON.stringify(b.label.trim().slice(0, 32))}, "url": ${JSON.stringify(b.url.trim())}}`);
  if (validButtons.length > 0) {
    kwargs.push(`    buttons=[${validButtons.join(', ')}],`);
  }
  if (cfg.timerMode === 'elapsed') {
    kwargs.push('    start=int(time.time()),');
  } else if (cfg.timerMode === 'custom_elapsed') {
    kwargs.push(`    start=int(time.time()) - ${offsetSeconds},`);
  } else if (cfg.timerMode === 'countdown') {
    kwargs.push(`    end=int(time.time()) + ${Math.max(1, cfg.countdownMinutes) * 60},`);
  }

  return `# Kurulum: pip install pypresence
# Calistirma: python rpc_runner.py
# Not: Discord Masaustu uygulamasi acik olmalidir.
import time
from pypresence import Presence

client_id = ${JSON.stringify(clientId)}
rpc = Presence(client_id)
rpc.connect()

rpc.update(
${kwargs.join('\n')}
)

print("Custom RPC aktif: ${cfg.name.replace(/"/g, '\\"')}")
try:
    while True:
        time.sleep(15)
except KeyboardInterrupt:
    rpc.close()
`;
}
