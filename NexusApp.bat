@echo off
title Nexus Platform - Desktop
echo ========================================================
echo   Nexus Platform Masaustu Uygulamasi Baslatiliyor...
echo ========================================================
echo.

cd /d "%~dp0dashboard"
call npx electron electron.cjs

