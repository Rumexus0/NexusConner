# Nexus Dashboard — ngrok Kurulumu

Bu projede ngrok tuneli yeniden kuruldu. Tünel, `dashboard/scripts/ngrok-tunnel.mjs`
tarafından yönetilir; Next.js sunucusunu da ngrok URL'ine göre otomatik başlatır.

## 1. Ngrok hesabı ve anahtarlar

1. https://dashboard.ngrok.com adresinde oturum açın (yoksa ücretsiz hesap açın).
2. **Authtoken**: https://dashboard.ngrok.com/get-started/your-authtoken
3. **Static Domain**: https://dashboard.ngrok.com/domains
   - Ücretsiz planda 1 adet statik domain verilir.
   - Discord OAuth2 için statik domain **zorunludur**. Aksi halde her başlatmada
     URL değişir ve Discord redirect adresini sürekli güncellemeniz gerekir.

## 2. `dashboard/.env.local` dosyasını doldurun

```env
NGROK_AUTHTOKEN=buraya_authtoken
NGROK_DOMAIN=benim-panel.ngrok-free.app

SITE_URL=https://benim-panel.ngrok-free.app
DISCORD_REDIRECT_URI=https://benim-panel.ngrok-free.app/api/auth/callback
```

`NGROK_DOMAIN` değerini **https:// yazmadan** girin.

> `NGROK_AUTHTOKEN` boş bırakılırsa ngrok, bilgisayardaki global ayar
> dosyasındaki (`%LOCALAPPDATA%\ngrok\ngrok.yml`) token'ı kullanır. Projeyi
> taşıyacaksanız token'ı `.env.local` içine de yazmanız önerilir.

## 3. Discord Developer Portal

https://discord.com/developers/applications → uygulamanız → **OAuth2** →

**Redirects** alanına şunu ekleyin:

```
https://benim-panel.ngrok-free.app/api/auth/callback
```

Client ID ve Client Secret değerlerinin `dashboard/.env.local` içindekilerle
aynı olduğundan emin olun.

## 4. Çalıştırma

Proje kökündeki `SunucuBaslat.bat` artık dashboard'u ngrok ile birlikte başlatır.

Alternatif olarak:

```bat
cd dashboard
npm run tunnel
```

Sadece tünel (dashboard zaten çalışıyorsa):

```bat
cd dashboard
npm run tunnel:only
```

veya kökteki `NgrokBaslat.bat`.

Tüneli kapatmak için: `Durdur.bat` veya tünel penceresinde `Ctrl+C`.

## 5. Nasıl çalışıyor?

`npm run tunnel` sırasıyla:

1. `dashboard/.env.local` ve kök `.env` dosyalarını okur.
2. `ngrok http 3000 --url https://<NGROK_DOMAIN>` komutunu başlatır.
3. ngrok'un yerel API'sinden (`http://127.0.0.1:4040/api/tunnels`) gerçek
   public URL'i alır.
4. Next.js'i `SITE_URL`, `DISCORD_REDIRECT_URI` ve `NEXUS_URL` ortam
   değişkenlerini enjekte ederek başlatır.
5. Tünel veya sunucu kapanınca ikisini birlikte temizler.

## 6. Sık karşılaşılan hatalar

| Hata | Çözüm |
| --- | --- |
| `ERR_NGROK_4018` | Authtoken geçersiz. `NGROK_AUTHTOKEN` değerini yenileyin. |
| `ERR_NGROK_334` / endpoint already online | Aynı statik domain başka bir ngrok oturumunda açık. Eski `ngrok.exe` süreçlerini kapatın (`Durdur.bat`). |
| `ERR_NGROK_3200` / domain not found | `NGROK_DOMAIN` hesabınıza ait değil. Ngrok panelinden kopyalayın. |
| Discord `redirect_uri` hatası | Discord portalındaki redirect adresi ile `DISCORD_REDIRECT_URI` birebir aynı olmalı. |
| Tarayıcıda "You are about to visit" uyarısı | Ücretsiz ngrok planının uyarısıdır. "Visit Site" deyin; 7 gün boyunca tekrar çıkmaz. API çağrıları `ngrok-skip-browser-warning` başlığı ile bu ekranı atlar. |

## 7. Güvenlik

- `NGROK_AUTHTOKEN` ve `DISCORD_CLIENT_SECRET` **asla** `NEXT_PUBLIC_` önekiyle
  tanımlanmamalıdır; tarayıcıya sızmamalıdır.
- `.env.local` dosyası `.gitignore` içindedir; commit'lemeyin.
- Üretimde (VPS + nginx + SSL) ngrok kullanmak zorunlu değildir; `npm start`
  yeterlidir. Bu durumda `NGROK_*` değerlerini boş bırakın.
