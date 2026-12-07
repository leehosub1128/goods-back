$ErrorActionPreference = 'Stop'
$env:SPRING_DATASOURCE_USERNAME = 'postgres'
$env:SPRING_DATASOURCE_PASSWORD = [guid]::NewGuid().ToString('N')
$env:JWT_SECRET = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
$env:STOREFLOW_SEED_PASSWORD = 'Qa-' + [guid]::NewGuid().ToString('N')
$env:STOREFLOW_BACKEND_PORT = '18080'
$env:STOREFLOW_FRONTEND_PORT = '18081'
$env:APP_FRONTEND_URL = 'http://localhost:18081'

$listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, 0)
$listener.Start()
$occupiedPort = ([Net.IPEndPoint]$listener.LocalEndpoint).Port
try {
    $env:STOREFLOW_POSTGRES_PORT = "$occupiedPort"
    $env:STOREFLOW_POSTGRES_DATA = Join-Path $env:TEMP 'storeflow-never-used'
    try { & (Join-Path $PSScriptRoot 'Start-Local.ps1') -NoFrontend; throw 'occupied-port scenario unexpectedly passed' }
    catch { if ($_.Exception.Message -notmatch [regex]::Escape("$occupiedPort")) { throw }; Write-Host "occupied-port=PASS port=$occupiedPort" }
} finally { $listener.Stop() }

$appListener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, 0)
$appListener.Start()
$appPort = ([Net.IPEndPoint]$appListener.LocalEndpoint).Port
try {
    . (Join-Path $PSScriptRoot 'Common.ps1')
    try { Test-OwnedPort $appPort $null 'Backend'; throw 'occupied-app-port scenario unexpectedly passed' }
    catch { if ($_.Exception.Message -notmatch [regex]::Escape("$appPort")) { throw }; Write-Host "occupied-app-port=PASS port=$appPort" }
} finally { $appListener.Stop() }

$env:STOREFLOW_POSTGRES_PORT = '65431'
$env:STOREFLOW_POSTGRES_DATA = Join-Path $env:TEMP ('storeflow-missing-' + [guid]::NewGuid().ToString('N'))
try { & (Join-Path $PSScriptRoot 'Start-Local.ps1') -NoFrontend; throw 'unstartable-service scenario unexpectedly passed' }
catch { if ($_.Exception.Message -notmatch 'pg_ctl') { throw }; Write-Host 'stopped-or-unstartable-service=PASS' }
exit 0
