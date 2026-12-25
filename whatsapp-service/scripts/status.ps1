[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Write-Host "========================================================" -ForegroundColor DarkGray
Write-Host "      STATUS TANABREW WHATSAPP AUTOMATION SERVICE       " -ForegroundColor Yellow
Write-Host "========================================================" -ForegroundColor DarkGray
Write-Host ""

# Baca WHATSAPP_SERVICE_API_KEY dari whatsapp-service/.env bila tersedia
$waHeaders = @{}
$envFile = Join-Path (Split-Path $PSScriptRoot -Parent) ".env"
if (Test-Path $envFile) {
    $keyLine = Get-Content $envFile | Where-Object { $_ -match '^\s*WHATSAPP_SERVICE_API_KEY\s*=' } | Select-Object -First 1
    if ($keyLine) {
        $waKey = ($keyLine -replace '^\s*WHATSAPP_SERVICE_API_KEY\s*=\s*', '').Trim()
        if ($waKey) { $waHeaders["Authorization"] = "Bearer $waKey" }
    }
}

# 1. Local Node.js Service Status
try {
    $res = Invoke-RestMethod -Uri "http://localhost:3001/status" -Headers $waHeaders -TimeoutSec 4
    Write-Host "Server Port 3001 : ONLINE [OK]" -ForegroundColor Green
    if ($res.connected) {
        Write-Host "Status WhatsApp  : TERHUBUNG [READY]" -ForegroundColor Green
        Write-Host "Akun WhatsApp    : $($res.user.name) (+$($res.user.id))" -ForegroundColor White
    } else {
        if ($res.lastError) {
            Write-Host "Status WhatsApp  : KENDALA KONEKSI [ERROR]" -ForegroundColor Red
            Write-Host "Penyebab Error   : $($res.lastError)" -ForegroundColor Yellow
            Write-Host "Saran Solusi     : Jalankan shortcut 'Matikan WhatsApp' lalu 'Nyalakan WhatsApp'." -ForegroundColor DarkYellow
        } else {
            Write-Host "Status WhatsApp  : MENUNGGU PENAUTAN (Belum Login)" -ForegroundColor Yellow
        }
    }
} catch {
    Write-Host "Server Port 3001 : OFFLINE (Layanan Belum Dinyalakan)" -ForegroundColor Red
}

Write-Host ""

# 2. Cloudflare Tunnel & Cloud Sync Status
$cfProc = Get-Process cloudflared -ErrorAction SilentlyContinue
if ($cfProc) {
    Write-Host "Cloudflare Tunnel: AKTIF [OK]" -ForegroundColor Green
    try {
        $metrics = Invoke-RestMethod -Uri "http://127.0.0.1:20241/metrics" -TimeoutSec 2
        $regex = 'userHostname="(?<url>[^"]+)"'
        if ($metrics -match $regex) {
            $tunnelUrl = $matches['url'].Trim().TrimEnd('/')
            Write-Host "URL Publik Aktif : $tunnelUrl" -ForegroundColor Cyan

            # Verifikasi apakah URL publik benar-benar bisa diakses dari internet
            try {
                $null = Invoke-RestMethod -Uri "$tunnelUrl/health" -TimeoutSec 5
                Write-Host "Akses Publik     : TERJANGKAU [OK]" -ForegroundColor Green
            } catch {
                Write-Host "Akses Publik     : BELUM SIAP (DNS trycloudflare.com masih propagasi / gagal resolve)" -ForegroundColor Red
                Write-Host "                   Tunggu 1-3 menit lalu jalankan Cek Status lagi, atau restart shortcut." -ForegroundColor DarkYellow
            }

            if ($res -and $res.tunnel) {
                if ($res.tunnel.cloudSynced) {
                    Write-Host "Sinkron Cloud    : TERSINKRON KE VERCEL [OK]" -ForegroundColor Green
                } elseif ($res.tunnel.lastSyncError) {
                    Write-Host "Sinkron Cloud    : GAGAL ($($res.tunnel.lastSyncError))" -ForegroundColor Red
                } else {
                    Write-Host "Sinkron Cloud    : MENUNGGU SINKRONISASI..." -ForegroundColor Yellow
                }
            }
        }
    } catch {
        Write-Host "URL Publik       : (Sedang proses inisialisasi...)" -ForegroundColor Yellow
    }
} else {
    Write-Host "Cloudflare Tunnel: TIDAK AKTIF (Jalankan shortcut Nyalakan)" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "========================================================" -ForegroundColor DarkGray

try {
    if ([Environment]::UserInteractive -and -not [Console]::IsInputRedirected) {
        Write-Host "Tekan tombol apa saja untuk menutup jendela ini..." -ForegroundColor Gray
        $null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
    } else {
        Write-Host "Pemeriksaan status selesai." -ForegroundColor Gray
    }
} catch { }
