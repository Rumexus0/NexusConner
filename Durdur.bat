@echo off
title Nexus Platform - Tum Servisleri Kapat
color 0C
echo ================================================================
echo   NEXUS PLATFORM - SERVISLERI DURDURMA ARACI
echo ================================================================
echo.

echo Tum Nexus servisleri guvenle kapatiliyor...
echo.

:: Nexus pencerelerini kapat
taskkill /FI "WINDOWTITLE eq Nexus Bot*" /F /T >nul 2>&1
taskkill /FI "WINDOWTITLE eq NexusMusic Bot*" /F /T >nul 2>&1
taskkill /FI "WINDOWTITLE eq Nexus Dashboard*" /F /T >nul 2>&1
taskkill /FI "WINDOWTITLE eq Nexus Tunnel*" /F /T >nul 2>&1
taskkill /FI "WINDOWTITLE eq Nexus Platform*" /F /T >nul 2>&1

:: Arka plan ngrok tuneli ve electron'u kapat
taskkill /IM "ngrok.exe" /F >nul 2>&1
taskkill /IM "electron.exe" /F >nul 2>&1

:: Zombie worker sureclerini temizle
powershell -NoProfile -ExecutionPolicy Bypass -Command "$procs = Get-CimInstance Win32_Process -Filter \"Name='node.exe'\"; foreach ($p in $procs) { if ($p.CommandLine -like '*dashboard\\.next\\dev\\build*' -or $p.CommandLine -like '*next\\dist\\bin\\next* dev*') { try { Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue } catch {} } }"

echo.
echo ================================================================
echo   TUM SERVISLER KAPATILDI VE RAM BOSALTILDI.
echo ================================================================
echo.
pause
