import { NextResponse } from 'next/server';
import { getBotGuilds } from '@/lib/discord';

export const dynamic = 'force-dynamic';

export async function GET() {
  const startTime = Date.now();
  let botOnline = false;
  let botName = 'NexusConner';
  let botAvatar = null;
  let serverCount = 0;
  let ping = 0;

  try {
    const token = (process.env.DISCORD_TOKEN || '').trim();
    if (token) {
      const pingStart = Date.now();
      const res = await fetch('https://discord.com/api/v10/users/@me', {
        headers: { Authorization: `Bot ${token}` },
        cache: 'no-store'
      });
      ping = Date.now() - pingStart;

      if (res.ok) {
        const botData = await res.json();
        botOnline = true;
        botName = botData.username || 'NexusConner';
        botAvatar = botData.avatar
          ? `https://cdn.discordapp.com/avatars/${botData.id}/${botData.avatar}.png`
          : null;

        const guilds = await getBotGuilds();
        serverCount = Array.isArray(guilds) ? guilds.length : 0;
      }
    }
  } catch (error) {
    console.error('Bot status error:', error);
  }

  const hasPg = Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0);
  let dbStatus = hasPg ? 'Bağlı' : 'Yerel';
  let dbEngine = hasPg ? 'PostgreSQL' : 'SQLite3';

  return NextResponse.json({
    bot: {
      online: botOnline,
      name: botName,
      avatar: botAvatar,
      ping: ping > 0 ? `${ping}ms` : '—',
    },
    servers: {
      count: serverCount,
      label: `${serverCount} Sunucu`,
    },
    database: {
      status: dbStatus,
      engine: dbEngine,
    },
    audio: {
      status: 'Hazır',
      engine: '128kbps Opus',
    },
    timestamp: Date.now()
  });
}
