@echo off
title Nexus Platform - Sunucu Yoneticisi
color 0A
echo ================================================================
echo   NEXUS PLATFORM - SUNUCU BASLATICI
echo   Bu pencereyi KAPATMAYIN! Tum kullanicilar buna baglidir.
echo ================================================================
echo.

cd /d "%~dp0"

echo [1/3] Discord Botu baslatiliyor...
start "Nexus Bot" cmd /c "node src/index.js"
timeout /t 2 /nobreak >nul

echo [2/3] NexusMusic Botu baslatiliyor...
start "NexusMusic Bot" cmd /c "cd /d "%~dp0NexusMusic" && node src/index.js"
timeout /t 2 /nobreak >nul

echo [3/3] Dashboard + ngrok tuneli baslatiliyor...
if not exist "%~dp0dashboard\.next\BUILD_ID" (
    echo       Ilk calistirma icin build aliniyor...
    cd /d "%~dp0dashboard"
    call npm run build
    cd /d "%~dp0"
)
start "Nexus Dashboard" cmd /c "cd /d "%~dp0dashboard" && node scripts\ngrok-tunnel.mjs || pause"
timeout /t 3 /nobreak >nul

echo.
echo ================================================================
echo   TAMAM! Her sey sorunsuz calisiyor.
echo   ngrok tuneli otomatik baslatilir. Ayarlar:
echo     dashboard\.env.local  ->  NGROK_AUTHTOKEN ve NGROK_DOMAIN
echo.
echo   Sadece tuneli baslatmak icin : NgrokBaslat.bat
echo   Tunelsiz (VPS/nginx) calistirmak icin: dashboard klasorunde npm start
echo   Tum sistemleri kapatmak icin : Durdur.bat
echo ================================================================
