# 🚀 NexusConner — GitHub + Vercel + Railway Kurulum Rehberi

Bu proje **SQLite kodu değiştirilmeden** şu hibrit mimariyle çalışır:

- **Vercel:** Dashboard arayüzü (Next.js UI). `BACKEND_URL` tanımlı olduğunda tüm `/api/*` ve `/uploads/*` isteklerini otomatik olarak Railway'e yönlendirir.
- **Railway (Tek Container + Persistent Volume):**
  - `NexusConner` botu
  - `NexusMusic` botu (FFmpeg + `yt-dlp` hazır)
  - `dashboard` API backend (`next start` — ortak SQLite ve yüklenen dosyalar aynı `/data` diskinde)

---

## 1. GitHub'a Yükleme

Kök `.gitignore` hazırdır (`.env`, `*.db`, `node_modules/`, `.next/`, `ngrok.exe`, `uploads/` dışarıda bırakılır).

```bash
git init
git add .
git commit -m "Initial deploy setup"
git branch -M main
git remote add origin https://github.com/KULLANICI_ADIN/NexusConner.git
git push -u origin main
```

---

## 2. Railway Kurulumu (Botlar + Backend API + SQLite)

1. [railway.app](https://railway.app) → **New Project** → **Deploy from GitHub repo** → `NexusConner` seçin.
2. Railway otomatik olarak `railway.json` ve `Dockerfile` dosyasını algılar.
3. **Volume ekleyin (ÇOK ÖNEMLİ):**
   - Servis → **Volumes** → **Add Volume** → Mount Path: **`/data`**
   - Bu sayede tüm `.db` dosyaları ve `uploads/` yeniden deploylarda silinmez.
4. **Networking → Generate Domain** ile bir Railway URL alın (ör. `https://nexusconner-production.up.railway.app`).
5. **Variables (Ortam Değişkenleri):**
   - `DISCORD_TOKEN` — NexusConner bot tokenı
   - `CLIENT_ID` — NexusConner bot Client ID
   - `MUSIC_DISCORD_TOKEN` — NexusMusic bot tokenı
   - `MUSIC_CLIENT_ID` — NexusMusic bot Client ID
   - `MUSIXMATCH_TOKEN` — *(opsiyonel)* şarkı sözleri tokenı
   - `SITE_URL` — `https://nexusconner.vercel.app`
   - `DASHBOARD_URL` — `https://nexusconner.vercel.app` *(bot `.site` komutu için)*
   - `DISCORD_REDIRECT_URI` — `https://nexusconner.vercel.app/api/auth/callback`
   - `NEXT_PUBLIC_DISCORD_CLIENT_ID` — NexusConner Client ID
   - `DISCORD_CLIENT_SECRET` — Discord OAuth2 Client Secret
   - `SESSION_PASSWORD` — `iron-session` şifreleme anahtarı (min 32 karakter)
   - *(Opsiyonel bot API anahtarları)* `AI_API_KEY`, `OLLAMA_API_URL`, `OLLAMA_MODEL`, `REPLICATE_API_TOKEN`, `ELEVENLABS_API_KEY`, `TAVILY_API_KEY`, `SERPER_API_KEY`

---

## 3. Vercel Kurulumu (Dashboard UI)

1. [vercel.com](https://vercel.com) → **Add New Project** → aynı GitHub reposunu seçin.
2. **Root Directory:** **`dashboard`** olarak ayarlayın.
3. **Environment Variables:**
   - `BACKEND_URL` — Railway URL'iniz (ör. `https://nexusconner-production.up.railway.app`, **sonda `/` olmadan**)
   - `SITE_URL` — Vercel domaininiz (ör. `https://nexusconner.vercel.app`)
4. **Deploy** edin.

---

## 4. Discord Developer Portal Ayarı

- `NexusConner` uygulaması → **OAuth2 → Redirects** içine ekleyin:
  `https://nexusconner.vercel.app/api/auth/callback`
