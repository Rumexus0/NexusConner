import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getDatabase } from '@/lib/database';

const DISCORD_API = 'https://discord.com/api/v10';

const ALLOWED_LOG_TABLES = new Set([
  'mesaj_log',
  'ban_log',
  'kick_log',
  'jail_log',
  'rol_log',
  'ses_log',
  'uye_log',
  'kanal_log',
  'mod_log',
  'uyari_log',
  'mute_log',
  'tepki_log',
  'komut_log',
  'profil_log',
  'ticket_log',
  'durum_log',
  'otorol_log',
]);

export const dynamic = 'force-dynamic';

export async function POST(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const body = await request.json().catch(() => ({}));
    const logType = typeof body.type === 'string' ? body.type.trim() : 'mesaj_log';

    if (!ALLOWED_LOG_TABLES.has(logType)) {
      return NextResponse.json({ messages: [], error: 'Geçersiz log türü.' }, { status: 400 });
    }

    const db = getDatabase();
    
    // Get the log channel ID from database
    let channelId = null;
    try {
      const row = db.prepare(`SELECT log_channel_id FROM ${logType} WHERE guild_id = ?`).get(guildId);
      channelId = row?.log_channel_id;
    } catch (e) {}

    if (!channelId) {
      return NextResponse.json({ messages: [], error: 'Bu log türü için kanal atanmamış.' });
    }

    // Fetch last 30 messages from Discord API with timestamp to bypass Next.js aggressive cache
    const res = await fetch(`${DISCORD_API}/channels/${channelId}/messages?limit=30&t=${Date.now()}`, {
      headers: { Authorization: `Bot ${process.env.DISCORD_TOKEN}` },
      cache: 'no-store',
      next: { revalidate: 0 }
    });

    if (!res.ok) {
      return NextResponse.json({ messages: [], error: `Discord API hatası: ${res.status}` });
    }

    const rawMessages = await res.json();

    // Format messages for frontend
    const messages = rawMessages.map(msg => ({
      id: msg.id,
      author: {
        username: msg.author.username,
        avatar: msg.author.avatar
          ? `https://cdn.discordapp.com/avatars/${msg.author.id}/${msg.author.avatar}.png?size=64`
          : `https://cdn.discordapp.com/embed/avatars/${parseInt(msg.author.discriminator || '0') % 5}.png`,
        bot: msg.author.bot || false,
      },
      content: msg.content || null,
      embeds: (msg.embeds || []).map(embed => ({
        title: embed.title || null,
        description: embed.description || null,
        color: embed.color || null,
        fields: (embed.fields || []).map(f => ({ name: f.name, value: f.value, inline: f.inline })),
        footer: embed.footer ? { text: embed.footer.text } : null,
        thumbnail: embed.thumbnail ? { url: embed.thumbnail.url } : null,
        timestamp: embed.timestamp || null,
      })),
      timestamp: msg.timestamp,
    }));

    return NextResponse.json({ messages, channelId });
  } catch (error) {
    console.error('Log messages fetch error:', error);
    return NextResponse.json({ messages: [], error: 'Loglar alınamadı.' });
  }
}
