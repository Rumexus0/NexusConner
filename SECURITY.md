# Güvenlik Politikası

## Güvenlik Açığı Bildirme

Bu projede bir güvenlik açığı tespit ederseniz lütfen **herkese açık bir Issue açmayın**.

Bunun yerine:
1. GitHub'daki **Security → Advisories → Report a vulnerability** bölümünü kullanın.
2. Açığın etkisini, yeniden üretme adımlarını ve mümkünse önerilen çözümü paylaşın.

## Temel Güvenlik Kuralları

- `.env`, `.env.local`, `*.db`, `NGROK_AUTHTOKEN` ve API anahtarları **asla** commit edilmemelidir.
- Sunucu tarafı kimlik doğrulama ve OAuth2 `SESSION_PASSWORD` değerleri üretim ortamında güçlü ve benzersiz olmalıdır.
- Dosya yükleme ve harici API çağrıları her zaman doğrulanmalı ve sınırlandırılmalıdır.
