#!/usr/bin/env bash
# =============================================================================
# Nexus Platform - VPS tek seferlik kurulum (Ubuntu 22.04 / 24.04)
# Kullanım:  sudo bash deploy/server-setup.sh
# Bu script ngrok yerine geçecek kalıcı sunucu altyapısını hazırlar:
#   Node.js 20.x, PM2, nginx, build araçları, ffmpeg, python + yt-dlp, ufw.
# Not: Bu script henuz domain/nginx/SSL ayarini YAPMAZ; onu deploy.sh + certbot ile yaparsın.
# =============================================================================
set -euo pipefail

if [[ $EUID -ne 0 ]]; then
  echo "Bu script root/sudo ile çalıştırılmalı: sudo bash deploy/server-setup.sh" >&2
  exit 1
fi

echo "==> [1/7] Sistem paketleri güncelleniyor..."
apt-get update -y
apt-get upgrade -y

echo "==> [2/7] Temel araçlar kuruluyor (git, curl, build-tools, python)..."
apt-get install -y git curl wget ca-certificates gnupg \
  build-essential python3 python3-pip \
  ffmpeg

# youtube-dl-exec için yt-dlp (pip üzerinden)
echo "==> yt-dlp kuruluyor..."
pip3 install --upgrade yt-dlp || pip3 install --break-system-packages --upgrade yt-dlp

echo "==> [3/7] Node.js 20.x (NodeSource) kuruluyor..."
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y nodejs

echo "==> [4/7] PM2 global kuruluyor..."
npm install -g pm2

echo "==> [5/7] nginx kuruluyor..."
apt-get install -y nginx
systemctl enable nginx

echo "==> [6/7] Let's Encrypt (certbot) kuruluyor..."
apt-get install -y certbot python3-certbot-nginx

echo "==> [7/7] Firewall (ufw): sadece SSH/HTTP/HTTPS açılıyor..."
if command -v ufw >/dev/null 2>&1; then
  ufw allow OpenSSH
  ufw allow 'Nginx Full'
  ufw --force enable
  ufw status verbose || true
else
  apt-get install -y ufw
  ufw allow OpenSSH
  ufw allow 'Nginx Full'
  ufw --force enable
  ufw status verbose || true
fi

echo ""
echo "==============================================================="
echo " Kurulum bitti. Sürümler:"
node -v
npm -v
pm2 -v || true
nginx -v 2>&1 || true
ffmpeg -version | head -n1 || true
yt-dlp --version || true
echo "==============================================================="
echo ""
echo "Sonraki adımlar:"
echo " 0) DuckDNS'ten ucretsiz subdomain al: https://www.duckdns.org"
echo "    - 'Add domain' -> suan adi + bu VPS'in public IP'si"
echo "    - sudo bash deploy/duckdns-setup.sh <TOKEN> <SUAN_ADI>"
echo " 1) Repoyu sunucuya getir (git clone veya rsync) - klasör yapısı birebir korunmalı"
echo " 2) deploy/nexus.nginx.conf içindeki 'senin-uzantin.duckdns.org' yerine kendi subdomain'ini yaz"
echo " 3) bash deploy/deploy.sh   (npm install + build + pm2 start)"
echo " 4) Subdomain bu sunucunun IP'sine yönledikten sonra:"
echo "      sudo certbot --nginx -d suan-uzantin.duckdns.org"
echo " 5) Discord Developer Portal'da OAuth2 Redirect URI'yi güncelle:"
echo "      https://suan-uzantin.duckdns.org/api/auth/callback"
