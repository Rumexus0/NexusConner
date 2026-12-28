import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dashboardDir = path.resolve(__dirname, '..');
const repoRoot = path.resolve(dashboardDir, '..');
const outFile = path.join(dashboardDir, 'src', 'lib', 'commandsData.json');

const CATEGORY_MAP = {
  Moderasyon: 'moderasyon',
  UyariCeza: 'ceza',
  Log: 'log',
  Kayit: 'kayit',
  Sistemler: 'sistemler',
  Ticket: 'sistemler',
  Rol: 'rol',
  Level: 'level',
  Istatistik: 'istatistik',
  Ekonomi: 'ekonomi',
  Oyun: 'oyun',
  Sosyal: 'eglence',
  Genel: 'genel',
  Muzik: 'muzik',
  'Geliştirici': 'gelistirici',
  Gelistirici: 'gelistirici',
};

const CATEGORY_META = [
  {
    key: 'moderasyon',
    label: 'Moderasyon',
    shortLabel: 'Mod',
    description: 'Ban, kick, mute, jail, temizle ve koruma komutları.',
    color: 'emerald',
  },
  {
    key: 'ceza',
    label: 'Uyarı & Ceza',
    shortLabel: 'Ceza',
    description: 'Uyarı, jail/mute rolleri ve ceza bilgi sistemleri.',
    color: 'rose',
  },
  {
    key: 'sistemler',
    label: 'Ayarlar & Sistemler',
    shortLabel: 'Ayarlar',
    description: 'Otorol, hoşgeldin, özel oda, ticket ve panel kurulumları.',
    color: 'slate',
  },
  {
    key: 'log',
    label: 'Log Komutları',
    shortLabel: 'Log',
    description: 'Sunucu içi tüm kayıt ve denetim log kanalı ayarları.',
    color: 'cyan',
  },
  {
    key: 'kayit',
    label: 'Kayıt',
    shortLabel: 'Kayıt',
    description: 'Üye kayıt, kayıtsıza atma ve kayıt sayacı komutları.',
    color: 'teal',
  },
  {
    key: 'rol',
    label: 'Rol Yönetimi',
    shortLabel: 'Rol',
    description: 'Rol verme, alma, oluşturma, bilgi ve listeleme komutları.',
    color: 'indigo',
  },
  {
    key: 'ekonomi',
    label: 'Ekonomi',
    shortLabel: 'Ekonomi',
    description: 'Bakiye, günlük ödül, transfer ve bahis oyunları.',
    color: 'amber',
  },
  {
    key: 'oyun',
    label: 'Oyunlar',
    shortLabel: 'Oyun',
    description: 'Hunger Games ve interaktif mini oyun komutları.',
    color: 'orange',
  },
  {
    key: 'eglence',
    label: 'Eğlence & Sosyal',
    shortLabel: 'Eğlence',
    description: 'Eğlence, etkileşim, ses taşıma ve sosyal komutlar.',
    color: 'yellow',
  },
  {
    key: 'level',
    label: 'Seviye',
    shortLabel: 'Seviye',
    description: 'XP kartı, seviye ayarları ve ödül rolleri.',
    color: 'violet',
  },
  {
    key: 'istatistik',
    label: 'İstatistik',
    shortLabel: 'İstatistik',
    description: 'Ses ve mesaj sıralamaları ile aktiflik kartları.',
    color: 'sky',
  },
  {
    key: 'muzik',
    label: 'Müzik',
    shortLabel: 'Müzik',
    description: 'NexusMusic ses, çalma listesi ve Spotify komutları.',
    color: 'green',
  },
  {
    key: 'genel',
    label: 'Genel & Bilgi',
    shortLabel: 'Genel',
    description: 'Bot/sunucu bilgisi, profil, avatar ve yardımcı araçlar.',
    color: 'blue',
  },
  {
    key: 'gelistirici',
    label: 'Geliştirici',
    shortLabel: 'Dev',
    description: 'Sadece bot sahiplerine özel bakım ve veritabanı komutları.',
    color: 'red',
  },
];

function walk(dir) {
  let results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results = results.concat(walk(full));
    } else if (entry.name.endsWith('.ts') || entry.name.endsWith('.js')) {
      results.push(full);
    }
  }
  return results;
}

function unquote(str) {
  if (!str) return '';
  return str.replace(/\\'/g, "'").replace(/\\"/g, '"').replace(/\\n/g, ' ').trim();
}

