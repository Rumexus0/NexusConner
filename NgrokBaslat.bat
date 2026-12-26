@echo off
chcp 65001 >nul
title Nexus Tunnel
color 0B
echo ================================================================
echo   NEXUS NGROK TUNELI
echo   Dashboard zaten calisiyorsa sadece disariya acmak icin kullan.
echo ================================================================
echo.

cd /d "%~dp0dashboard"
node scripts\ngrok-tunnel.mjs --tunnel-only

if %ERRORLEVEL% NEQ 0 (
    echo.
    echo Tunel baslatilamadi. dashboard\.env.local icindeki
    echo NGROK_AUTHTOKEN ve NGROK_DOMAIN degerlerini kontrol edin.
    pause
)
