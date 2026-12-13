$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
Set-Location -LiteralPath $root
function Invoke-WorldStep {
    param([string]$Program, [string[]]$Arguments)
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Program failed with exit code $LASTEXITCODE" }
}
$python = Join-Path $root 'backend/.venv/Scripts/python.exe'
if (-not (Test-Path -LiteralPath $python)) {
    Invoke-WorldStep 'uv' @('venv','--python','3.13','backend/.venv')
    Invoke-WorldStep 'uv' @('pip','install','--python',$python,'-r','backend/requirements.txt')
}
# An older copy may still be running. Reopen it only if it works and the code has not changed since.
$listener = Get-NetTCPConnection -State Listen -LocalPort 8002 -ErrorAction SilentlyContinue | Select-Object -First 1
if ($listener) {
    $running = Get-CimInstance Win32_Process -Filter "ProcessId=$($listener.OwningProcess)"
    if (-not $running.CommandLine -or -not $running.CommandLine.Contains($python.Replace('/','\'))) {
        throw 'Port 8002 is used by another program. Close it and try again.'
    }
    $changed = Get-ChildItem backend -Filter *.py | Sort-Object LastWriteTime | Select-Object -Last 1
    $works = $false
    try { Invoke-RestMethod 'http://127.0.0.1:8002/api/catalog' -TimeoutSec 10 | Out-Null; $works = $true } catch {}
    if ($works -and $running.CreationDate -gt $changed.LastWriteTime) {
        Write-Host 'Favorita World is already running on http://127.0.0.1:8002/'
        Start-Process 'http://127.0.0.1:8002/'
        return
    }
    Write-Host 'Closing the old copy of the app...'
    Stop-Process -Id $listener.OwningProcess -Force
    Start-Sleep -Seconds 2
}
if (-not (Test-Path -LiteralPath 'frontend/dist/index.html')) {
    Push-Location frontend
    try {
        Invoke-WorldStep 'npm.cmd' @('ci')
        Invoke-WorldStep 'npm.cmd' @('run','build')
    } finally { Pop-Location }
}
Set-Location backend
Invoke-WorldStep $python @('manage.py','migrate','--noinput')
Write-Host 'Open http://127.0.0.1:8002 when application startup completes. Press Ctrl+C to stop.'
Invoke-WorldStep $python @('-m','uvicorn','main:app','--host','127.0.0.1','--port','8002')

