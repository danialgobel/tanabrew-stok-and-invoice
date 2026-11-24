@echo off
title Tanabrew WhatsApp Service
cd /d "%~dp0\.."

echo ========================================================
echo   TANABREW WHATSAPP AUTOMATION SERVICE (CHROME ENGINE)
echo ========================================================
echo.

:: 1. Self-healing pre-check: Bersihkan Chrome zombie atau file lock lama jika Node belum jalan
netstat -ano | findstr :3001 >nul
if %errorlevel% neq 0 (
    echo [PRE-CHECK] Memastikan sesi Chrome bersih sebelum mulai...
    powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0cleanup-session.ps1"
)

:: 2. Check if Node is already running on port 3001
netstat -ano | findstr :3001 >nul
if %errorlevel% equ 0 (
    echo [INFO] WhatsApp Service sudah aktif di port 3001.
) else (
    echo [INFO] Menyalakan Tanabrew WhatsApp Service...
    if exist "dist\index.js" (
        start /min "Tanabrew WA Service" cmd /c "node dist/index.js"
    ) else (
        start /min "Tanabrew WA Service" cmd /c "npm run build && node dist/index.js"
    )
    timeout /t 3 /nobreak >nul 2>&1 || ping 127.0.0.1 -n 3 >nul
)

:: 3. Check if cloudflared is running
tasklist /fi "imagename eq cloudflared.exe" | findstr /i "cloudflared.exe" >nul
if %errorlevel% equ 0 (
    echo [INFO] Cloudflare Tunnel sudah aktif.
) else (
    echo [INFO] Menyalakan Cloudflare Tunnel...
    if exist "C:\Program Files (x86)\cloudflared\cloudflared.exe" (
        start /min "Tanabrew Tunnel" "C:\Program Files (x86)\cloudflared\cloudflared.exe" tunnel --url http://localhost:3001 --metrics 127.0.0.1:20241
    ) else (
        start /min "Tanabrew Tunnel" cloudflared tunnel --url http://localhost:3001 --metrics 127.0.0.1:20241
    )
)

echo.
echo ========================================================
echo   STATUS: LAYANAN AKTIF DAN SIAP MENGIRIM INVOICE PDF!
echo ========================================================
echo Jendela ini akan otomatis tertutup dalam 4 detik...
timeout /t 4 /nobreak >nul 2>&1 || ping 127.0.0.1 -n 4 >nul
exit
