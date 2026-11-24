@echo off
title Matikan Tanabrew WhatsApp Service
cd /d "%~dp0\.."

echo ========================================================
echo   MEMATIKAN TANABREW WHATSAPP AUTOMATION SERVICE
echo ========================================================
echo.

:: 1. Run PowerShell cleanup for Chrome and Lock files
echo [1/3] Membersihkan proses Chrome WhatsApp dan session lock...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0cleanup-session.ps1"

:: 2. Find and kill Node process on port 3001
echo [2/3] Mematikan Node.js Service (Port 3001)...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :3001') do (
    taskkill /f /t /pid %%a >nul 2>&1
)

:: 3. Kill cloudflared
echo [3/3] Mematikan Cloudflare Tunnel...
taskkill /f /im cloudflared.exe >nul 2>&1

echo.
echo ========================================================
echo [OK] Layanan WhatsApp dan Cloudflare Tunnel telah dimatikan.
echo Memori RAM Anda telah dibebaskan sepenuhnya.
echo ========================================================
echo.
timeout /t 3 /nobreak >nul 2>&1 || ping 127.0.0.1 -n 3 >nul
exit
