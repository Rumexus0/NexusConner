import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getGuildEmojis, deleteGuildEmoji, createGuildEmoji, updateGuildEmoji, invalidateGuildCache } from '@/lib/discord';
import { logDashboardAction } from '@/lib/queries/logs';

export async function GET(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const emojis = await getGuildEmojis(guildId);
    return NextResponse.json({ emojis });
  } catch (error) {
    console.error('Emojis fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch emojis' }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const body = await request.json();
    const { name, image } = body;
    
    if (!name || !image) {
      return NextResponse.json({ error: 'İsim ve resim gerekli' }, { status: 400 });
    }

    const result = await createGuildEmoji(guildId, name, image);
    if (!result) return NextResponse.json({ error: 'Emoji eklenemedi' }, { status: 500 });
    
    invalidateGuildCache(guildId, 'emojis');
    logDashboardAction(guildId, access.user.id, 'emoji_add', { name });
    return NextResponse.json({ success: true, emoji: result });
  } catch (error) {
    console.error('Emoji create error:', error);
    return NextResponse.json({ error: 'Failed to create emoji' }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const body = await request.json();
    const { emojiId, name } = body;
    
    if (!emojiId || !name) {
      return NextResponse.json({ error: 'Emoji ID ve yeni isim gerekli' }, { status: 400 });
    }

    const result = await updateGuildEmoji(guildId, emojiId, name);
    if (!result) return NextResponse.json({ error: 'Emoji adı değiştirilemedi' }, { status: 500 });

    invalidateGuildCache(guildId, 'emojis');
    logDashboardAction(guildId, access.user.id, 'emoji_update', { emojiId, name });
    return NextResponse.json({ success: true, emoji: result });
  } catch (error) {
    console.error('Emoji update error:', error);
    return NextResponse.json({ error: 'Failed to update emoji' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const { searchParams } = new URL(request.url);
    const emojiId = searchParams.get('emojiId');
    
    if (!emojiId) return NextResponse.json({ error: 'Emoji ID gerekli' }, { status: 400 });
    
    const success = await deleteGuildEmoji(guildId, emojiId);
    if (!success) return NextResponse.json({ error: 'Emoji silinemedi' }, { status: 500 });
    
    invalidateGuildCache(guildId, 'emojis');
    logDashboardAction(guildId, access.user.id, 'emoji_delete', { emojiId });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Emoji delete error:', error);
    return NextResponse.json({ error: 'Failed to delete emoji' }, { status: 500 });
  }
}
