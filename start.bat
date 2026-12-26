@echo off
title NexusConner
cd /d "%~dp0"
echo ========================================================
echo   NexusConner Bot Baslatiliyor...
echo ========================================================
echo.

node src/index.js

if %ERRORLEVEL% NEQ 0 (
    echo.
    echo ========================================================
    echo   Bot bir hata nedeniyle kapandi! (Hata Kodu: %ERRORLEVEL%)
    echo   Yukardaki hata mesajlarini kontrol edin.
    echo ========================================================
    pause
)