function extractStringProp(src, propName) {
  const re = new RegExp(`(?:^|[,{\\s])${propName}\\s*:\\s*(?:'([^'\\\\]*(?:\\\\.[^'\\\\]*)*)'|"([^"\\\\]*(?:\\\\.[^"\\\\]*)*)"|\`([^\`]*)\`)`);
  const m = src.match(re);
  if (!m) return '';
  return unquote(m[1] ?? m[2] ?? m[3] ?? '');
}

function extractArrayProp(src, propName) {
  const re = new RegExp(`(?:^|[,{\\s])${propName}\\s*:\\s*\\[([^\\]]*)\\]`);
  const m = src.match(re);
  if (!m) return [];
  const items = [];
  const strRe = /'([^']*)'|"([^"]*)"|`([^`]*)`/g;
  let sm;
  while ((sm = strRe.exec(m[1])) !== null) {
    const val = unquote(sm[1] ?? sm[2] ?? sm[3] ?? '');
    if (val) items.push(val);
  }
  return items;
}

function extractNumberProp(src, propName) {
  const re = new RegExp(`(?:^|[,{\\s])${propName}\\s*:\\s*(\\d+(?:\\.\\d+)?)`);
  const m = src.match(re);
  return m ? Number(m[1]) : null;
}

function extractPermissionBits(src) {
  const m = src.match(/setDefaultMemberPermissions\s*\(([^)]+)\)/);
  if (!m) return [];
  const raw = m[1];
  const bits = [...raw.matchAll(/PermissionFlagsBits\.(\w+)/g)].map((x) => x[1]);
  return bits;
}

