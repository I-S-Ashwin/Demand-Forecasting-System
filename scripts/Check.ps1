param([string]$AppUrl = 'http://127.0.0.1:8002/')
$ErrorActionPreference = 'Stop'
$oldUrl = $env:APP_URL
$uri = [uri]$AppUrl
if (-not $uri.IsLoopback) {throw 'These browser tests are designed for the local game server.'}
$env:APP_URL = $AppUrl.TrimEnd('/') + '/'
$failed = @()
Push-Location (Split-Path $PSScriptRoot)
try {
    Set-Location backend
    & ./.venv/Scripts/python.exe manage.py check
    if ($LASTEXITCODE) {throw 'Django system check failed'}
    & ./.venv/Scripts/python.exe manage.py migrate --check
    if ($LASTEXITCODE) {throw 'Pending database migrations'}
    foreach ($file in 'check','check_profile','check_intake','check_accuracy','check_regions','check_report') {
        & ./.venv/Scripts/python.exe -X utf8 -m "tests.$file"
        if ($LASTEXITCODE) { $failed += $file }
    }
    Set-Location ../frontend
    npm.cmd run build
    if ($LASTEXITCODE) {throw 'Build failed'}
    Invoke-RestMethod ($env:APP_URL+'api/catalog') | Out-Null
    foreach ($suite in 'layout-check','manager-check','stock-check','import-check','accuracy-check','regions-check','api-check','controls-check','lesson','smoke','film-check','portraits-check') {
        Write-Output "Running $suite"
        node "tests/$suite.mjs"
        if ($LASTEXITCODE) { $failed += $suite }
    }
    if ($failed.Count) {throw ("Failed tests " + ($failed -join ', '))}
    Write-Output 'All checks passed.'
} finally {
    Pop-Location
    $env:APP_URL = $oldUrl
}
