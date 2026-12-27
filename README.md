<p align="center">
  <img src="assets/banner.jpg" alt="NexusConner Banner" width="100%" />
</p>

<div align="center">

# NexusConner

**Discord Topluluk Yönetimi, Müzik Botu ve Web Dashboard Platformu**

Modern **Discord Components V2** arayüzü, özel Application Emojileri, `yt-dlp` + `ffmpeg` müzik motoru ve **Next.js 16** gerçek zamanlı web kontrol paneli.

[![CI](https://github.com/Rumexus0/NexusConner/actions/workflows/ci.yml/badge.svg)](https://github.com/Rumexus0/NexusConner/actions/workflows/ci.yml)
[![GitHub Stars](https://img.shields.io/github/stars/Rumexus0/NexusConner?style=flat-square&logo=github)](https://github.com/Rumexus0/NexusConner/stargazers)
[![Last Commit](https://img.shields.io/github/last-commit/Rumexus0/NexusConner?style=flat-square&logo=git)](https://github.com/Rumexus0/NexusConner/commits/main)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](LICENSE)

[![Dashboard](https://img.shields.io/badge/Dashboard-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://nexusconner.vercel.app)
[![Backend](https://img.shields.io/badge/Bots%20%26%20API-Railway-0B0D0E?style=for-the-badge&logo=railway&logoColor=white)](https://nexusconner-production.up.railway.app)
[![discord.js](https://img.shields.io/badge/discord.js-v14-5865F2?style=for-the-badge&logo=discord&logoColor=white)](https://discord.js.org/)
[![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![SQLite](https://img.shields.io/badge/SQLite-better--sqlite3-003B57?style=for-the-badge&logo=sqlite&logoColor=white)](https://www.sqlite.org/)

[Canlı Dashboard](https://nexusconner.vercel.app) · [Kurulum](#-yerel-kurulum) · [Bulut Dağıtım](DEPLOY.md) · [Değişiklik Günlüğü](CHANGELOG.md) · [Hata Bildir](https://github.com/Rumexus0/NexusConner/issues/new?template=bug_report.md)

</div>

---

## Canlı Servisler

| Servis | Adres | Rol |
| :--- | :--- | :--- |
| **Web Dashboard (UI)** | [nexusconner.vercel.app](https://nexusconner.vercel.app) | Next.js 16 arayüzü (`beforeFiles` ile `/api/*` → Railway) |
| **Backend + Botlar** | `nexusconner-production.up.railway.app` | Docker container + `/data` Volume (`NexusConner`, `NexusMusic`, API, SQLite) |

---

## Öne Çıkan Özellikler

| Modül | Kapsam |
| :--- | :--- |
| **NexusConner Bot** | **109** prefix (`.`) ve **30** slash (`/`) komutu — Moderasyon, Kayıt, Ekonomi, Level, Ticket, Rol, Log, Uyarı/Ceza, Sosyal ve Oyun |
| **NexusMusic Bot** | **20** komut (`n+` / `/`) — `yt-dlp` + `ffmpeg` akışı, çalma listeleri, beğenilenler, Spotify, şarkı sözleri, döngü & karıştırma |
| **Web Dashboard** | **Next.js 16 + React 19 + Tailwind CSS 4** panel, **76** API route'u, Discord OAuth2, canlı ayarlar ve müzik stüdyosu |
| **Components V2** | Tüm bot yanıtları **Discord Components V2** (`Container`, `Section`, `MediaGallery`, `Separator`, `TextDisplay`) ve kompakt ceza kartları |
| **Özel Emojiler** | Discord Developer Portal'a yüklenen özel Application Emojileri (`nc_*` & `nx_*`) ile bütünsel arayüz |

---

## Mimari

SQLite veritabanı yapısını değiştirmeden **Vercel (Frontend)** ve **Railway (Botlar + API + Kalıcı Disk)** üzerinde hibrit çalışır:

```mermaid
flowchart LR
    U["Kullanıcı Tarayıcısı"] --> V["Vercel (Next.js Dashboard UI)"]
    V -->|"beforeFiles rewrite: /api/* & /uploads/*"| R["Railway (Docker Container)"]
    subgraph R["Railway (Tek Container + /data Volume)"]
        API["Next.js API Backend"]
        NC["NexusConner Bot"]
        NM["NexusMusic Bot (yt-dlp + ffmpeg)"]
        DB[("SQLite (.db) & uploads")]
        API --- DB
        NC --- DB
        NM --- DB
    end
    NC <--> D["Discord API"]
    NM <--> D
```

---

## Komut Kategorileri

<details>
<summary><b>NexusConner — Prefix Komutları (<code>.</code>) — 109 Komut</b></summary>

`Ekonomi` · `Geliştirici` · `Genel` · `Kayit` · `Level` · `Log` · `Moderasyon` · `Oyun` · `Rol` · `Sosyal` · `Ticket` · `UyariCeza`

</details>

<details>
<summary><b>NexusConner — Slash Komutları (<code>/</code>) — 30 Komut</b></summary>

`Genel` · `Istatistik` · `Kayit` · `Level` · `Moderasyon` · `Rol` · `Sistemler` · `Ticket` · `UyariCeza`

</details>

<details>
<summary><b>NexusMusic — Müzik Komutları (<code>n+</code> & <code>/</code>) — 20 Komut</b></summary>

`play` · `skip` · `pause` · `resume` · `stop` · `queue` · `nowplaying` · `loop` · `shuffle` · `lyrics` · `playlist` · `spotify` · `begenilen` · `begenilenler` · `remove` · `clear` · `music` · `ping`

</details>

---

## Dizin Yapısı

```text
NexusConner/
├── .github/
│   ├── workflows/ci.yml      # Otomatik bot sözdizimi ve dashboard build CI
│   ├── ISSUE_TEMPLATE/       # Hata ve özellik önerisi şablonları
│   └── pull_request_template.md
├── src/                      # NexusConner ana botu (komutlar, handler'lar, Components V2)
├── NexusMusic/               # Müzik botu (yt-dlp + ffmpeg + şarkı sözleri)
├── dashboard/                # Next.js 16 web paneli ve 76 API route'u
│   └── next.config.mjs       # BACKEND_URL beforeFiles rewrite (/api/* & /uploads/*)
├── deploy/
│   └── start-railway.sh      # Railway container başlangıç ve /data symlink betiği
├── Dockerfile                # Botlar + API + ffmpeg + yt-dlp tek imaj
├── railway.json              # Railway build/deploy yapılandırması
├── CHANGELOG.md              # Sürüm geçmişi
├── DEPLOY.md                 # Adım adım Vercel + Railway dağıtım rehberi
└── README.md
```

---

## Yerel Kurulum

### Gereksinimler
- **Node.js** `20+`
- **FFmpeg** & **yt-dlp** (`NexusMusic` ses akışı için)
- **Discord Developer Portal** bot uygulamaları

```bash
git clone https://github.com/Rumexus0/NexusConner.git
cd NexusConner

npm install
cd NexusMusic && npm install && cd ..
cd dashboard && npm install && cd ..

cp .env.example .env
```

| Değişken | Konum | Açıklama |
| :--- | :--- | :--- |
| `DISCORD_TOKEN` | Kök `.env` / Railway | NexusConner bot tokenı |
| `CLIENT_ID` | Kök `.env` / Railway | NexusConner Client ID |
| `MUSIC_DISCORD_TOKEN` | `NexusMusic/.env` / Railway | NexusMusic bot tokenı |
| `MUSIC_CLIENT_ID` | `NexusMusic/.env` / Railway | NexusMusic Client ID |
| `MUSIXMATCH_TOKEN` | `NexusMusic/.env` / Railway | *(Opsiyonel)* Şarkı sözleri tokenı |
| `SITE_URL` | Vercel & Railway | Dashboard adresi (`https://nexusconner.vercel.app`) |
| `BACKEND_URL` | Vercel | Railway backend URL'i (sonda `/` olmadan) |
| `NEXT_PUBLIC_DISCORD_CLIENT_ID` | Vercel & Railway | Discord OAuth2 Client ID |
| `DISCORD_CLIENT_SECRET` | `dashboard/.env.local` / Railway | Discord OAuth2 Client Secret |
| `DISCORD_REDIRECT_URI` | `dashboard/.env.local` / Railway | OAuth2 callback adresi (`/api/auth/callback`) |
| `SESSION_PASSWORD` | `dashboard/.env.local` / Railway | `iron-session` şifreleme anahtarı (min 32 karakter) |
| `DASHBOARD_URL` | Kök `.env` / Railway | Bot `.site` komutu için dashboard adresi |

```bash
# NexusConner Bot
npm start

# NexusMusic Bot
cd NexusMusic && npm start

# Web Dashboard (geliştirme)
cd dashboard && npm run dev
```

---

## Yol Haritası

- [x] Discord Components V2 ve özel Application Emoji altyapısı
- [x] Vercel (UI) + Railway (Botlar + API + `/data` Volume) hibrit dağıtım
- [x] GitHub Actions CI (`node --check` + `next build`)
- [ ] Gerçek zamanlı WebSocket / SSE bildirim akışı
- [ ] Çoklu dil (TR / EN) dashboard desteği

---

## Katkı, Güvenlik ve Lisans

- Katkı rehberi: [CONTRIBUTING.md](CONTRIBUTING.md)
- Güvenlik bildirimi: [SECURITY.md](SECURITY.md)
- Sürüm geçmişi: [CHANGELOG.md](CHANGELOG.md)
- Lisans: [MIT](LICENSE)
