# Publica Fallas FC temporalmente con Cloudflare Quick Tunnels. Ctrl+C lo detiene todo.
# No escribe en tus .env: las direcciones van en variables de entorno de este proceso.
#
#   .\scripts\publish-tunnel.ps1           publica en internet
#   .\scripts\publish-tunnel.ps1 -Local    arranca igual, sin túneles (para probar)
param(
    [switch]$Local,
    [int]$ApiPort = 3000,
    [int]$WebPort = 5173
)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$logs = Join-Path $env:TEMP 'fallas-fc-tunnel'
New-Item -ItemType Directory -Force $logs | Out-Null
$started = @()
$names = 'API_PORT', 'WEB_ORIGINS', 'PUBLIC_API_URL', 'ORIGIN', 'PORT', 'HOST', 'AI_PROVIDER', 'OCR_PYTHON', 'AI_AUTO_CONFIRM'
$previous = @{}
foreach ($name in $names) { $previous[$name] = [Environment]::GetEnvironmentVariable($name) }

function Start-Part([string]$label, [string]$command, [string[]]$arguments, [string]$folder) {
    $process = Start-Process $command -ArgumentList $arguments -WorkingDirectory $folder -NoNewWindow -PassThru `
        -RedirectStandardOutput (Join-Path $logs "$label.out.log") -RedirectStandardError (Join-Path $logs "$label.err.log")
    $script:started += $process
    return $process
}

function Get-TunnelUrl([string]$label, [int]$port) {
    $process = Start-Part $label 'cloudflared' @('tunnel', '--url', "http://localhost:$port") $root
    foreach ($attempt in 1..60) {
        Start-Sleep -Seconds 1
        $found = Select-String -Path (Join-Path $logs "$label.err.log") -Pattern 'https://(?!api\.)[a-z0-9-]+\.trycloudflare\.com' -ErrorAction SilentlyContinue
        if ($found) { return $found[0].Matches[0].Value }
        if ($process.HasExited) { break }
    }
    throw "Cloudflare no dio una dirección. Revisa $logs\$label.err.log"
}

function Wait-Url([string]$label, [string]$url, $process) {
    foreach ($attempt in 1..60) {
        Start-Sleep -Seconds 1
        if ($process.HasExited) { break }
        try { Invoke-WebRequest $url -UseBasicParsing -TimeoutSec 5 | Out-Null; return } catch { }
    }
    throw "$label no arrancó. Revisa $logs\$label.err.log"
}

# Cloudflare can take many minutes to publish a new address. Ask a public resolver over HTTPS:
# looking it up with this PC's DNS would cache the "does not exist" answer.
function Test-PublicDns([string]$url) {
    $name = ([Uri]$url).Host
    try { return (Invoke-RestMethod "https://dns.google/resolve?name=$name&type=A" -TimeoutSec 10).Status -eq 0 } catch { return $false }
}

function Wait-PublicDns([string[]]$urls) {
    Write-Host 'Esperando a que Cloudflare publique las direcciones (puede tardar 15 minutos; no reinicies)...'
    $clock = [Diagnostics.Stopwatch]::StartNew()
    while ($clock.Elapsed.TotalMinutes -lt 20) {
        if ($script:started | Where-Object { $_.HasExited }) { throw "Un proceso se detuvo. Revisa los registros en $logs." }
        if (-not ($urls | Where-Object { -not (Test-PublicDns $_) })) { return }
        Start-Sleep -Seconds 20
        Write-Host ("  sigue sin publicarse ({0:mm\:ss})" -f $clock.Elapsed)
    }
    throw 'Cloudflare no publicó las direcciones en 20 minutos. Inténtalo más tarde.'
}

try {
    Set-Location $root
    foreach ($port in $ApiPort, $WebPort) {
        if (Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue) {
            throw "El puerto $port está ocupado. Detén 'bun dev' (o lo que lo use) y vuelve a intentarlo."
        }
    }

    if ($Local) {
        $apiUrl = "http://localhost:$ApiPort"
        $webUrl = "http://localhost:$WebPort"
    } else {
        if (-not (Get-Command cloudflared -ErrorAction SilentlyContinue)) { throw 'Instala cloudflared primero.' }
        Write-Host 'Abriendo los túneles...'
        $webUrl = Get-TunnelUrl 'tunnel-web' $WebPort
        $apiUrl = Get-TunnelUrl 'tunnel-api' $ApiPort
    }

    $env:API_PORT = "$ApiPort"
    $env:WEB_ORIGINS = $webUrl
    $env:PUBLIC_API_URL = $apiUrl
    $env:ORIGIN = $webUrl
    $env:PORT = "$WebPort"
    $env:HOST = '127.0.0.1'
    # Never send friends' receipts to a free cloud model: read them on this PC or not at all.
    $python = Join-Path $root 'experiments\receipt-ocr\.venv\Scripts\python.exe'
    $env:AI_AUTO_CONFIRM = 'false'
    if (Test-Path $python) {
        $env:AI_PROVIDER = 'local'
        $env:OCR_PYTHON = $python
    } else {
        $env:AI_PROVIDER = 'none'
    }

    Write-Host 'Aplicando migraciones...'
    bun run db:migrate
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo migrar. ¿Está levantada la base de datos?' }
    Write-Host 'Compilando la web...'
    bun run --cwd apps/web build
    if ($LASTEXITCODE -ne 0) { throw 'La web no compiló.' }

    $api = Start-Part 'api' 'bun' @('--env-file=apps/api/.env', '--env-file=apps/api/.env.local', 'apps/api/src/server.ts') $root
    Wait-Url 'api' "http://127.0.0.1:$ApiPort/health" $api
    $web = Start-Part 'web' 'bun' @('build/index.js') (Join-Path $root 'apps\web')
    Wait-Url 'web' "http://127.0.0.1:$WebPort/" $web

    if (-not $Local) { Wait-PublicDns $webUrl, $apiUrl }

    Write-Host ''
    Write-Host "Fallas FC:  $webUrl" -ForegroundColor Green
    Write-Host "API:        $apiUrl"
    Write-Host "Comprobantes: AI_PROVIDER=$($env:AI_PROVIDER)"
    if (-not $Local) {
        Write-Host ''
        Write-Host 'En Supabase > Authentication > URL Configuration, pon esta direccion como'
        Write-Host "Site URL y añade $webUrl/** en Redirect URLs."
    }
    Write-Host ''
    Write-Host "Registros en $logs. Ctrl+C para detener."
    while (-not ($started | Where-Object { $_.HasExited })) { Start-Sleep -Seconds 2 }
    throw "Un proceso se detuvo. Revisa los registros en $logs."
} finally {
    foreach ($process in $started) {
        if (-not $process.HasExited) { taskkill /T /F /PID $process.Id | Out-Null }
    }
    foreach ($name in $names) { [Environment]::SetEnvironmentVariable($name, $previous[$name]) }
}
