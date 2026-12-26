# Changelog

Bu dosyadaki tüm önemli değişiklikler [Keep a Changelog](https://keepachangelog.com/tr/1.1.0/) biçiminde belgelenir.

## [1.0.0] - 2026-12-26

### Eklenenler
- **Hibrit Bulut Mimarisi:** Vercel (Next.js Dashboard UI) + Railway (Tek Docker Container + `/data` Volume: `NexusConner`, `NexusMusic`, API Backend ve SQLite).
- **GitHub Actions CI:** Otomatik `node --check` (botlar) ve `next build` (dashboard) kontrolleri.
- **Discord Components V2:** Tüm bot çıktıları için modern `Container`, `Section`, `MediaGallery`, `Separator`, `TextDisplay` dönüşüm katmanı.
- **Özel Application Emojileri:** `NexusConner` (`nc_*`) ve `NexusMusic` (`nx_*`) için Discord Developer Portal'a yüklenen tutarlı emoji seti.
- **Kompakt Moderasyon Kartları:** `.mute`, `.unmute`, `.ban`, `.unban`, `.kick`, `.jail`, `.unjail` komutları için Components V2 kart tasarımı.
- **Dokümantasyon:** `README.md`, `DEPLOY.md`, `SECURITY.md`, `CONTRIBUTING.md`, `LICENSE` (MIT) ve `.github` Issue/PR şablonları.

### Düzeltilenler
- `NexusMusic` `/play` akışında `yt-dlp` format hatası giderildi ve `stderr` loglaması eklendi.
- Dashboard `BACKEND_URL` proxy kuralı `beforeFiles` olarak güncellenerek Vercel → Railway `/api/*` yönlendirmesi düzeltildi.
- `hungerGamesManager` ve `settingsCache` üzerinden dashboard Açlık Oyunları başlatma sorunu giderildi.
- `DEPLOY.md`, `README.md` ve `SECURITY.md` içindeki ortam değişkeni isimleri (`SESSION_PASSWORD`, `NEXT_PUBLIC_DISCORD_CLIENT_ID`) kodla eşitlendi.
