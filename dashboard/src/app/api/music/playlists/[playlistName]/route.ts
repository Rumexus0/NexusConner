import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { getMusicDatabase } from '@/lib/database';

export const dynamic = 'force-dynamic';

const TURKISH_MONTHS = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

function formatTurkishDate(timestamp) {
  if (!timestamp) return '1 Nis 2026';
  const date = new Date(Number(timestamp));
  if (isNaN(date.getTime())) return '1 Nis 2026';
  return `${date.getDate()} ${TURKISH_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

function normalizeCoverUrl(url) {
  if (!url) return null;
  const match = url.match(/\/uploads\/playlist-covers\/[^\s"')]+/);
  if (match) {
    return match[0];
  }
  return url;
}

function extractYoutubeId(url, thumb) {
  const target = `${url || ''} ${thumb || ''}`;
  const match = target.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/)|vi\/)([\w-]{11})/i);
  return match ? match[1] : null;
}

function normalizeThumbnail(url, existingThumb) {
  const ytId = extractYoutubeId(url, existingThumb);
  if (ytId) {
    return `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`;
  }
  if (existingThumb) {
    return existingThumb;
  }
  return null;
}

function deriveAlbum(title, author) {
  let clean = (title || '').trim()
    .replace(/\s*\|\s*Official (?:Music )?Video/gi, '')
    .replace(/\s*\|\s*Official Audio/gi, '')
    .replace(/\((?:Official (?:Music )?Video|Official Audio|Lyric Video|Official 4K Video)\)/gi, '')
    .replace(/\[(?:Official (?:Music )?Video|Official Audio|Lyric Video)\]/gi, '')
    .trim();

  let name = clean;
  if (clean.includes(' - ') || clean.includes(' – ')) {
    const parts = clean.split(/\s*[-–]\s*/);
    if (parts.length >= 2) {
      name = parts.slice(1).join(' - ').trim();
    }
  }

  if (/ba sing se/i.test(name)) return 'Ba Sing Se';
  if (/remix/i.test(name)) return name.replace(/\s*\(?remix\)?/i, '').trim() + ' (Remix)';
  if (name.length > 28) return name.slice(0, 25) + '...';
  return name || author || 'Single';
}

function findPlaylist(db, userId, name) {
  const cleanName = (name || '').trim();
  if (!cleanName) return null;

  // 1. Exact match for current user
  let row = db.prepare(`
    SELECT DISTINCT playlist_name, user_id FROM user_playlists 
    WHERE user_id = ? AND playlist_name = ?
    LIMIT 1
  `).get(userId, cleanName);
  if (row) return row;

  // 2. Case-insensitive match for current user
  row = db.prepare(`
    SELECT DISTINCT playlist_name, user_id FROM user_playlists 
    WHERE user_id = ? AND LOWER(playlist_name) = LOWER(?)
    LIMIT 1
  `).get(userId, cleanName);
  if (row) return row;

  // 3. Prefix/fuzzy match for current user (e.g. ismetinmom -> ismetinmomm)
  row = db.prepare(`
    SELECT DISTINCT playlist_name, user_id FROM user_playlists 
    WHERE user_id = ? AND (
      LOWER(playlist_name) LIKE LOWER(?) || '%' OR
      LOWER(?) LIKE LOWER(playlist_name) || '%'
    )
    ORDER BY LENGTH(playlist_name) ASC
    LIMIT 1
  `).get(userId, cleanName, cleanName);
  if (row) return row;

  // 4. Global exact match across any user
  row = db.prepare(`
    SELECT DISTINCT playlist_name, user_id FROM user_playlists 
    WHERE playlist_name = ? OR LOWER(playlist_name) = LOWER(?)
    LIMIT 1
  `).get(cleanName, cleanName);
  if (row) return row;

  // 5. Global fuzzy match
  row = db.prepare(`
    SELECT DISTINCT playlist_name, user_id FROM user_playlists 
    WHERE LOWER(playlist_name) LIKE LOWER(?) || '%' OR
          LOWER(?) LIKE LOWER(playlist_name) || '%'
    ORDER BY LENGTH(playlist_name) ASC
    LIMIT 1
  `).get(cleanName, cleanName);
  if (row) return row;

  // 6. Check user_playlist_settings
  let setRow = db.prepare(`
    SELECT playlist_name, user_id FROM user_playlist_settings
    WHERE playlist_name = ? OR LOWER(playlist_name) = LOWER(?) OR
          LOWER(playlist_name) LIKE LOWER(?) || '%' OR
          LOWER(?) LIKE LOWER(playlist_name) || '%'
    ORDER BY CASE WHEN user_id = ? THEN 0 ELSE 1 END, LENGTH(playlist_name) ASC
    LIMIT 1
  `).get(cleanName, cleanName, cleanName, cleanName, userId);
  if (setRow) return setRow;

  return null;
}

export async function GET(request, { params }) {
  try {
    const session = await getSession();
    if (!session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { playlistName: rawName } = await params;
    const requestedName = decodeURIComponent(rawName);
    const userId = session.user.id;
    const db = getMusicDatabase();

    const playlistMatch = findPlaylist(db, userId, requestedName);

    if (!playlistMatch) {
      return NextResponse.json({ error: 'Playlist bulunamadı' }, { status: 404 });
    }

    const actualName = playlistMatch.playlist_name;
    const ownerId = playlistMatch.user_id;

    const settings = db.prepare(`
      SELECT cover_url, description 
      FROM user_playlist_settings 
      WHERE user_id = ? AND playlist_name = ?
    `).get(ownerId, actualName);

    const rawSongs = db.prepare(`
      SELECT id, playlist_name, title, author, url, duration, thumbnail, created_at, user_id
      FROM user_playlists
      WHERE user_id = ? AND playlist_name = ? AND title != 'Oynatma Listesi Oluşturuldu' AND url != 'https://nexusmusic.bot'
      ORDER BY id ASC
    `).all(ownerId, actualName);

    // Determine owner username
    let ownerUsername = 'hilalyelekcii';
    if (ownerId === session.user.id) {
      ownerUsername = session.user.global_name || session.user.username || 'hilalyelekcii';
    } else if (ownerId === '854601422150696960') {
      ownerUsername = 'hilalyelekcii';
    } else {
      try {
        const profile = db.prepare(`SELECT spotify_username FROM user_spotify WHERE user_id = ?`).get(ownerId);
        if (profile?.spotify_username) ownerUsername = profile.spotify_username;
      } catch (e) {}
    }

    const songs = rawSongs.map((s, idx) => {
      const ytId = extractYoutubeId(s.url, s.thumbnail);
      return {
        ...s,
        youtubeId: ytId,
        thumbnail: normalizeThumbnail(s.url, s.thumbnail),
        album: deriveAlbum(s.title, s.author),
        addedAt: formatTurkishDate(s.created_at),
        addedBy: {
          id: s.user_id || ownerId,
          name: ownerUsername,
          avatar: null
        }
      };
    });

    return NextResponse.json({
      name: actualName,
      requestedName: requestedName,
      customCover: normalizeCoverUrl(settings?.cover_url),
      description: settings?.description || null,
      owner: {
        id: ownerId,
        name: ownerUsername,
        avatar: null
      },
      isOwner: ownerId === userId,
      songs: songs,
      songCount: songs.length
    });
  } catch (error) {
    console.error('Playlist detay getirme hatası:', error);
    return NextResponse.json({ error: 'Playlist detayları alınamadı' }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  try {
    const session = await getSession();
    if (!session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { playlistName: rawName } = await params;
    const requestedName = decodeURIComponent(rawName);
    const userId = session.user.id;
    const db = getMusicDatabase();

    const playlistMatch = findPlaylist(db, userId, requestedName);
    const oldName = playlistMatch ? playlistMatch.playlist_name : requestedName;
    const targetUserId = playlistMatch?.user_id || userId;

    const body = await request.json();
    const newName = body.newName ? body.newName.trim() : null;
    const coverUrl = body.coverUrl !== undefined ? (body.coverUrl ? body.coverUrl.trim() : null) : undefined;
    const description = body.description !== undefined ? body.description.trim() : undefined;

    // 1. Cover URL or Description update
    if (coverUrl !== undefined || description !== undefined) {
      const existingSettings = db.prepare(`
        SELECT cover_url, description FROM user_playlist_settings WHERE user_id = ? AND playlist_name = ?
      `).get(targetUserId, oldName);

      const finalCover = coverUrl !== undefined ? normalizeCoverUrl(coverUrl) : (existingSettings?.cover_url || null);
      const finalDesc = description !== undefined ? description : (existingSettings?.description || null);

      db.prepare(`
        INSERT INTO user_playlist_settings (user_id, playlist_name, cover_url, description, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(user_id, playlist_name) DO UPDATE SET
          cover_url = excluded.cover_url,
          description = excluded.description,
          updated_at = excluded.updated_at
      `).run(targetUserId, oldName, finalCover, finalDesc, Date.now(), Date.now());
    }

    // 2. Playlist Name update
    if (newName && newName !== oldName) {
      if (newName.length < 1 || newName.length > 32) {
        return NextResponse.json({ error: 'Yeni playlist adı 1-32 karakter arasında olmalıdır' }, { status: 400 });
      }

      const existingNew = db.prepare(`
        SELECT id FROM user_playlists 
        WHERE user_id = ? AND playlist_name = ?
        LIMIT 1
      `).get(targetUserId, newName);

      if (existingNew) {
        return NextResponse.json({ error: `"${newName}" isimli bir playlist zaten var` }, { status: 400 });
      }

      db.prepare(`
        UPDATE user_playlists 
        SET playlist_name = ? 
        WHERE user_id = ? AND playlist_name = ?
      `).run(newName, targetUserId, oldName);

      db.prepare(`
        UPDATE user_playlist_settings 
        SET playlist_name = ? 
        WHERE user_id = ? AND playlist_name = ?
      `).run(newName, targetUserId, oldName);
    }

    return NextResponse.json({
      success: true,
      name: newName || oldName,
      coverUrl: coverUrl
    });
  } catch (error) {
    console.error('Playlist güncelleme hatası:', error);
    return NextResponse.json({ error: 'Playlist güncellenemedi' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const session = await getSession();
    if (!session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { playlistName: rawName } = await params;
    const requestedName = decodeURIComponent(rawName);
    const userId = session.user.id;
    const db = getMusicDatabase();

    const playlistMatch = findPlaylist(db, userId, requestedName);
    const playlistName = playlistMatch ? playlistMatch.playlist_name : requestedName;
    const targetUserId = playlistMatch?.user_id || userId;

    const result = db.prepare(`
      DELETE FROM user_playlists 
      WHERE user_id = ? AND playlist_name = ?
    `).run(targetUserId, playlistName);

    db.prepare(`
      DELETE FROM user_playlist_settings 
      WHERE user_id = ? AND playlist_name = ?
    `).run(targetUserId, playlistName);

    return NextResponse.json({ success: true, deletedSongs: result.changes });
  } catch (error) {
    console.error('Playlist silme hatası:', error);
    return NextResponse.json({ error: 'Playlist silinemedi' }, { status: 500 });
  }
}
