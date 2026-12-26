#!/usr/bin/env bash
# =============================================================================
# DuckDNS updater - VPS IP'ni DuckDNS subdomain'ine baglar
# Kullanim (sunucuda):  sudo bash deploy/duckdns-setup.sh <TOKEN> <subdomain>
#   ornek:              sudo bash deploy/duckdns-setup.sh abc123-def456 nexus-panel
# Sonuc: /etc/cron.d/duckdns her 10 dakikada bir sunucunun public IP'sini
# DuckDNS'e bildirir. Ilk guncelleme hemen yapilir.
# Not: cogu VPS'te IP sabittir; bu cron yine de IP degerse korur.
# =============================================================================
set -euo pipefail

if [[ $EUID -ne 0 ]]; then
  echo "Bu script root/sudo ile calistirilmali: sudo bash deploy/duckdns-setup.sh <TOKEN> <SUB>" >&2
  exit 1
fi

if [[ $# -lt 2 ]]; then
  echo "Kullanim: sudo bash deploy/duckdns-setup.sh <TOKEN> <SUBDOMAIN>"
  echo "  TOKEN      : https://www.duckdns.org 'My profiles' sayfasindaki token"
  echo "  SUBDOMAIN  : 'nexus-panel' (yani .duckdns.org ONEKI)"
  exit 1
fi

TOKEN="$1"
SUB="$2"
DOMAIN="${SUB}.duckdns.org"

echo "==> [1/4] curl paketi kontrol ediliyor..."
command -v curl >/dev/null 2>&1 || apt-get install -y curl

echo "==> [2/4] updater script yaziliyor: /usr/local/bin/duckdns-update.sh"
cat >/usr/local/bin/duckdns-update.sh <<EOF
#!/usr/bin/env bash
set -e
IP=\$(curl -4 -fsS https://api.ipify.org || true)
if [[ -z "\$IP" ]]; then
  IP=\$(curl -4 -fsS https://ifconfig.me || true)
fi
[[ -z "\$IP" ]] && { echo "IP alinamadi"; exit 1; }
curl -fsS "https://www.duckdns.org/update?domains=${SUB}&token=${TOKEN}&ip=\${IP}" >/dev/null
echo "\$(date -Is) DuckDNS guncellendi: ${DOMAIN} -> \${IP}" >> /var/log/duckdns.log
EOF
chmod 700 /usr/local/bin/duckdns-update.sh

echo "==> [3/4] cron kuruluyor (her 10 dakikada bir)..."
cat >/etc/cron.d/duckdns <<EOF
SHELL=/bin/bash
PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
*/10 * * * * root /usr/local/bin/duckdns-update.sh
EOF
chmod 644 /etc/cron.d/duckdns

echo "==> [4/4] ilk guncelleme hemen yapiliyor..."
/usr/local/bin/duckdns-update.sh || {
  echo "Ilk guncelleme basarisiz. Token/subdomain'i kontrol et." >&2
  exit 1
}

echo ""
echo "==============================================================="
echo " DuckDNS aktif:  https://${DOMAIN}"
echo " Log dosyasi:    /var/log/duckdns.log"
echo " Simdi sira:"
echo "   1) deploy/nexus.nginx.conf icinde 'senin-uzantin.duckdns.org'"
echo "      yerine '${DOMAIN}' yaz, nginx'i yeniden yukle."
echo "   2) sudo certbot --nginx -d ${DOMAIN}"
echo "   3) dashboard/.env.local:"
echo "        SITE_URL=https://${DOMAIN}"
echo "        DISCORD_REDIRECT_URI=https://${DOMAIN}/api/auth/callback"
echo "   4) Discord Developer Portal -> OAuth2 Redirect URI'ye ayni adresi ekle."
echo "==============================================================="
