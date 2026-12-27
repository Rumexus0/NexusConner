import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { getRpcDatabase, mapRpcPresetRow, type RpcPresetRow } from '@/lib/rpc/schema';
import { parsePositiveIntId, requireRpcAuth, scanRpcBodyForAttacks } from '@/lib/rpc/guard';
import { SYSTEM_RPC_PRESETS } from '@/lib/rpc/presets';
import { validatePresetCategory, validateRpcPresetConfig } from '@/lib/rpc/validation';

interface SessionShape {
  user?: { id?: string };
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const categoryFilter = searchParams.get('category');

    const systemPresets = categoryFilter && categoryFilter !== 'All'
      ? SYSTEM_RPC_PRESETS.filter((p) => p.category === categoryFilter)
      : SYSTEM_RPC_PRESETS;

    const session = (await getSession()) as SessionShape;
    const userId = session?.user?.id;
    if (!userId) {
      return NextResponse.json({
        authenticated: false,
        presets: [],
        systemPresets,
      });
    }

    const db = getRpcDatabase();
    const rows = (
      categoryFilter && categoryFilter !== 'All'
        ? db
            .prepare(
              'SELECT id, user_id, name, category, config_json, created_at, updated_at FROM user_rpc_presets WHERE user_id = ? AND category = ? ORDER BY updated_at DESC'
            )
            .all(userId, categoryFilter)
        : db
            .prepare(
              'SELECT id, user_id, name, category, config_json, created_at, updated_at FROM user_rpc_presets WHERE user_id = ? ORDER BY updated_at DESC'
            )
            .all(userId)
    ) as RpcPresetRow[];

    return NextResponse.json({
      authenticated: true,
      presets: rows.map(mapRpcPresetRow),
      systemPresets,
    });
  } catch (error) {
    console.error('RPC presets GET error:', error);
    return NextResponse.json({ error: 'Şablonlar yüklenemedi.' }, { status: 500 });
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

    const attackResp = scanRpcBodyForAttacks(body, auth.ip, '/api/rpc/presets');
    if (attackResp) return attackResp;

    const record = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
    const name = typeof record.name === 'string' ? record.name.trim().slice(0, 60) : '';
    const category = validatePresetCategory(record.category);
    const id = record.id ? parsePositiveIntId(String(record.id)) : null;

    if (!name) {
      return NextResponse.json({ error: 'Şablon adı zorunludur.' }, { status: 400 });
    }

    const rawConfig = record.config ?? record.configuration;
    const configValidation = validateRpcPresetConfig(rawConfig);
    if (!configValidation.ok) {
      return NextResponse.json({ error: configValidation.error }, { status: 400 });
    }

    const db = getRpcDatabase();
    const now = Date.now();
    const serialized = JSON.stringify(configValidation.data);

    if (id) {
      const result = db
        .prepare(
          'UPDATE user_rpc_presets SET name = ?, category = ?, config_json = ?, updated_at = ? WHERE id = ? AND user_id = ?'
        )
        .run(name, category, serialized, now, id, auth.userId);
      if (result.changes === 0) {
        return NextResponse.json({ error: 'Şablon bulunamadı.' }, { status: 404 });
      }
      const updated = db
        .prepare('SELECT id, user_id, name, category, config_json, created_at, updated_at FROM user_rpc_presets WHERE id = ? AND user_id = ?')
        .get(id, auth.userId) as RpcPresetRow | undefined;
      return NextResponse.json({
        success: true,
        id,
        updatedAt: now,
        preset: updated ? mapRpcPresetRow(updated) : null,
      });
    }

    const info = db
      .prepare(
        'INSERT INTO user_rpc_presets (user_id, name, category, config_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(auth.userId, name, category, serialized, now, now);

    const newId = Number(info.lastInsertRowid);
    const created = db
      .prepare('SELECT id, user_id, name, category, config_json, created_at, updated_at FROM user_rpc_presets WHERE id = ? AND user_id = ?')
      .get(newId, auth.userId) as RpcPresetRow | undefined;

    return NextResponse.json(
      {
        success: true,
        id: newId,
        createdAt: now,
        updatedAt: now,
        preset: created ? mapRpcPresetRow(created) : null,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('RPC presets POST error:', error);
    return NextResponse.json({ error: 'Şablon kaydedilemedi.' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await requireRpcAuth(request, { isWrite: true, checkCsrf: true });
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const id = parsePositiveIntId(searchParams.get('id'));
    if (!id) {
      return NextResponse.json({ error: 'Geçersiz şablon ID.' }, { status: 400 });
    }

    const db = getRpcDatabase();
    const result = db
      .prepare('DELETE FROM user_rpc_presets WHERE id = ? AND user_id = ?')
      .run(id, auth.userId);

    if (result.changes === 0) {
      return NextResponse.json({ error: 'Şablon bulunamadı.' }, { status: 404 });
    }

    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error('RPC presets DELETE error:', error);
    return NextResponse.json({ error: 'Şablon silinemedi.' }, { status: 500 });
  }
}
