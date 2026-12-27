import { NextResponse } from 'next/server';
import { checkGuildAccess } from '@/lib/guildAccess';
import { logDashboardAction } from '@/lib/queries/logs';
import { PERMISSION_LEVELS } from '@/lib/security/config';

const DISCORD_API = 'https://discord.com/api/v10';

export async function DELETE(request, { params }) {
  const { guildId } = await params;
  const access = await checkGuildAccess(guildId, request);
  
  if (access.error) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  // Sadece yöneticiler rol silebilir
  if (!access.permissionLevel || access.permissionLevel < PERMISSION_LEVELS.ADMINISTRATOR) {
    return NextResponse.json({ error: 'Rol silme işlemi sadece Yöneticiler tarafından yapılabilir.' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { roleId } = body;

    if (!roleId) {
      return NextResponse.json({ error: 'Rol ID eksik.' }, { status: 400 });
    }

    const res = await fetch(`${DISCORD_API}/guilds/${guildId}/roles/${roleId}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bot ${process.env.DISCORD_TOKEN}`,
        'Content-Type': 'application/json'
      }
    });
    
    if (!res.ok) {
      return NextResponse.json({ error: 'Rol silinemedi. Botun yetkisi yetersiz olabilir veya rol Discord tarafında silinmiş olabilir.' }, { status: res.status });
    }

    logDashboardAction(guildId, access.user.id, 'role_delete', { roleId });
    return NextResponse.json({ success: true, message: 'Rol başarıyla silindi.' });
    
  } catch (error) {
    console.error('Role delete error:', error);
    return NextResponse.json({ error: 'Rol silinirken bir hata oluştu.' }, { status: 500 });
  }
}
