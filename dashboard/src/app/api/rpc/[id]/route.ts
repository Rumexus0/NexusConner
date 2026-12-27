import { NextResponse } from 'next/server';
import { getRpcDatabase, mapRpcProfileRow, type RpcProfileRow } from '@/lib/rpc/schema';
import { parsePositiveIntId, requireRpcAuth, scanRpcBodyForAttacks } from '@/lib/rpc/guard';
import { validateRpcProfileInput } from '@/lib/rpc/validation';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const auth = await requireRpcAuth(request);
    if (!auth.ok) return auth.response;

    const { id: rawId } = await context.params;
    const id = parsePositiveIntId(rawId);
    if (!id) {
      return NextResponse.json({ error: 'Geçersiz profil ID.' }, { status: 400 });
    }

    const db = getRpcDatabase();
    const row = db
      .prepare('SELECT * FROM rpc_profiles WHERE id = ? AND user_id = ?')
      .get(id, auth.userId) as RpcProfileRow | undefined;

    if (!row) {
      return NextResponse.json({ error: 'RPC profili bulunamadı.' }, { status: 404 });
    }

    return NextResponse.json({ profile: mapRpcProfileRow(row) });
  } catch (error) {
    console.error('RPC [id] GET error:', error);
    return NextResponse.json({ error: 'RPC profili yüklenemedi.' }, { status: 500 });
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const auth = await requireRpcAuth(request, { isWrite: true, checkCsrf: true });
    if (!auth.ok) return auth.response;

    const { id: rawId } = await context.params;
    const id = parsePositiveIntId(rawId);
    if (!id) {
      return NextResponse.json({ error: 'Geçersiz profil ID.' }, { status: 400 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Geçersiz JSON gövdesi.' }, { status: 400 });
    }

    const attackResp = scanRpcBodyForAttacks(body, auth.ip, `/api/rpc/${id}`);
    if (attackResp) return attackResp;

    const db = getRpcDatabase();
    const existingRow = db
      .prepare('SELECT * FROM rpc_profiles WHERE id = ? AND user_id = ?')
      .get(id, auth.userId) as RpcProfileRow | undefined;

    if (!existingRow) {
      return NextResponse.json({ error: 'RPC profili bulunamadı.' }, { status: 404 });
    }

    const existing = mapRpcProfileRow(existingRow);
    const patch = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
    const merged = {
      ...existing,
      ...patch,
      timestamps:
        patch.timestamps && typeof patch.timestamps === 'object'
          ? { ...existing.timestamps, ...(patch.timestamps as Record<string, unknown>) }
          : existing.timestamps,
      party:
        patch.party && typeof patch.party === 'object'
          ? { ...existing.party, ...(patch.party as Record<string, unknown>) }
          : existing.party,
    };

    const validation = validateRpcProfileInput(merged);
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const data = validation.data;
    const now = Date.now();
    db.prepare(`
      UPDATE rpc_profiles
      SET
        name = ?,
        activity_type = ?,
        application_id = ?,
        details = ?,
        state = ?,
        large_image = ?,
        large_image_text = ?,
        small_image = ?,
        small_image_text = ?,
        buttons_json = ?,
        timestamps_json = ?,
        party_json = ?,
        updated_at = ?
      WHERE id = ? AND user_id = ?
    `).run(
      data.name,
      data.activityType,
      data.applicationId || null,
      data.details,
      data.state,
      data.largeImage,
      data.largeImageText,
      data.smallImage,
      data.smallImageText,
      JSON.stringify(data.buttons),
      JSON.stringify(data.timestamps),
      JSON.stringify(data.party),
      now,
      id,
      auth.userId
    );

    const updated = db
      .prepare('SELECT * FROM rpc_profiles WHERE id = ? AND user_id = ?')
      .get(id, auth.userId) as RpcProfileRow | undefined;

    return NextResponse.json({
      profile: updated ? mapRpcProfileRow(updated) : null,
      warnings: validation.warnings,
    });
  } catch (error) {
    console.error('RPC [id] PATCH error:', error);
    return NextResponse.json({ error: 'RPC profili güncellenemedi.' }, { status: 500 });
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const auth = await requireRpcAuth(request, { isWrite: true, checkCsrf: true });
    if (!auth.ok) return auth.response;

    const { id: rawId } = await context.params;
    const id = parsePositiveIntId(rawId);
    if (!id) {
      return NextResponse.json({ error: 'Geçersiz profil ID.' }, { status: 400 });
    }

    const db = getRpcDatabase();
    const result = db
      .prepare('DELETE FROM rpc_profiles WHERE id = ? AND user_id = ?')
      .run(id, auth.userId);

    if (result.changes === 0) {
      return NextResponse.json({ error: 'RPC profili bulunamadı.' }, { status: 404 });
    }

    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error('RPC [id] DELETE error:', error);
    return NextResponse.json({ error: 'RPC profili silinemedi.' }, { status: 500 });
  }
}
