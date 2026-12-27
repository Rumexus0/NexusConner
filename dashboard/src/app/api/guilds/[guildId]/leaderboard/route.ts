import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getDatabase } from '@/lib/database';
import { getDiscordUser, getGuildMembers } from '@/lib/discord';

export async function GET(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const db = getDatabase();
    await getGuildMembers(guildId);

    // Message leaderboard - aggregate all dates
    let messageTop = [];
    try {
      messageTop = db.prepare(`
        SELECT user_id, SUM(count) as total_messages
        FROM message_activity
        WHERE guild_id = ?
        GROUP BY user_id
        ORDER BY total_messages DESC
        LIMIT 50
      `).all(guildId);
    } catch (e) {}

    // Voice leaderboard
    let voiceTop = [];
    try {
      voiceTop = db.prepare(`
        SELECT user_id, SUM(seconds) as total_duration
        FROM voice_activity
        WHERE guild_id = ?
        GROUP BY user_id
        ORDER BY total_duration DESC
        LIMIT 50
      `).all(guildId);
    } catch (e) {
      console.error('Voice leaderboard query error:', e);
    }

    // Enrich with user profiles
    const enriched = async (list, key) => {
      return Promise.all(list.map(async (item) => {
        let profile = null;
        try { profile = await getDiscordUser(item.user_id); } catch (e) {}
        return { ...item, profile };
      }));
    };

    const messageTopEnriched = await enriched(messageTop, 'total_messages');
    const voiceTopEnriched = await enriched(voiceTop, 'total_duration');

    return NextResponse.json({ messageTop: messageTopEnriched, voiceTop: voiceTopEnriched });
  } catch (error) {
    console.error('Leaderboard fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch leaderboard' }, { status: 500 });
  }
}
