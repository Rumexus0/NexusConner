import { NextResponse } from 'next/server';
import { checkAdminAccess } from '@/lib/adminAccess';
import { getBotGuilds } from '@/lib/discord';
import { getDatabase, getTicketsDatabase, getGiveawaysDatabase, getMusicDatabase } from '@/lib/database';
import fs from 'fs';
import path from 'path';
import os from 'os';

export const dynamic = 'force-dynamic';

// Güvenli proje kök dizini bulucu (cwd dashboard veya root olsa bile doğru çalışır)
function getAppRoot() {
  const cwd = process.cwd();
  if (fs.existsSync(path.join(cwd, 'NexusMusic')) && fs.existsSync(path.join(cwd, 'src'))) {
    return cwd; // cwd ana proje dizini (NexusConner)
  }
  const parent = path.resolve(cwd, '..');
  if (fs.existsSync(path.join(parent, 'NexusMusic'))) {
    return parent; // cwd dashboard dizini
  }
  return cwd;
}

const ROOT_DIR = getAppRoot();

// Komut dosyalarını tara
function scanCommands(basePath, type) {
  const result = {};
  try {
    if (!fs.existsSync(basePath)) return result;
    const categories = fs.readdirSync(basePath).filter(item => {
      const itemPath = path.join(basePath, item);
      return fs.existsSync(itemPath) && fs.statSync(itemPath).isDirectory();
    });

    for (const category of categories) {
      const categoryPath = path.join(basePath, category);
      result[category] = [];

      try {
        const files = fs.readdirSync(categoryPath).filter(f => f.endsWith('.js'));
        for (const file of files) {
          result[category].push({
            name: file.replace('.js', ''),
            file: file,
            type: type
          });
        }

        // Alt klasörleri de tara
        const subDirs = fs.readdirSync(categoryPath).filter(item => {
          const itemPath = path.join(categoryPath, item);
          return fs.existsSync(itemPath) && fs.statSync(itemPath).isDirectory();
        });
        for (const subDir of subDirs) {
          const subPath = path.join(categoryPath, subDir);
          const subFiles = fs.readdirSync(subPath).filter(f => f.endsWith('.js'));
          for (const file of subFiles) {
            result[category].push({
              name: file.replace('.js', ''),
              file: `${subDir}/${file}`,
              type: type
            });
          }
        }
      } catch (e) {}
    }

    // Doğrudan ana klasördeki .js dosyalarını da 'Genel' olarak ekle
    const rootFiles = fs.readdirSync(basePath).filter(f => f.endsWith('.js'));
    if (rootFiles.length > 0) {
      if (!result['Genel']) result['Genel'] = [];
      for (const file of rootFiles) {
        result['Genel'].push({
          name: file.replace('.js', ''),
          file: file,
          type: type
        });
      }
    }
  } catch (e) {}
  return result;
}

