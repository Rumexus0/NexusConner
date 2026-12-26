<div align="center">

# NexusConner

**Discord Topluluk Yönetimi, Müzik Botu ve Web Dashboard Platformu**

Modern **Discord Components V2** arayüzü, özel Application Emojileri, yüksek kaliteli müzik akışı ve **Next.js 16** tabanlı gerçek zamanlı web kontrol paneli.

[![Live Demo](https://img.shields.io/badge/Dashboard-nexusconner.vercel.app-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://nexusconner.vercel.app)
[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![discord.js](https://img.shields.io/badge/discord.js-v14-5865F2?style=for-the-badge&logo=discord&logoColor=white)](https://discord.js.org/)
[![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![SQLite](https://img.shields.io/badge/SQLite-better--sqlite3-003B57?style=for-the-badge&logo=sqlite&logoColor=white)](https://www.sqlite.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)](LICENSE)

[Canlı Dashboard](https://nexusconner.vercel.app) · [Kurulum Rehberi](#-yerel-kurulum) · [Bulut Dağıtım (Vercel + Railway)](DEPLOY.md) · [Hata Bildir](https://github.com/Rumexus0/NexusConner/issues/new?template=bug_report.md)

</div>

---

## Öne Çıkanlar

| Modül | Özellikler |
| :--- | :--- |
| **NexusConner Bot** | **109** prefix (`.`) ve **30** slash (`/`) komutu — Moderasyon, Kayıt, Ekonomi, Level, Ticket, Rol, Log, Uyarı/Ceza, Sosyal ve Oyun sistemleri |
| **NexusMusic Bot** | **20** komut (`n+` / `/`) — `yt-dlp` + `ffmpeg` tabanlı akış, çalma listeleri, beğenilenler, Spotify entegrasyonu, şarkı sözleri (lyrics), döngü ve karıştırma |
| **Web Dashboard** | **Next.js 16 + React 19 + Tailwind CSS 4** tabanlı panel, **76** API route'u, Discord OAuth2 girişi, canlı ayar senkronizasyonu ve müzik stüdyo arayüzü |
| **Components V2** | Tüm bot çıktıları Discord **Components V2** (`Container`, `Section`, `MediaGallery`, `Separator`, `TextDisplay`) ve kompakt ceza kartları olarak render edilir |
| **Özel Emojiler** | Discord Developer Portal'a doğrudan yüklenen Application Emojileri (`nc_*` & `nx_*`) ile tutarlı görsel kimlik |

---

## Mimari

Proje, SQLite veritabanı yapısını değiştirmeden **Vercel (Frontend)** ve **Railway (Botlar + API + Kalıcı Disk)** üzerinde hibrit olarak çalışacak şekilde yapılandırılmıştır:

```mermaid
flowchart LR
    U[Kullanıcı Tarayıcısı] --> V["Vercel (Next.js Dashboard UI)"]
    V -->|"/api/* & /uploads/* rewrite"| R["Railway (Docker Container)"]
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
├── src/                      # NexusConner ana botu (komutlar, handler'lar, Components V2)
│   ├── commands/             # Prefix ve Slash komutları
│   ├── handlers/             # Event, moderasyon, Hunger Games, cache ve DB yöneticileri
│   └── utils/                # v2Components, özel emoji sabitleri ve yardımcılar
├── NexusMusic/               # Müzik botu (yt-dlp + ffmpeg + şarkı sözleri)
│   └── src/
├── dashboard/                # Next.js 16 web paneli ve 76 API route'u
│   ├── src/app/
│   ├── next.config.mjs       # BACKEND_URL varsa /api/* ve /uploads/* rewrite
│   └── package.json
├── deploy/
│   └── start-railway.sh      # Railway container başlangıç ve /data symlink betiği
├── Dockerfile                # Botlar + API + ffmpeg + yt-dlp tek imaj
├── railway.json              # Railway build/deploy yapılandırması
├── .env.example              # Ortam değişkeni şablonu
├── DEPLOY.md                 # Adım adım Vercel + Railway dağıtım rehberi
└── README.md
```

---

## Yerel Kurulum

### Gereksinimler
- **Node.js** `20+`
- **FFmpeg** (ses/müzik işleme için)
- **yt-dlp** (`NexusMusic` ses akışı için)
- **Discord Developer Portal**'da oluşturulmuş bot uygulamaları

### 1. Repoyu klonlayın
```bash
git clone https://github.com/Rumexus0/NexusConner.git
cd NexusConner
```

### 2. Bağımlılıkları yükleyin
```bash
npm install
cd NexusMusic && npm install && cd ..
cd dashboard && npm install && cd ..
```

### 3. Ortam değişkenlerini ayarlayın
Kök dizindeki `.env.example` dosyasını kopyalayıp kendi bilgilerinizi girin:
```bash
cp .env.example .env
```

| Değişken | Konum | Açıklama |
| :--- | :--- | :--- |
| `DISCORD_TOKEN` | Kök `.env` / Railway | NexusConner bot tokenı |
| `CLIENT_ID` | Kök `.env` / Railway | NexusConner uygulama Client ID |
| `MUSIC_DISCORD_TOKEN` | `NexusMusic/.env` / Railway | NexusMusic bot tokenı |
| `MUSIC_CLIENT_ID` | `NexusMusic/.env` / Railway | NexusMusic uygulama Client ID |
| `MUSIXMATCH_TOKEN` | `NexusMusic/.env` / Railway | *(Opsiyonel)* Şarkı sözleri servisi tokenı |
| `SITE_URL` | Vercel & Railway | Dashboard adresi (ör. `https://nexusconner.vercel.app`) |
| `BACKEND_URL` | Vercel | Railway backend URL'i (sonda `/` olmadan) |
| `NEXT_PUBLIC_DISCORD_CLIENT_ID` | Vercel & Railway | Discord OAuth2 Client ID |
| `DISCORD_CLIENT_SECRET` | `dashboard/.env.local` / Railway | Discord OAuth2 Client Secret |
| `DISCORD_REDIRECT_URI` | `dashboard/.env.local` / Railway | OAuth2 callback adresi (`/api/auth/callback`) |
| `SESSION_PASSWORD` | `dashboard/.env.local` / Railway | `iron-session` şifreleme anahtarı (min 32 karakter) |
| `DASHBOARD_URL` | Kök `.env` / Railway | Bot `.site` komutu için dashboard adresi |

### 4. Çalıştırın
```bash
# 1. NexusConner Bot
npm start

# 2. NexusMusic Bot
cd NexusMusic && npm start

# 3. Dashboard (geliştirme)
cd dashboard && npm run dev
```

> **Üretim / Bulut Kurulumu:** Adım adım **Vercel + Railway** dağıtım talimatları için [DEPLOY.md](DEPLOY.md) dosyasına bakın.

---

## Katkıda Bulunma

Katkılara açığız! Lütfen değişiklik göndermeden önce [CONTRIBUTING.md](CONTRIBUTING.md) dosyasını okuyun.

## Güvenlik

Bir güvenlik açığı bulursanız lütfen herkese açık Issue açmak yerine [SECURITY.md](SECURITY.md) dosyasındaki yönergeleri izleyin.

## Lisans

Bu proje [MIT Lisansı](LICENSE) altında lisanslanmıştır.
