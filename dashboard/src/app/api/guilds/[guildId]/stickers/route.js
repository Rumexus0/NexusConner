import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { getGuildStickers, deleteGuildSticker, createGuildSticker, invalidateGuildCache } from '@/lib/discord';
import { logDashboardAction } from '@/lib/queries/logs';

export async function GET(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const stickers = await getGuildStickers(guildId);
    return NextResponse.json({ stickers });
  } catch (error) {
    console.error('Stickers fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch stickers' }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const formData = await request.formData();
    const name = formData.get('name');
    const tags = formData.get('tags');
    const file = formData.get('file');

    if (!name || !tags || !file) {
      return NextResponse.json({ error: 'İsim, etiket ve dosya gerekli' }, { status: 400 });
    }

    // Discord API requires a fresh FormData with specific fields
    const discordForm = new FormData();
    discordForm.append('name', name);
    discordForm.append('tags', tags);
    discordForm.append('description', name); // Discord requires description
    
    // Convert Web API File to a Blob that Node fetch understands
    const arrayBuffer = await file.arrayBuffer();
    const blob = new Blob([arrayBuffer], { type: file.type });
    discordForm.append('file', blob, file.name || 'sticker.png');

    const result = await createGuildSticker(guildId, discordForm);
    if (!result) return NextResponse.json({ error: 'Çıkartma eklenemedi' }, { status: 500 });

    logDashboardAction(guildId, access.user.id, 'sticker_add', { name });
    return NextResponse.json({ success: true, sticker: result });
  } catch (error) {
    console.error('Sticker create error:', error);
    return NextResponse.json({ error: 'Failed to create sticker' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  if (access.error) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const { searchParams } = new URL(request.url);
    const stickerId = searchParams.get('stickerId');

    if (!stickerId) return NextResponse.json({ error: 'Sticker ID gerekli' }, { status: 400 });

    const success = await deleteGuildSticker(guildId, stickerId);
    if (!success) return NextResponse.json({ error: 'Çıkartma silinemedi' }, { status: 500 });

    logDashboardAction(guildId, access.user.id, 'sticker_delete', { stickerId });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Sticker delete error:', error);
    return NextResponse.json({ error: 'Failed to delete sticker' }, { status: 500 });
  }
}