// Dosya boyutunu formatla
function formatFileSize(bytes) {
  if (!bytes || isNaN(bytes)) return '0 KB';
  if (bytes > 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  if (bytes > 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / 1024).toFixed(2)} KB`;
}

// Discord bot profil ve sunucularını paralel ve güvenli çek
async function fetchBotDetails(token) {
  if (!token) return { bot: { online: false, ping: '-' }, servers: { count: 0, totalMembers: 0, list: [] } };

  let botInfo = { online: false, ping: '-' };
  let servers = { count: 0, totalMembers: 0, list: [] };

  try {
    const pingStart = Date.now();
    const res = await fetch('https://discord.com/api/v10/users/@me', {
      headers: { Authorization: `Bot ${token}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(6000)
    });
    const ping = Date.now() - pingStart;

    if (res.ok) {
      const user = await res.json();
      botInfo = {
        id: user.id,
        name: user.username,
        discriminator: user.discriminator,
        tag: user.discriminator && user.discriminator !== '0' ? `${user.username}#${user.discriminator}` : user.username,
        avatar: user.avatar ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=256` : null,
        online: true,
        ping: `${ping}ms`,
        createdAt: user.id ? new Date(Number(BigInt(user.id) >> 22n) + 1420070400000).toISOString() : null
      };

      // Sunucuları çek
      const guildsRes = await fetch('https://discord.com/api/v10/users/@me/guilds', {
        headers: { Authorization: `Bot ${token}` },
        cache: 'no-store',
        signal: AbortSignal.timeout(6000)
      });

      if (guildsRes.ok) {
        const guilds = await guildsRes.json();
        servers.count = guilds.length;

        // Paralel olarak sunucu detaylarını çek (Promise.allSettled)
        const detailPromises = guilds.map(async (guild) => {
          try {
            const detailRes = await fetch(`https://discord.com/api/v10/guilds/${guild.id}?with_counts=true`, {
              headers: { Authorization: `Bot ${token}` },
              cache: 'no-store',
              signal: AbortSignal.timeout(4000)
            });

            if (detailRes.ok) {
              const detail = await detailRes.json();
              return {
                id: detail.id,
                name: detail.name,
                icon: detail.icon ? `https://cdn.discordapp.com/icons/${detail.id}/${detail.icon}.png?size=128` : null,
                memberCount: detail.approximate_member_count || 0,
                onlineCount: detail.approximate_presence_count || 0,
                owner: guild.owner || false,
                features: detail.features || [],
                boostLevel: detail.premium_tier || 0,
                boostCount: detail.premium_subscription_count || 0
              };
            }
          } catch (e) {}

          // Fallback temel guild bilgisi
          return {
            id: guild.id,
            name: guild.name,
            icon: guild.icon ? `https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.png?size=128` : null,
            memberCount: 0,
            onlineCount: 0,
            owner: guild.owner || false,
            features: guild.features || [],
            boostLevel: 0,
            boostCount: 0
          };
        });

        const detailedResults = await Promise.allSettled(detailPromises);
        const detailedList = detailedResults
          .filter(r => r.status === 'fulfilled')
          .map(r => r.value);

        detailedList.forEach(g => {
          servers.totalMembers += g.memberCount || 0;
        });

        servers.list = detailedList.sort((a, b) => b.memberCount - a.memberCount);
      }
    }
  } catch (error) {
    console.error('Bot fetch error:', error);
  }

  return { bot: botInfo, servers };
}

// Veritabanı tablolarını ve kayıt sayılarını çek
function analyzeDatabase(dbInstance, dbFilePath) {
  try {
    if (!fs.existsSync(dbFilePath)) {
      return { exists: false, fileSize: '0 KB', tables: 0, records: {}, tableList: [] };
    }

    const stats = fs.statSync(dbFilePath);
    const fileSize = formatFileSize(stats.size);

    const tables = dbInstance.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all();
    const records = {};
    const tableList = [];

    for (const t of tables) {
      tableList.push(t.name);
      try {
        const c = dbInstance.prepare(`SELECT COUNT(*) as count FROM "${t.name}"`).get();
        records[t.name] = c?.count ?? 0;
      } catch (e) {
        records[t.name] = 0;
      }
    }

    return {
      exists: true,
      fileSize,
      tables: tables.length,
      records,
      tableList
    };
  } catch (e) {
    return { exists: false, fileSize: '0 KB', tables: 0, records: {}, tableList: [] };
  }
}

// Config oku
function readJsonSafe(filePath) {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    }
  } catch (e) {}
  return null;
}

// Env dosyasından değer çek
function readEnvValue(filePath, key) {
  try {
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, 'utf8');
      const match = content.match(new RegExp(`^${key}=(.*)$`, 'm'));
      return match ? match[1].trim() : null;
    }
  } catch (e) {}
  return null;
}

