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
echo   MEMVERIFIKASI KONEKSI TUNNEL ^& SINKRONISASI CLOUD...
echo ========================================================
powershell -NoProfile -ExecutionPolicy Bypass -Command "$hdr = @{}; if (Test-Path '.env') { $kl = Get-Content '.env' | Where-Object { $_ -match '^\s*WHATSAPP_SERVICE_API_KEY\s*=' } | Select-Object -First 1; if ($kl) { $wk = ($kl -replace '^\s*WHATSAPP_SERVICE_API_KEY\s*=\s*', '').Trim(); if ($wk) { $hdr['Authorization'] = 'Bearer ' + $wk } } }; $ok = $false; for ($i=0; $i -lt 10; $i++) { try { $s = Invoke-RestMethod -Uri 'http://localhost:3001/status' -Headers $hdr -TimeoutSec 2; if ($s.tunnel -and $s.tunnel.cloudSynced -and $s.tunnel.tunnelReachable) { Write-Host '[OK] Server lokal, WhatsApp, Tunnel publik, dan Cloud Sync SEMUA AKTIF!' -ForegroundColor Green; $ok = $true; break } } catch {}; Start-Sleep -Seconds 2 }; if (-not $ok) { Write-Host '[PERINGATAN] Server lokal menyala, namun tunnel publik (trycloudflare.com) masih menunggu propagasi DNS atau belum sinkron.' -ForegroundColor Yellow; Write-Host 'Jalankan shortcut Cek Status WhatsApp dalam 1-2 menit untuk memastikan status Akses Publik = TERJANGKAU [OK].' -ForegroundColor DarkYellow }"
echo.
echo Jendela ini akan otomatis tertutup dalam 5 detik...
timeout /t 5 /nobreak >nul 2>&1 || ping 127.0.0.1 -n 5 >nul
exit
