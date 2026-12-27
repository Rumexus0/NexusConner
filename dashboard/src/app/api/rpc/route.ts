import { NextResponse } from 'next/server';
import { getRpcDatabase, mapRpcProfileRow, type RpcProfileRow } from '@/lib/rpc/schema';
import { requireRpcAuth, scanRpcBodyForAttacks } from '@/lib/rpc/guard';
import { validateRpcProfileInput } from '@/lib/rpc/validation';

export async function GET(request: Request) {
  try {
    const auth = await requireRpcAuth(request);
    if (!auth.ok) return auth.response;

    const db = getRpcDatabase();
    const rows = db
      .prepare('SELECT * FROM rpc_profiles WHERE user_id = ? ORDER BY is_active DESC, updated_at DESC')
      .all(auth.userId) as RpcProfileRow[];

    return NextResponse.json({
      profiles: rows.map(mapRpcProfileRow),
    });
  } catch (error) {
    console.error('RPC GET error:', error);
    return NextResponse.json({ error: 'RPC profilleri yüklenemedi.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireRpcAuth(request, { isWrite: true, checkCsrf: true });
    if (!auth.ok) return auth.response;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Geçersiz JSON gövdesi.' }, { status: 400 });
    }

    const attackResp = scanRpcBodyForAttacks(body, auth.ip, '/api/rpc');
    if (attackResp) return attackResp;

    const validation = validateRpcProfileInput(body);
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const data = validation.data;
    const db = getRpcDatabase();
    const now = Date.now();

    const info = db
      .prepare(`
        INSERT INTO rpc_profiles (
          user_id, name, activity_type, application_id,
          details, state, large_image, large_image_text,
          small_image, small_image_text, buttons_json,
          timestamps_json, party_json, is_active,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
      `)
      .run(
        auth.userId,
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
        now
      );

    const created = db
      .prepare('SELECT * FROM rpc_profiles WHERE id = ? AND user_id = ?')
      .get(Number(info.lastInsertRowid), auth.userId) as RpcProfileRow | undefined;

    return NextResponse.json(
      {
        profile: created ? mapRpcProfileRow(created) : null,
        warnings: validation.warnings,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('RPC POST error:', error);
    return NextResponse.json({ error: 'RPC profili oluşturulamadı.' }, { status: 500 });
  }
}
