import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { getMusicDatabase } from '@/lib/database';
import ytSearch from 'yt-search';

export const dynamic = 'force-dynamic';

function extractYoutubeId(target) {
  if (!target) return null;
  const match = target.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/)|vi\/)([\w-]{11})/i);
  return match ? match[1] : null;
}

function findPlaylist(db, userId, name) {
  const cleanName = (name || '').trim();
  if (!cleanName) return null;

  let row = db.prepare(`
    SELECT DISTINCT playlist_name, user_id FROM user_playlists 
    WHERE user_id = ? AND playlist_name = ?
    LIMIT 1
  `).get(userId, cleanName);
  if (row) return row;

  row = db.prepare(`
    SELECT DISTINCT playlist_name, user_id FROM user_playlists 
    WHERE user_id = ? AND LOWER(playlist_name) = LOWER(?)
    LIMIT 1
  `).get(userId, cleanName);
  if (row) return row;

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

  row = db.prepare(`
    SELECT DISTINCT playlist_name, user_id FROM user_playlists 
    WHERE playlist_name = ? OR LOWER(playlist_name) = LOWER(?)
    LIMIT 1
  `).get(cleanName, cleanName);
  if (row) return row;

  row = db.prepare(`
    SELECT DISTINCT playlist_name, user_id FROM user_playlists 
    WHERE LOWER(playlist_name) LIKE LOWER(?) || '%' OR
          LOWER(?) LIKE LOWER(playlist_name) || '%'
    ORDER BY LENGTH(playlist_name) ASC
    LIMIT 1
  `).get(cleanName, cleanName);
  if (row) return row;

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

export async function POST(request, { params }) {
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

    const body = await request.json();
    let { title, author, url, duration, thumbnail } = body;

    if (!title || !title.trim()) {
      return NextResponse.json({ error: 'Şarkı başlığı gereklidir' }, { status: 400 });
    }

    let finalTitle = title.trim();
    let finalAuthor = (author || 'Bilinmiyor').trim();
    let finalUrl = (url || title).trim();
    let finalDuration = (duration || 'Canlı').trim();
    let finalThumbnail = thumbnail || null;

    const ytId = extractYoutubeId(finalUrl) || extractYoutubeId(finalThumbnail);

    if (ytId) {
      finalUrl = `https://www.youtube.com/watch?v=${ytId}`;
      finalThumbnail = `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`;
    } else {
      try {
        const query = `${finalTitle} ${finalAuthor !== 'Bilinmiyor' ? finalAuthor : ''}`.trim();
        const r = await ytSearch(`${query} official audio`);
        const officialAudio = (r?.videos || []).find(v => 
          /official audio|\(audio\)|- topic/i.test(v.title) || (v.author?.name?.toLowerCase().includes('topic'))
        ) || r?.videos?.[0];

        if (officialAudio) {
          finalUrl = `https://www.youtube.com/watch?v=${officialAudio.videoId}`;
          finalThumbnail = `https://i.ytimg.com/vi/${officialAudio.videoId}/hqdefault.jpg`;
          if (officialAudio.timestamp) finalDuration = officialAudio.timestamp;
        }
      } catch (searchErr) {
        console.warn('Song URL auto-resolution warning:', searchErr.message);
      }
    }

    // Check if duplicate in playlist
    const existingSong = db.prepare(`
      SELECT id, title, author FROM user_playlists 
      WHERE user_id = ? AND playlist_name = ? AND (
        (LOWER(TRIM(title)) = LOWER(TRIM(?)) AND LOWER(TRIM(author)) = LOWER(TRIM(?))) OR 
        (? != '' AND url = ?)
      )
      LIMIT 1
    `).get(targetUserId, playlistName, finalTitle, finalAuthor, finalUrl, finalUrl);

    if (existingSong) {
      return NextResponse.json({
        error: `"${finalTitle}" (${finalAuthor}) bu çalma listesinde zaten ekli.`
      }, { status: 400 });
    }

    // Clean up placeholder rows
    db.prepare(`
      DELETE FROM user_playlists 
      WHERE user_id = ? AND playlist_name = ? AND title = 'Oynatma Listesi Oluşturuldu' AND url = 'https://nexusmusic.bot'
    `).run(targetUserId, playlistName);

    const result = db.prepare(`
      INSERT INTO user_playlists (user_id, playlist_name, title, author, url, duration, thumbnail, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      targetUserId,
      playlistName,
      finalTitle,
      finalAuthor,
      finalUrl,
      finalDuration,
      finalThumbnail,
      Date.now()
    );

    return NextResponse.json({
      success: true,
      song: {
        id: result.lastInsertRowid,
        playlist_name: playlistName,
        title: finalTitle,
        author: finalAuthor,
        url: finalUrl,
        duration: finalDuration,
        thumbnail: finalThumbnail,
        created_at: Date.now()
      }
    });
  } catch (error) {
    console.error('Şarkı ekleme hatası:', error);
    return NextResponse.json({ error: 'Şarkı eklenemedi: ' + error.message }, { status: 500 });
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

    const { searchParams } = new URL(request.url);
    const songId = searchParams.get('songId');

    if (!songId) {
      return NextResponse.json({ error: 'Silinecek şarkı ID belirtilmelidir' }, { status: 400 });
    }

    const result = db.prepare(`
      DELETE FROM user_playlists 
      WHERE id = ? AND user_id = ? AND playlist_name = ?
    `).run(songId, targetUserId, playlistName);

    if (result.changes === 0) {
      return NextResponse.json({ error: 'Şarkı bulunamadı veya yetkiniz yok' }, { status: 404 });
    }

    const remaining = db.prepare(`
      SELECT COUNT(*) as count FROM user_playlists WHERE user_id = ? AND playlist_name = ?
    `).get(targetUserId, playlistName);

    if (remaining.count === 0 && playlistName !== 'Beğenilen Şarkılar') {
      db.prepare(`
        INSERT INTO user_playlists (user_id, playlist_name, title, author, url, duration, thumbnail, created_at)
        VALUES (?, ?, 'Oynatma Listesi Oluşturuldu', 'NexusMusic', 'https://nexusmusic.bot', '0:00', null, ?)
      `).run(targetUserId, playlistName, Date.now());
    }

    return NextResponse.json({ success: true, deletedId: songId });
  } catch (error) {
    console.error('Şarkı silme hatası:', error);
    return NextResponse.json({ error: 'Şarkı silinemedi' }, { status: 500 });
  }
}
