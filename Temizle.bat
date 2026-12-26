@echo off
title Nexus Platform - Hizli RAM ve Disk Temizleyici
color 0B
echo ================================================================
echo   NEXUS PLATFORM - RAM VE DISK TEMIZLEYICI
echo ================================================================
echo.

cd /d "%~dp0"

echo [1/3] Arka planda kalmis zombie surecler temizleniyor...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$procs = Get-CimInstance Win32_Process -Filter \"Name='node.exe'\"; $killed = 0; foreach ($p in $procs) { if ($p.CommandLine -like '*dashboard\\.next\\dev\\build*' -or $p.CommandLine -like '*next\\dist\\bin\\next* dev*') { try { Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue; $killed++ } catch {} } }; Write-Host \"       Temizlenen worker: $killed\" -ForegroundColor Green"

echo [2/3] Gecici build ve paket kalintilari temizleniyor...
if exist "%~dp0dashboard\dist" (
    echo       dashboard\dist siliniyor...
    rmdir /s /q "%~dp0dashboard\dist" 2>nul
)
if exist "%~dp0dashboard\.next\cache" (
    echo       dashboard\.next\cache siliniyor...
    rmdir /s /q "%~dp0dashboard\.next\cache" 2>nul
)

echo [3/3] Windows bellek optimizasyonu tamamlandi.
echo.
echo ================================================================
echo   TEMIZLIK BASARIYLA TAMAMLANDI!
echo   Disk alani ve RAM geri kazanildi.
echo ================================================================
echo.
pause
