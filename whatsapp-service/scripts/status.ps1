[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Write-Host "========================================================" -ForegroundColor DarkGray
Write-Host "      STATUS TANABREW WHATSAPP AUTOMATION SERVICE       " -ForegroundColor Yellow
Write-Host "========================================================" -ForegroundColor DarkGray
Write-Host ""

# 1. Local Node.js Service Status
try {
    $res = Invoke-RestMethod -Uri "http://localhost:3001/status" -TimeoutSec 4
    Write-Host "Server Port 3001 : ONLINE [OK]" -ForegroundColor Green
    if ($res.connected) {
        Write-Host "Status WhatsApp  : TERHUBUNG (Ready) 🟢" -ForegroundColor Green
        Write-Host "Akun WhatsApp    : $($res.user.name) (+$($res.user.id))" -ForegroundColor White
    } else {
        if ($res.lastError) {
            Write-Host "Status WhatsApp  : KENDALA KONEKSI 🔴" -ForegroundColor Red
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

# 2. Cloudflare Tunnel Status
$cfProc = Get-Process cloudflared -ErrorAction SilentlyContinue
if ($cfProc) {
    Write-Host "Cloudflare Tunnel: AKTIF [OK]" -ForegroundColor Green
    try {
        $metrics = Invoke-RestMethod -Uri "http://127.0.0.1:20241/metrics" -TimeoutSec 2
        $regex = 'userHostname="(?<url>[^"]+)"'
        if ($metrics -match $regex) {
            $tunnelUrl = $matches['url']
            Write-Host "URL Publik Aktif : $tunnelUrl" -ForegroundColor Cyan
            Write-Host ""
            Write-Host "💡 URL ini disinkronkan otomatis ke Tanabrew Cloud." -ForegroundColor DarkCyan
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
