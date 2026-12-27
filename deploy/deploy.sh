#!/usr/bin/env bash
# =============================================================================
# Nexus Platform - Uygulama dağıtımı / güncellemesi
# Kullanım:  bash deploy/deploy.sh
# Repoyu sunucuya getirdikten SONRA çalıştırılır:
#   - bağımlılıkları kurar (bot + dashboard [+ NexusMusic])
#   - dashboard production build alır
#   - PM2 ile bot + (music) + dashboard başlatır/yeniler
# Tekrar deploy'da (git pull sonrası) aynı script'i tekrar çalıştırman yeterli.
# =============================================================================
set -euo pipefail

# Proje kökü (bu script deploy/ içinde)
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

echo "==> Proje kökü: $ROOT"

if [[ ! -f ecosystem.config.js ]]; then
  echo "HATA: ecosystem.config.js bulunamadı ($ROOT)." >&2
  exit 1
fi

echo "==> [1/5] Bot bağımlılıkları kuruluyor ve derleniyor..."
npm install
npm run build

echo "==> [2/5] Dashboard bağımlılıkları kuruluyor..."
(cd dashboard && npm install)

echo "==> [3/5] Dashboard production build alınıyor..."
(cd dashboard && npm run build)

echo "==> [4/5] NexusMusic kontrol ediliyor..."
if [[ -d "NexusMusic" && -f "NexusMusic/package.json" ]]; then
  echo "   NexusMusic bulundu -> bağımlılıklar kuruluyor ve derleniyor..."
  (cd NexusMusic && npm install && npm run build)
else
  echo "   NexusMusic klasörü yok -> 'nexus-music' PM2 app'i atlanacak."
  # ecosystem.config.js içindeki nexus-music app'i baştan çıkarır; geçici olarak devre dışı bırak.
fi

echo "==> [5/5] PM2 ile servisler başlatılıyor/yenileniyor..."
# NexusMusic yoksa sadece bot + dashboard başlat.
if [[ -d "NexusMusic" && -f "NexusMusic/package.json" ]]; then
  pm2 startOrReload ecosystem.config.js --update-env
else
  pm2 startOrReload ecosystem.config.js --update-env \
    && pm2 delete nexus-music >/dev/null 2>&1 || true
fi

pm2 save

# İlk kurulumda boot için PM2 startup komutu gerekebilir:
if ! pm2 startup >/dev/null 2>&1; then
  echo ""
  echo "NOT: Açılışta otomatik başlatma için yukarıdaki 'pm2 startup' çıktıındaki"
  echo "     komutu kopyalayıp çalıştır (genelde tek bir sudo ... satırıdır)."
fi

echo ""
echo "==============================================================="
echo " Dağıtım tamam. Durum:"
pm2 list
echo "==============================================================="
echo "Loglar için:  pm2 logs        (çıkış: Ctrl+C)"
echo "Sonraki adım: nginx + SSL (bkz. deploy/nexus.nginx.conf başı) ve"
echo "              Discord Developer Portal OAuth2 Redirect URI güncellemesi."