function extractTopLevelExport(src) {
  const idx = src.search(/export\s*=\s*\{|module\.exports\s*=\s*\{/);
  if (idx === -1) return src;
  return src.slice(idx);
}

function extractBuilderHeader(src) {
  const idx = src.indexOf('async execute');
  const head = idx !== -1 ? src.slice(0, idx) : src;
  return head;
}

function extractSubcommands(head) {
  const subs = [];
  const re = /addSubcommand\s*\(\s*(?:\w+|\([^)]*\))\s*=>\s*[\s\S]*?\.setName\(\s*(?:'([^']*)'|"([^"]*)")\s*\)[\s\S]*?\.setDescription\(\s*(?:'([^']*)'|"([^"]*)")\s*\)/g;
  let m;
  while ((m = re.exec(head)) !== null) {
    const name = unquote(m[1] ?? m[2] ?? '');
    const description = unquote(m[3] ?? m[4] ?? '');
    if (name) subs.push({ name, description });
  }
  return subs;
}

function readCommandFile(filePath, depth = 0) {
  const raw = fs.readFileSync(filePath, 'utf8');
  if (depth < 2) {
    const aliasMatch = raw.match(/(?:export\s*=|module\.exports\s*=)\s*require\(\s*['"](\.[^'"]+)['"]\s*\)/);
    if (aliasMatch) {
      const dir = path.dirname(filePath);
      const candidates = [
        path.resolve(dir, aliasMatch[1]),
        path.resolve(dir, `${aliasMatch[1]}.ts`),
        path.resolve(dir, `${aliasMatch[1]}.js`),
      ];
      const target = candidates.find((c) => fs.existsSync(c) && fs.statSync(c).isFile());
      if (target) return readCommandFile(target, depth + 1);
    }
  }
  return raw;
}

function parsePrefixCommand(filePath, baseDir, source) {
  const raw = readCommandFile(filePath);
  const header = extractBuilderHeader(extractTopLevelExport(raw));
  const rel = path.relative(baseDir, filePath);
  const parts = rel.split(path.sep);
  const folder = parts.length > 1 ? parts[0] : source === 'NexusMusic' ? 'Muzik' : 'Genel';
  const fileBase = path.basename(filePath, path.extname(filePath));

  const name = extractStringProp(header, 'name') || fileBase;
  const description = extractStringProp(header, 'description') || 'Açıklama belirtilmedi.';
  const aliases = extractArrayProp(header, 'aliases');
  const usage = extractStringProp(header, 'usage');
  const cooldown = extractNumberProp(header, 'cooldown');
  const permissions = extractArrayProp(header, 'permissions');
  const categoryKey = CATEGORY_MAP[folder] || (source === 'NexusMusic' ? 'muzik' : 'genel');

  return {
    id: `${source === 'NexusMusic' ? 'music_' : ''}prefix_${fileBase}_${folder}`.toLowerCase().replace(/[^a-z0-9_]/g, '_'),
    name,
    description,
    aliases,
    usage,
    cooldown,
    permissions,
    subcommands: [],
    type: 'prefix',
    source,
    folder,
    categoryKey,
  };
}

function parseSlashCommand(filePath, baseDir, source) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const header = extractBuilderHeader(extractTopLevelExport(raw));
  const rel = path.relative(baseDir, filePath);
  const parts = rel.split(path.sep);
  const folder = parts.length > 1 ? parts[0] : source === 'NexusMusic' ? 'Muzik' : 'Genel';
  const fileBase = path.basename(filePath, path.extname(filePath));

  // Cut header before first addSubcommand/addStringOption to avoid matching subcommand name/desc
  const cutIdx = header.search(/\.add(?:Subcommand|SubcommandGroup|StringOption|UserOption|RoleOption|ChannelOption|IntegerOption|NumberOption|BooleanOption|AttachmentOption|MentionableOption)\s*\(/);
  const topHeader = cutIdx !== -1 ? header.slice(0, cutIdx) : header;

  const nameMatch = topHeader.match(/\.setName\(\s*(?:'([^']*)'|"([^"]*)")\s*\)/);
  const descMatch = topHeader.match(/\.setDescription\(\s*(?:'([^']*)'|"([^"]*)")\s*\)/);

  const name = nameMatch ? unquote(nameMatch[1] ?? nameMatch[2] ?? '') : fileBase;
  const description = descMatch ? unquote(descMatch[1] ?? descMatch[2] ?? '') : 'Açıklama belirtilmedi.';
  const permissions = extractPermissionBits(topHeader);
  const subcommands = extractSubcommands(header);
  const categoryKey = CATEGORY_MAP[folder] || (source === 'NexusMusic' ? 'muzik' : 'genel');

  return {
    id: `${source === 'NexusMusic' ? 'music_' : ''}slash_${fileBase}_${folder}`.toLowerCase().replace(/[^a-z0-9_]/g, '_'),
    name,
    description,
    aliases: [],
    usage: '',
    cooldown: null,
    permissions,
    subcommands,
    type: 'slash',
    source,
    folder,
    categoryKey,
  };
}

function readPrefix() {
  try {
    const cfg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'config.json'), 'utf8'));
    return cfg?.bot?.prefix || '.';
  } catch {
    return '.';
  }
}

const sources = [
  { dir: path.join(repoRoot, 'src', 'commands', 'message'), type: 'prefix', source: 'NexusConner' },
  { dir: path.join(repoRoot, 'src', 'commands', 'slash'), type: 'slash', source: 'NexusConner' },
  { dir: path.join(repoRoot, 'NexusMusic', 'src', 'commands', 'message'), type: 'prefix', source: 'NexusMusic' },
  { dir: path.join(repoRoot, 'NexusMusic', 'src', 'commands', 'slash'), type: 'slash', source: 'NexusMusic' },
];

const commands = [];
const seen = new Set();
for (const s of sources) {
  const files = walk(s.dir);
  for (const f of files) {
    const cmd = s.type === 'prefix' ? parsePrefixCommand(f, s.dir, s.source) : parseSlashCommand(f, s.dir, s.source);
    const key = `${cmd.source}:${cmd.type}:${cmd.name.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    commands.push(cmd);
  }
}

// Sort by category order then type (prefix first) then Turkish alphabetical name
const catOrder = new Map(CATEGORY_META.map((c, idx) => [c.key, idx]));
commands.sort((a, b) => {
  const ca = catOrder.get(a.categoryKey) ?? 999;
  const cb = catOrder.get(b.categoryKey) ?? 999;
  if (ca !== cb) return ca - cb;
  if (a.type !== b.type) return a.type === 'prefix' ? -1 : 1;
  return a.name.localeCompare(b.name, 'tr');
});

const countsByCategory = {};
for (const cmd of commands) {
  countsByCategory[cmd.categoryKey] = (countsByCategory[cmd.categoryKey] || 0) + 1;
}

const categories = CATEGORY_META.filter((c) => countsByCategory[c.key] > 0).map((c) => ({
  ...c,
  count: countsByCategory[c.key],
}));

const payload = {
  prefix: readPrefix(),
  updatedAt: new Date().toISOString(),
  total: commands.length,
  prefixCount: commands.filter((c) => c.type === 'prefix').length,
  slashCount: commands.filter((c) => c.type === 'slash').length,
  musicCount: commands.filter((c) => c.source === 'NexusMusic').length,
  categories,
  commands,
};

fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify(payload, null, 2), 'utf8');

console.log(`Extracted ${payload.total} commands (${payload.prefixCount} prefix, ${payload.slashCount} slash, ${payload.musicCount} music) -> ${outFile}`);
const noDesc = commands.filter((c) => c.description === 'Açıklama belirtilmedi.');
if (noDesc.length) {
  console.log('Commands missing description:', noDesc.map((c) => `${c.source}:${c.type}:${c.folder}/${c.name}`));
}
