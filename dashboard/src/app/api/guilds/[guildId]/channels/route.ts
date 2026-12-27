import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { getUserGuilds, hasAdminPermission, getGuildChannels } from '@/lib/discord';

export async function GET(request, { params }) {
  const session = await getSession();
  if (!session.user || !session.tokens) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { guildId } = await params;

  try {
    const userGuilds = await getUserGuilds(session.tokens.access_token);
    const guild = userGuilds.find(g => g.id === guildId);
    
    if (!guild || !hasAdminPermission(guild.permissions)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const channels = await getGuildChannels(guildId);
    // Genellikle text, voice, category ayrımı için type özelliğine bakılır. 
    // 0: Text, 2: Voice, 4: Category, 5: News
    const filteredChannels = channels.map(c => ({
      id: c.id,
      name: c.name,
      type: c.type,
      position: c.position,
      parent_id: c.parent_id
    }));

    return NextResponse.json({ channels: filteredChannels });
  } catch (error) {
    console.error('Failed to fetch guild channels:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
