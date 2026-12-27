#!/usr/bin/env bash
set -e

DATA_ROOT="${DATA_ROOT:-/data}"

# Kalıcı Volume dizinleri (Railway Volume /data olarak bağlanmalı)
mkdir -p "$DATA_ROOT/bot-data" "$DATA_ROOT/music-data" "$DATA_ROOT/uploads"

# İlk açılışta mevcut data klasör içeriği varsa volume'a taşı (mevcut DB'yi ezmez)
link_dir() {
  local target="$1"
  local link_path="$2"
  mkdir -p "$(dirname "$link_path")"
  if [ -d "$link_path" ] && [ ! -L "$link_path" ]; then
    cp -rn "$link_path"/. "$target"/ 2>/dev/null || true
    rm -rf "$link_path"
  fi
  if [ ! -e "$link_path" ]; then
    ln -s "$target" "$link_path"
  fi
}

link_dir "$DATA_ROOT/bot-data" "/app/src/data"
link_dir "$DATA_ROOT/music-data" "/app/NexusMusic/src/data"
link_dir "$DATA_ROOT/uploads" "/app/dashboard/public/uploads"

export BOT_DB_PATH="$DATA_ROOT/bot-data/bot.db"
export MUSIC_DB_PATH="$DATA_ROOT/music-data/bot.db"
echo "[Railway] BOT_DB_PATH=$BOT_DB_PATH"

# PostgreSQL'den tüm kalıcı DB snapshot'larını geri yükle (ban_logs, level, jail, mute, ticket, giveaway, hungerGames vb.)
if [ -n "${DATABASE_URL:-}" ]; then
  echo "[Railway] PostgreSQL snapshot geri yükleniyor..."
  (cd /app && node dist/scripts/pgPull.js) || echo "[Railway] UYARI: pgPull başarısız oldu, mevcut dosyalarla devam ediliyor."
fi

ls -lh "$DATA_ROOT/bot-data" 2>/dev/null || true

# Railway servis port'u
export PORT="${PORT:-3000}"

# 1) NexusConner botu (isteğe bağlı token varsa başlat)
if [ -n "$DISCORD_TOKEN" ]; then
  echo "[Railway] NexusConner botu başlatılıyor..."
  (cd /app && node dist/index.js) &
  BOT_PID=$!
else
  echo "[Railway] UYARI: DISCORD_TOKEN tanımlı değil, NexusConner atlandı."
fi

# 2) NexusMusic botu (MUSIC_DISCORD_TOKEN tanımlıysa başlat)
if [ -n "$MUSIC_DISCORD_TOKEN" ]; then
  echo "[Railway] NexusMusic botu başlatılıyor..."
  (cd /app/NexusMusic && DISCORD_TOKEN="$MUSIC_DISCORD_TOKEN" CLIENT_ID="${MUSIC_CLIENT_ID:-$CLIENT_ID}" node dist/index.js) &
  MUSIC_PID=$!
else
  echo "[Railway] Bilgi: MUSIC_DISCORD_TOKEN tanımlı değil, NexusMusic atlandı."
fi

# 3) Dashboard API backend (Next.js production)
echo "[Railway] Dashboard API backend başlatılıyor (port $PORT)..."
cd /app/dashboard
npx next start -H 0.0.0.0 -p "$PORT" &
NEXT_PID=$!

# SIGTERM/SIGINT sinyalini tum sureclere ilet (WAL checkpoint guvenligi icin)
shutdown() {
  echo "[Railway] Kapanis sinyali alindi, surecler duzgun kapatiliyor..."
  [ -n "${BOT_PID:-}" ] && kill -TERM "$BOT_PID" 2>/dev/null || true
  [ -n "${MUSIC_PID:-}" ] && kill -TERM "$MUSIC_PID" 2>/dev/null || true
  [ -n "${NEXT_PID:-}" ] && kill -TERM "$NEXT_PID" 2>/dev/null || true
  wait 2>/dev/null || true
  exit 0
}
trap shutdown TERM INT
wait "$NEXT_PID"
