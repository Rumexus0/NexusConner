# =============================================================================
# Nexus Platform - Windows VDS Kurulum Scripti
# Kullanim: VDS'e RDP ile baglan, PowerShell'i "Run as Administrator" ac,
#           bu dosyayi sag tik -> "Run with PowerShell" yap
#           veya: Set-ExecutionPolicy Bypass -Scope Process -Force; .\server-setup-win.ps1
#
# Yaptiklari:
#   - Node.js 20 (winget ile)
#   - PM2 (npm global)
#   - nginx (reverse proxy, portable zip)
#   - win-acme (Let's Encrypt SSL icin)
#   - Windows Firewall: 80 + 443 ac
#   - ffmpeg (winget)
#   - yt-dlp (winget)
# =============================================================================

$ErrorActionPreference = "Stop"

# Yonetici kontrolu
if (-not ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    Write-Host "HATA: PowerShell'i 'Run as Administrator' ile acin." -ForegroundColor Red
    exit 1
}

Write-Host "==============================================================" -ForegroundColor Cyan
Write-Host " Nexus Platform - Windows VDS Kurulum" -ForegroundColor Cyan
Write-Host "==============================================================" -ForegroundColor Cyan

# --- 1) winget kontrol ---
Write-Host "`n==> [1/8] winget kontrol ediliyor..." -ForegroundColor Yellow
if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
    Write-Host "winget yok. App Store'dan 'App Installer' kurun veya manual yukleyin." -ForegroundColor Red
    Write-Host "Alternatif: her seyri kendiniz kurun (asagidaki linklere bakin)" -ForegroundColor Yellow
}

# --- 2) Node.js 20 ---
Write-Host "`n==> [2/8] Node.js 20 kurulumu..." -ForegroundColor Yellow
$nodeVer = (node -v 2>$null)
if ($nodeVer -and $nodeVer -match "v20\.") {
    Write-Host "  Node.js zaten kurulu: $nodeVer" -ForegroundColor Green
} else {
    Write-Host "  Node.js 20 kuruluyor (winget)..."
    winget install OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
    Write-Host "  NOT: Kurulumdan sonra PowerShell'i kapatip tekrar acin (PATH guncellenir)." -ForegroundColor Yellow
    Write-Host "  Veya: https://nodejs.org/dist/v20.18.0/node-v20.18.0-x64.msi manual kurulum" -ForegroundColor Yellow
    # PATH'i bu session'da guncelle
    $env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")
}

# --- 3) PM2 ---
Write-Host "`n==> [3/8] PM2 kurulumu..." -ForegroundColor Yellow
npm install -g pm2
$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")
Write-Host "  PM2: $(pm2 -v)" -ForegroundColor Green

# --- 4) ffmpeg ---
Write-Host "`n==> [4/8] ffmpeg kurulumu..." -ForegroundColor Yellow
winget install Gyan.FFmpeg --accept-source-agreements --accept-package-agreements
$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")

# --- 5) yt-dlp ---
Write-Host "`n==> [5/8] yt-dlp kurulumu..." -ForegroundColor Yellow
winget install yt-dlp.yt-dlp --accept-source-agreements --accept-package-agreements
$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")

# --- 6) nginx (portable) ---
Write-Host "`n==> [6/8] nginx (portable) indiriliyor..." -ForegroundColor Yellow
$nginxDir = "C:\nginx"
if (-not (Test-Path $nginxDir)) {
    $nginxZip = "$env:TEMP\nginx.zip"
    $nginxUrl = "https://nginx.org/download/nginx-1.26.2.zip"
    Write-Host "  Indiriliyor: $nginxUrl"
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Invoke-WebRequest -Uri $nginxUrl -OutFile $nginxZip -UseBasicParsing
    Expand-Archive -Path $nginxZip -DestinationPath $env:TEMP -Force
    Move-Item "$env:TEMP\nginx-1.26.2" $nginxDir -Force
    Remove-Item $nginxZip -Force -ErrorAction SilentlyContinue
    Write-Host "  nginx -> $nginxDir" -ForegroundColor Green
} else {
    Write-Host "  nginx zaten mevcut: $nginxDir" -ForegroundColor Green
}

