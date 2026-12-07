param(
    [Parameter(Mandatory)][string]$EvidenceDirectory,
    [switch]$DefaultAppPorts,
    [switch]$BootRun
)
$ErrorActionPreference = 'Stop'
$backend = Split-Path $PSScriptRoot -Parent
$local = Join-Path $backend '.storeflow-local'
New-Item -ItemType Directory -Force $local, $EvidenceDirectory | Out-Null
if ($BootRun -and (Test-Path -LiteralPath (Join-Path $backend '.env.local'))) { throw 'BootRun QA requires no existing backend/.env.local.' }
$createdEnvironmentFile = $false
$qa = Join-Path $local ('qa-pg-' + [guid]::NewGuid().ToString('N'))
if (-not $qa.StartsWith($local, [StringComparison]::OrdinalIgnoreCase)) { throw 'unsafe QA path' }

function Get-FreePort {
    $listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, 0)
    $listener.Start()
    try { ([Net.IPEndPoint]$listener.LocalEndpoint).Port } finally { $listener.Stop() }
}

function Wait-OpenApi([int]$Port, [int]$Seconds = 120, [Diagnostics.Process]$Process) {
    $deadline = [DateTime]::UtcNow.AddSeconds($Seconds)
    do {
        if ($Process) {
            $Process.Refresh()
            if ($Process.HasExited) { throw "bootRun exited before OpenAPI returned 200: $Port (exit=$($Process.ExitCode))" }
        }
        try {
            $response = Invoke-WebRequest -UseBasicParsing -Uri "http://127.0.0.1:$Port/v3/api-docs" -TimeoutSec 3
            if ($response.StatusCode -eq 200) { return $response }
        } catch {}
        Start-Sleep -Milliseconds 500
    } while ([DateTime]::UtcNow -lt $deadline)
    throw "OpenAPI did not return 200: $Port"
}

function Stop-Launcher([Diagnostics.Process]$Process, [string]$EvidencePath) {
    $Process.Refresh()
    if (-not $Process.HasExited) {
        $stopper = Start-Process -FilePath 'taskkill.exe' -ArgumentList '/PID', $Process.Id, '/T', '/F' -RedirectStandardOutput $EvidencePath -RedirectStandardError ($EvidencePath + '.err') -PassThru -WindowStyle Hidden
        if (-not $stopper.WaitForExit(10000)) { $stopper.Kill(); $stopper.WaitForExit() }
    }
    if (-not $Process.WaitForExit(10000)) {
        try { $Process.Kill() } catch {}
        $Process.WaitForExit(5000)
    }
    $Process.HasExited
}

