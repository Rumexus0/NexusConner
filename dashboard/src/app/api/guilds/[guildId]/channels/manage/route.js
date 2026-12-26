import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getGuildChannels, updateChannelPermissions, setChannelSlowmode, sendChannelMessage, invalidateGuildCache } from '@/lib/discord';
import { logDashboardAction } from '@/lib/queries/logs';

export async function GET(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const channels = await getGuildChannels(guildId);
    // Only text channels (type 0) and announcement channels (type 5)
    const textChannels = channels.filter(c => c.type === 0 || c.type === 5);
    
    const result = textChannels.map(ch => {
      // Check if @everyone role has SEND_MESSAGES denied
      const everyoneOverwrite = (ch.permission_overwrites || []).find(o => String(o.id) === String(guildId));
      const SEND_MESSAGES = 1n << 11n;
      let isLocked = false;
      if (everyoneOverwrite) {
        const deny = BigInt(everyoneOverwrite.deny || '0');
        isLocked = (deny & SEND_MESSAGES) === SEND_MESSAGES;
      }
      return {
        id: ch.id,
        name: ch.name,
        type: ch.type,
        position: ch.position,
        parent_id: ch.parent_id,
        rate_limit_per_user: ch.rate_limit_per_user || 0,
        isLocked,
        permission_overwrites: ch.permission_overwrites || []
      };
    });

    // Get categories for grouping
    const categories = channels.filter(c => c.type === 4).map(c => ({ id: c.id, name: c.name, position: c.position }));

    return NextResponse.json({ channels: result, categories });
  } catch (error) {
    console.error('Channels fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch channels' }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const body = await request.json();
    const { action, channelId, value } = body;

    if (action === 'lock' || action === 'unlock') {
      const SEND_MESSAGES = 1n << 11n;
      const SEND_MESSAGES_IN_THREADS = 1n << 38n;
      const ADD_REACTIONS = 1n << 6n;
      
      if (action === 'lock') {
        const deny = SEND_MESSAGES | SEND_MESSAGES_IN_THREADS | ADD_REACTIONS;
        await updateChannelPermissions(channelId, guildId, '0', String(deny), 0);
        await sendChannelMessage(channelId, { content: `🔒 Bu kanal **${access.user.username}** tarafından kontrol paneli üzerinden kilitlendi.` });
      } else {
        // Unlock: remove deny for SEND_MESSAGES
        await updateChannelPermissions(channelId, guildId, '0', '0', 0);
        await sendChannelMessage(channelId, { content: `🔓 Bu kanalın kilidi **${access.user.username}** tarafından kontrol paneli üzerinden açıldı.` });
      }
      
      invalidateGuildCache(guildId, 'channels');
      logDashboardAction(guildId, access.user.id, action === 'lock' ? 'channel_lock' : 'channel_unlock', { channelId });
      return NextResponse.json({ success: true });
    }

    if (action === 'slowmode') {
      const seconds = parseInt(value) || 0;
      if (seconds < 0 || seconds > 21600) {
        return NextResponse.json({ error: 'Slowmode 0-21600 saniye arası olmalı' }, { status: 400 });
      }
      const result = await setChannelSlowmode(channelId, seconds);
      if (!result) return NextResponse.json({ error: 'Slowmode ayarlanamadı' }, { status: 500 });
      
      invalidateGuildCache(guildId, 'channels');
      logDashboardAction(guildId, access.user.id, 'channel_slowmode', { channelId, seconds });
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    console.error('Channels update error:', error);
    return NextResponse.json({ error: 'Failed to update channel' }, { status: 500 });
  }
}