# --- 7) win-acme (Let's Encrypt SSL) ---
Write-Host "`n==> [7/8] win-acme (SSL) indiriliyor..." -ForegroundColor Yellow
$winAcmeDir = "C:\win-acme"
if (-not (Test-Path $winAcmeDir)) {
    New-Item -ItemType Directory -Path $winAcmeDir -Force | Out-Null
    Write-Host "  win-acme'yi su linkten indirin: https://www.win-acme.com/releases/latest" -ForegroundColor Yellow
    Write-Host "  Zip'i $winAcmeDir icine acin." -ForegroundColor Yellow
    Write-Host "  (Otomatik indirme bazen proxy'de basarisiz olur, manual daha guvenilir)" -ForegroundColor Yellow
} else {
    Write-Host "  win-acme zaten mevcut: $winAcmeDir" -ForegroundColor Green
}

# --- 8) Windows Firewall: 80 + 443 ac ---
Write-Host "`n==> [8/8] Firewall kurallari (HTTP 80 + HTTPS 443)..." -ForegroundColor Yellow
# Mevcut kural varsa sil, tekrar ekle
netsh advfirewall firewall delete rule name="Nexus HTTP" 2>$null
netsh advfirewall firewall delete rule name="Nexus HTTPS" 2>$null
netsh advfirewall firewall add rule name="Nexus HTTP" dir=in action=allow protocol=TCP localport=80
netsh advfirewall firewall add rule name="Nexus HTTPS" dir=in action=allow protocol=TCP localport=443
Write-Host "  Port 80 + 443 acildi." -ForegroundColor Green

# --- nginx config olustur ---
Write-Host "`n==> nginx config yaziliyor..." -ForegroundColor Yellow
$nginxConf = @"
worker_processes 1;

events {
    worker_connections 1024;
}

http {
    include       mime.types;
    default_type  application/octet-stream;
    sendfile      on;
    client_max_body_size 15m;

    server {
        listen 80;
        server_name nexusconner.duckdns.org;

        location / {
            proxy_pass http://127.0.0.1:3000;
            proxy_http_version 1.1;
            proxy_set_header Host `$host;
            proxy_set_header X-Real-IP `$remote_addr;
            proxy_set_header X-Forwarded-For `$proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto `$scheme;
            proxy_set_header Upgrade `$http_upgrade;
            proxy_set_header Connection "upgrade";
            proxy_read_timeout 600s;
            proxy_send_timeout 600s;
            proxy_buffering off;
        }
    }
}
"@
Set-Content -Path "$nginxDir\conf\nginx.conf" -Value $nginxConf -Encoding ASCII
Write-Host "  $nginxDir\conf\nginx.conf guncellendi." -ForegroundColor Green

# --- Ozet ---
Write-Host "`n==============================================================" -ForegroundColor Cyan
Write-Host " KURULUM TAMAMLANDI" -ForegroundColor Green
Write-Host "==============================================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Sonraki adimlar:" -ForegroundColor Yellow
Write-Host " 1) Projeyi C:\nexus\NexusConner altına kopyalayin (zaten attiysaniz OK)"
Write-Host " 2) dashboard\.env.local dosyasini guncelleyin (SITE_URL, DISCORD_REDIRECT_URI)"
Write-Host " 3) Bu PowerShell'de su komutlari sirayla calistirin:" -ForegroundColor White
Write-Host ""
Write-Host '    cd C:\nexus\NexusConner' -ForegroundColor White
Write-Host '    npm install' -ForegroundColor White
Write-Host '    cd dashboard; npm install; npm run build; cd ..' -ForegroundColor White
Write-Host '    pm2 start ecosystem.config.js' -ForegroundColor White
Write-Host '    pm2 save' -ForegroundColor White
Write-Host '    pm2 startup' -ForegroundColor White
Write-Host '    start C:\nginx\nginx.exe' -ForegroundColor White
Write-Host ""
Write-Host " 4) win-acme ile SSL: C:\win-acme\Acme.exe calistirin" -ForegroundColor Yellow
Write-Host "    -> 'N' (Create certificate) -> '2' (HTTP validation) -> domain: nexusconner.duckdns.org"
Write-Host "    -> nginx'i SSL config ile guncelleyin"
Write-Host ""
Write-Host " 5) Discord Developer Portal -> OAuth2 Redirect URI:" -ForegroundColor Yellow
Write-Host "    https://nexusconner.duckdns.org/api/auth/callback"
Write-Host ""
Read-Host "Bitirmek icin Enter basin"