$pgPort = Get-FreePort
$apiPort = if ($DefaultAppPorts) { 8080 } else { Get-FreePort }
$frontPort = if ($DefaultAppPorts) { 8081 } else { Get-FreePort }
& 'D:\postgresql\bin\initdb.exe' -D $qa -U postgres -A trust --no-locale --encoding=UTF8 | Out-Null
if ($LASTEXITCODE) { throw 'isolated initdb failed' }
$pgOut = Join-Path $EvidenceDirectory 'isolated-postgres.out.log'
$pgErr = Join-Path $EvidenceDirectory 'isolated-postgres.err.log'
$pgCtl = Start-Process -FilePath 'D:\postgresql\bin\pg_ctl.exe' -ArgumentList @('start','-D',"`"$qa`"",'-w','-o',"`"-p $pgPort`"") -RedirectStandardOutput $pgOut -RedirectStandardError $pgErr -PassThru
$pgCtl.WaitForExit()
if ($pgCtl.ExitCode) { throw 'isolated PostgreSQL start failed' }

$env:SPRING_DATASOURCE_USERNAME = 'postgres'
$env:SPRING_DATASOURCE_PASSWORD = [guid]::NewGuid().ToString('N')
$env:JWT_SECRET = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
$previousFlywayEnabled = [Environment]::GetEnvironmentVariable('SPRING_FLYWAY_ENABLED', 'Process')
$env:SPRING_FLYWAY_ENABLED = 'true'
$env:STOREFLOW_SEED_PASSWORD = 'Qa-' + [guid]::NewGuid().ToString('N')
$env:STOREFLOW_POSTGRES_PORT = "$pgPort"
$env:STOREFLOW_POSTGRES_DATA = $qa
$env:STOREFLOW_BACKEND_PORT = "$apiPort"
$env:STOREFLOW_FRONTEND_PORT = "$frontPort"
$env:APP_FRONTEND_URL = "http://localhost:$frontPort"

try {
    "qa_cluster=$qa`npg_port=$pgPort`napi_port=$apiPort`nfront_origin=http://localhost:$frontPort" |
        Set-Content -Encoding UTF8 (Join-Path $EvidenceDirectory 'isolated-runtime.txt')
    if ($DefaultAppPorts) {
        & (Join-Path $PSScriptRoot 'Start-Local.ps1') *>&1 | Tee-Object -FilePath (Join-Path $EvidenceDirectory 'bootstrap-fresh.log')
        & (Join-Path $PSScriptRoot 'Start-Local.ps1') *>&1 | Tee-Object -FilePath (Join-Path $EvidenceDirectory 'bootstrap-repeat.log')
    } else {
        & (Join-Path $PSScriptRoot 'Start-Local.ps1') -NoFrontend *>&1 | Tee-Object -FilePath (Join-Path $EvidenceDirectory 'bootstrap-fresh.log')
        & (Join-Path $PSScriptRoot 'Start-Local.ps1') -NoFrontend *>&1 | Tee-Object -FilePath (Join-Path $EvidenceDirectory 'bootstrap-repeat.log')
    }

    if ($BootRun) {
        & (Join-Path $PSScriptRoot 'Stop-Local.ps1') *>&1 | Tee-Object -FilePath (Join-Path $EvidenceDirectory 'bootrun-bootstrap-cleanup.log')
        $environmentText = @"
SPRING_DATASOURCE_URL=jdbc:postgresql://127.0.0.1:$pgPort/storeflow
SPRING_DATASOURCE_USERNAME=postgres
SPRING_DATASOURCE_PASSWORD=$env:SPRING_DATASOURCE_PASSWORD
JWT_SECRET=$env:JWT_SECRET
SERVER_PORT=$apiPort
APP_FRONTEND_URL=http://localhost:$frontPort
"@
        $environmentLines = $environmentText.Trim() -split "`r?`n"
        [IO.File]::WriteAllLines((Join-Path $backend '.env.local'), $environmentLines, [Text.UTF8Encoding]::new($false))
        $createdEnvironmentFile = $true

        for ($run = 1; $run -le 2; $run++) {
            $command = 'set "SPRING_DATASOURCE_URL=" && set "SPRING_DATASOURCE_USERNAME=" && set "SPRING_DATASOURCE_PASSWORD=" && set "JWT_SECRET=" && set "SERVER_PORT=" && set "APP_FRONTEND_URL=" && call gradlew.bat --console=plain bootRun'
            $launcher = Start-Process -FilePath 'cmd.exe' -ArgumentList '/c', $command -WorkingDirectory $backend -RedirectStandardOutput (Join-Path $EvidenceDirectory "bootrun-run$run.out.log") -RedirectStandardError (Join-Path $EvidenceDirectory "bootrun-run$run.err.log") -PassThru
            try {
                $response = Wait-OpenApi $apiPort -Process $launcher
                "run=$run status=$($response.StatusCode) port=$apiPort launcherPid=$($launcher.Id)" | Set-Content -Encoding UTF8 (Join-Path $EvidenceDirectory "bootrun-run$run.openapi.log")
            } finally {
                Stop-Launcher $launcher (Join-Path $EvidenceDirectory "bootrun-run$run.stop.log") | Out-Null
            }
            Start-Sleep -Seconds 2
            if (Get-NetTCPConnection -State Listen -LocalPort $apiPort -ErrorAction SilentlyContinue) { throw "owned bootRun port $apiPort remained occupied after run $run" }
        }
    }

    $env:PGPASSWORD = $env:SPRING_DATASOURCE_PASSWORD
    & 'D:\postgresql\bin\psql.exe' -w -h 127.0.0.1 -p $pgPort -U postgres -d storeflow -tAc @"
SELECT (SELECT count(*) FROM member WHERE login_id IN ('storeflow_owner','storeflow_staff')) AS members,
       (SELECT count(*) FROM store WHERE join_code IN ('SF1001','SF1002')) AS stores,
       (SELECT count(*) FROM issue i JOIN store s ON s.store_id=i.store_id WHERE s.join_code='SF1001' AND i.issue_type='FAILURE') AS issues,
       (SELECT count(*) FROM flyway_schema_history) AS migrations;
"@ | Tee-Object -FilePath (Join-Path $EvidenceDirectory 'repeat-counts.log')
    if ($LASTEXITCODE) { throw 'isolated verification query failed' }
    & (Join-Path $PSScriptRoot 'Stop-Local.ps1') *>&1 |
        Tee-Object -FilePath (Join-Path $EvidenceDirectory 'cleanup.log')
} catch {
    $_ | Out-String | Set-Content -Encoding UTF8 (Join-Path $EvidenceDirectory 'isolated-error.log')
    throw
} finally {
    if ($createdEnvironmentFile) { Remove-Item -LiteralPath (Join-Path $backend '.env.local') -Force -ErrorAction SilentlyContinue }
    Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
    & (Join-Path $PSScriptRoot 'Stop-Local.ps1') -Quiet 2>$null
    & 'D:\postgresql\bin\pg_ctl.exe' status -D $qa 2>$null | Out-Null
    if ($LASTEXITCODE -eq 0) { & 'D:\postgresql\bin\pg_ctl.exe' stop -D $qa -m fast -w | Out-Null }
    if (Test-Path -LiteralPath $qa) {
        $resolved = (Resolve-Path $qa).Path
        if (-not $resolved.StartsWith($local, [StringComparison]::OrdinalIgnoreCase)) { throw 'refusing unsafe cleanup' }
        try { [IO.Directory]::Delete($resolved, $true) } catch { Start-Sleep -Milliseconds 500; [IO.Directory]::Delete($resolved, $true) }
    }
    "qa_cluster_removed=$(-not (Test-Path -LiteralPath $qa))" |
        Add-Content -Encoding UTF8 (Join-Path $EvidenceDirectory 'cleanup.log')
    if ($null -eq $previousFlywayEnabled) { Remove-Item Env:SPRING_FLYWAY_ENABLED -ErrorAction SilentlyContinue }
    else { $env:SPRING_FLYWAY_ENABLED = $previousFlywayEnabled }
}
