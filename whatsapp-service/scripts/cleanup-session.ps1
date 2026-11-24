[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$waSessionPath = Resolve-Path "$scriptDir\..\wa_session\session" -ErrorAction SilentlyContinue

# 1. Kill any chrome.exe that has wa_session in its CommandLine
try {
    $chromeProcs = Get-CimInstance Win32_Process -Filter "name = 'chrome.exe'" -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -like "*wa_session*" }
    if ($chromeProcs) {
        Write-Host "[CLEANUP] Menemukan $($chromeProcs.Count) proses Chrome Tanabrew yang masih menggantung..." -ForegroundColor Yellow
        foreach ($p in $chromeProcs) {
            try {
                Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue
                Write-Host "[CLEANUP] Menghentikan Chrome PID $($p.ProcessId)" -ForegroundColor DarkGray
            } catch { }
        }
        Start-Sleep -Milliseconds 600
    }
} catch { }

# 2. Remove stale lock files in wa_session/session
if ($waSessionPath -and (Test-Path $waSessionPath)) {
    try {
        $lockFiles = Get-ChildItem -Path $waSessionPath -Filter "Singleton*" -Force -ErrorAction SilentlyContinue
        if ($lockFiles) {
            Write-Host "[CLEANUP] Menghapus $($lockFiles.Count) sisa lock file Chromium..." -ForegroundColor Yellow
            $lockFiles | Remove-Item -Force -ErrorAction SilentlyContinue
        }
    } catch { }
}

Write-Host "[CLEANUP] Sesi WhatsApp dan Chrome bersih." -ForegroundColor Green