export async function GET(request) {
  const access = await checkAdminAccess();
  if (!access.hasAccess) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  try {
    // ═══════════════════════════════════════════════
    // 1. TOKENLERI AL (NexusConner + NexusMusic)
    // ═══════════════════════════════════════════════
    const connerToken = (
      process.env.DISCORD_TOKEN || 
      readEnvValue(path.join(ROOT_DIR, '.env'), 'DISCORD_TOKEN') || 
      readEnvValue(path.join(ROOT_DIR, 'dashboard/.env.local'), 'DISCORD_TOKEN') || 
      ''
    ).trim();

    const musicToken = (
      readEnvValue(path.join(ROOT_DIR, 'NexusMusic/.env'), 'DISCORD_TOKEN') || 
      ''
    ).trim();

    // Paralel olarak her iki botun bilgilerini çek
    const [connerDetails, musicDetails] = await Promise.all([
      fetchBotDetails(connerToken),
      fetchBotDetails(musicToken)
    ]);

    // ═══════════════════════════════════════════════
    // 2. KOMUTLAR (NexusConner + NexusMusic)
    // ═══════════════════════════════════════════════
    // NexusConner komutları
    const connerSlashPath = path.join(ROOT_DIR, 'src/commands/slash');
    const connerMessagePath = path.join(ROOT_DIR, 'src/commands/message');
    const connerSlash = scanCommands(connerSlashPath, 'slash');
    const connerMessage = scanCommands(connerMessagePath, 'message');
    let connerSlashCount = 0;
    let connerMessageCount = 0;
    Object.values(connerSlash).forEach(cmds => connerSlashCount += cmds.length);
    Object.values(connerMessage).forEach(cmds => connerMessageCount += cmds.length);

    // NexusMusic komutları
    const musicSlashPath = path.join(ROOT_DIR, 'NexusMusic/src/commands/slash');
    const musicMessagePath = path.join(ROOT_DIR, 'NexusMusic/src/commands/message');
    const musicSlash = scanCommands(musicSlashPath, 'slash');
    const musicMessage = scanCommands(musicMessagePath, 'message');
    let musicSlashCount = 0;
    let musicMessageCount = 0;
    Object.values(musicSlash).forEach(cmds => musicSlashCount += cmds.length);
    Object.values(musicMessage).forEach(cmds => musicMessageCount += cmds.length);

    // ═══════════════════════════════════════════════
    // 3. SİSTEM DONANIM & KAYNAKLAR (CPU, RAM, OS)
    // ═══════════════════════════════════════════════
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;
    const memUsagePercent = Math.round((usedMem / totalMem) * 100);

    const cpus = os.cpus();
    const cpuModel = cpus.length > 0 ? cpus[0].model : 'Bilinmeyen İşlemci';
    const cpuSpeed = cpus.length > 0 ? `${(cpus[0].speed / 1000).toFixed(2)} GHz` : '-';
    const cpuCores = cpus.length;

    const memoryProcess = process.memoryUsage();

    const hardware = {
      os: {
        platform: os.platform(),
        type: os.type(),
        release: os.release(),
        arch: os.arch(),
        hostname: os.hostname(),
        systemUptimeSeconds: os.uptime(),
        nodeUptimeSeconds: Math.floor(process.uptime()),
        nodeVersion: process.version
      },
      cpu: {
        model: cpuModel,
        speed: cpuSpeed,
        cores: cpuCores
      },
      memory: {
        total: formatFileSize(totalMem),
        used: formatFileSize(usedMem),
        free: formatFileSize(freeMem),
        percent: memUsagePercent,
        processHeapUsed: formatFileSize(memoryProcess.heapUsed),
        processHeapTotal: formatFileSize(memoryProcess.heapTotal),
        processRss: formatFileSize(memoryProcess.rss)
      }
    };

    // ═══════════════════════════════════════════════
    // 4. VERİTABANLARI (TÜM SQLITE DOSYALARI)
    // ═══════════════════════════════════════════════
    const mainDb = getDatabase();
    const mainDbPath = path.join(ROOT_DIR, 'src/data/bot.db');
    const connerDbInfo = analyzeDatabase(mainDb, mainDbPath);

    let musicDbInfo = { exists: false, fileSize: '0 KB', tables: 0, records: {}, tableList: [] };
    try {
      const mDb = getMusicDatabase();
      const mDbPath = path.join(ROOT_DIR, 'NexusMusic/src/data/bot.db');
      musicDbInfo = analyzeDatabase(mDb, mDbPath);
    } catch (e) {}

    let ticketsDbInfo = { exists: false, fileSize: '0 KB', tables: 0, records: {}, tableList: [] };
    try {
      const tDb = getTicketsDatabase();
      const tDbPath = path.join(ROOT_DIR, 'src/data/tickets.db');
      ticketsDbInfo = analyzeDatabase(tDb, tDbPath);
    } catch (e) {}

    let giveawaysDbInfo = { exists: false, fileSize: '0 KB', tables: 0, records: {}, tableList: [] };
    try {
      const gDb = getGiveawaysDatabase();
      const gDbPath = path.join(ROOT_DIR, 'src/data/giveaways.db');
      giveawaysDbInfo = analyzeDatabase(gDb, gDbPath);
    } catch (e) {}

    // ═══════════════════════════════════════════════
    // 5. SON AKTİVİTELER, UYARILAR & LOGLAR
    // ═══════════════════════════════════════════════
    let recentAudits = [];
    try {
      recentAudits = mainDb.prepare(`
        SELECT id, event_type, severity, action, details, user_id, ip_address, created_at 
        FROM security_audit_logs 
        ORDER BY created_at DESC 
        LIMIT 10
      `).all();
    } catch (e) {}

    let recentWarnings = [];
    try {
      recentWarnings = mainDb.prepare(`
        SELECT id, guild_id, user_id, moderator_id, reason, created_at 
        FROM warnings 
        ORDER BY created_at DESC 
        LIMIT 8
      `).all();
    } catch (e) {}

    let recentSnipes = [];
    try {
      recentSnipes = mainDb.prepare(`
        SELECT id, author_tag, content, timestamp, channel_id 
        FROM snipes 
        ORDER BY timestamp DESC 
        LIMIT 6
      `).all();
    } catch (e) {}

    // ═══════════════════════════════════════════════
    // 6. HARİCİ APILER VE ENTEGRASYONLAR
    // ═══════════════════════════════════════════════
    const rootEnvPath = path.join(ROOT_DIR, '.env');
    const apis = {
      groqAi: {
        configured: !!readEnvValue(rootEnvPath, 'AI_API_KEY'),
        model: readEnvValue(rootEnvPath, 'OLLAMA_MODEL') || 'openai/gpt-oss-120b',
        endpoint: readEnvValue(rootEnvPath, 'OLLAMA_API_URL') || 'Groq Cloud'
      },
      replicate: {
        configured: !!readEnvValue(rootEnvPath, 'REPLICATE_API_TOKEN')
      },
      elevenlabs: {
        configured: !!readEnvValue(rootEnvPath, 'ELEVENLABS_API_KEY')
      },
      tavilySearch: {
        configured: !!readEnvValue(rootEnvPath, 'TAVILY_API_KEY')
      },
      serperSearch: {
        configured: !!readEnvValue(rootEnvPath, 'SERPER_API_KEY')
      },
      ngrokTunnel: {
        domain: readEnvValue(path.join(ROOT_DIR, 'dashboard/.env.local'), 'NGROK_DOMAIN') || readEnvValue(rootEnvPath, 'DASHBOARD_URL') || 'decibel-backup-gazing.ngrok-free.dev',
        configured: true
      }
    };

    // ═══════════════════════════════════════════════
    // 7. SİSTEM HANDLERLARI (NexusConner + NexusMusic)
    // ═══════════════════════════════════════════════
    const connerHandlersPath = path.join(ROOT_DIR, 'src/handlers');
    const connerSystemChecks = [
      { name: 'Mute Manager', file: 'muteManager.js', icon: '🔇', desc: 'Susturma ve ceza sistemi' },
      { name: 'Webhook Handler', file: 'webhookHandler.js', icon: '🔗', desc: 'Gelişmiş webhook yönetimi' },
      { name: 'Protection Handler', file: 'protectionHandler.js', icon: '🛡️', desc: 'Sunucu güvenlik koruması' },
      { name: 'Giveaway Manager', file: 'giveawayManager.js', icon: '🎉', desc: 'Çekiliş motoru' },
      { name: 'Hunger Games Manager', file: 'hungerGamesManager.js', icon: '⚔️', desc: 'Açlık oyunları sistemi' },
      { name: 'Free Games Handler', file: 'freeGamesHandler.js', icon: '🎮', desc: 'Ücretsiz oyun bildirimleri' },
      { name: 'Qwen AI Handler', file: 'qwenHandler.js', icon: '🤖', desc: 'Yapay zeka sohbet sistemi' },
      { name: 'Level Handler', file: 'levelHandler.js', icon: '📊', desc: 'Deneyim ve seviye sistemi' },
      { name: 'Stats Handler', file: 'statsHandler.js', icon: '📈', desc: 'Sunucu istatistik kanalları' },
      { name: 'Özel Oda Handler', file: 'ozelOdaHandler.js', icon: '🔒', desc: 'Sesli özel oda sistemi' },
      { name: 'Settings Cache', file: 'settingsCache.js', icon: '⚙️', desc: 'Dashboard anlık senkron' },
      { name: 'Database Handler', file: 'databaseHandler.js', icon: '💾', desc: 'SQLite veri motoru' }
    ];

    const connerSystems = connerSystemChecks.map(sys => {
      const filePath = path.join(connerHandlersPath, sys.file);
      const exists = fs.existsSync(filePath);
      return {
        name: sys.name,
        icon: sys.icon,
        description: sys.desc,
        status: exists ? 'active' : 'missing',
        fileSize: exists ? formatFileSize(fs.statSync(filePath).size) : null
      };
    });

    const musicHandlersPath = path.join(ROOT_DIR, 'NexusMusic/src/handlers');
    const musicSystemChecks = [
      { name: 'Music Handler', file: 'musicHandler.js', icon: '🎧', desc: 'Ses kuyruğu & playback yöneticisi' },
      { name: 'Command Handler', file: 'commandHandler.js', icon: '⚡', desc: 'Müzik komut yükleyicisi' },
      { name: 'Event Handler', file: 'eventHandler.js', icon: '📡', desc: 'Müzik olay dinleyicisi' },
      { name: 'Database Handler', file: 'databaseHandler.js', icon: '💿', desc: 'Müzik playlist veritabanı' }
    ];

    const musicSystems = musicSystemChecks.map(sys => {
      const filePath = path.join(musicHandlersPath, sys.file);
      const exists = fs.existsSync(filePath);
      return {
        name: sys.name,
        icon: sys.icon,
        description: sys.desc,
        status: exists ? 'active' : 'missing',
        fileSize: exists ? formatFileSize(fs.statSync(filePath).size) : null
      };
    });

    // ═══════════════════════════════════════════════
    // 8. CONFIGLER
    // ═══════════════════════════════════════════════
    const connerConfig = readJsonSafe(path.join(ROOT_DIR, 'config.json'));
    const musicConfig = readJsonSafe(path.join(ROOT_DIR, 'NexusMusic/config.json'));

    // ═══════════════════════════════════════════════
    // 9. EVENT DOSYALARI
    // ═══════════════════════════════════════════════
    const getEvents = (dirPath) => {
      try {
        if (fs.existsSync(dirPath)) {
          return fs.readdirSync(dirPath).filter(f => f.endsWith('.js')).map(f => f.replace('.js', ''));
        }
      } catch (e) {}
      return [];
    };

    const connerEvents = getEvents(path.join(ROOT_DIR, 'src/events'));
    const musicEvents = getEvents(path.join(ROOT_DIR, 'NexusMusic/src/events'));

    // ═══════════════════════════════════════════════
    // RESPONSE
    // ═══════════════════════════════════════════════
    return NextResponse.json({
      hardware,
      bots: {
        conner: {
          info: connerDetails.bot,
          servers: connerDetails.servers,
          commands: {
            slash: connerSlash,
            message: connerMessage,
            slashCount: connerSlashCount,
            messageCount: connerMessageCount,
            totalCount: connerSlashCount + connerMessageCount
          },
          systems: connerSystems,
          events: connerEvents,
          config: connerConfig
        },
        music: {
          info: musicDetails.bot,
          servers: musicDetails.servers,
          commands: {
            slash: musicSlash,
            message: musicMessage,
            slashCount: musicSlashCount,
            messageCount: musicMessageCount,
            totalCount: musicSlashCount + musicMessageCount
          },
          systems: musicSystems,
          events: musicEvents,
          config: musicConfig
        }
      },
      databases: {
        main: connerDbInfo,
        music: musicDbInfo,
        tickets: ticketsDbInfo,
        giveaways: giveawaysDbInfo
      },
      apis,
      activities: {
        recentAudits,
        recentWarnings,
        recentSnipes
      },
      timestamp: Date.now()
    });

  } catch (error) {
    console.error('All-inclusive bot status API error:', error);
    return NextResponse.json({ error: 'Sistem bilgileri alınamadı: ' + error.message }, { status: 500 });
  }
}
