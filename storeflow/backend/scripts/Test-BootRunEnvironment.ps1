param([Parameter(Mandatory)][string]$EvidenceDirectory)

$ErrorActionPreference = 'Stop'
$backend = Split-Path $PSScriptRoot -Parent
$environmentFile = Join-Path $backend '.env.local'
if (Test-Path -LiteralPath $environmentFile) { throw 'Test-BootRunEnvironment requires no existing backend/.env.local.' }

New-Item -ItemType Directory -Force -Path $EvidenceDirectory | Out-Null
$listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, 0)
$listener.Start()
$port = ([Net.IPEndPoint]$listener.LocalEndpoint).Port
$listener.Stop()
$jwtSecret = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
$environmentText = @"
SPRING_DATASOURCE_URL=jdbc:h2:mem:bootrun_environment;MODE=PostgreSQL;DB_CLOSE_DELAY=-1
SPRING_DATASOURCE_USERNAME=sa
SPRING_DATASOURCE_PASSWORD=bootrun-environment-test
JWT_SECRET=$jwtSecret
SPRING_FLYWAY_ENABLED=false
SERVER_PORT=$port
APP_FRONTEND_URL=http://localhost:$port
"@
[IO.File]::WriteAllLines($environmentFile, $environmentText.Trim() -split "`r?`n", [Text.UTF8Encoding]::new($false))
$createdEnvironmentFile = $true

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

try {
    $outputPath = Join-Path $EvidenceDirectory 'bootrun-environment-check.log'
    $errorPath = Join-Path $EvidenceDirectory 'bootrun-environment-check.err.log'
    $command = 'set "SPRING_DATASOURCE_URL=" && set "SPRING_DATASOURCE_USERNAME=" && set "SPRING_DATASOURCE_PASSWORD=" && set "JWT_SECRET=" && set "SPRING_FLYWAY_ENABLED=" && set "SERVER_PORT=" && set "APP_FRONTEND_URL=" && call gradlew.bat --console=plain bootRun'
    $launcher = Start-Process -FilePath 'cmd.exe' -ArgumentList '/c', $command -WorkingDirectory $backend -RedirectStandardOutput $outputPath -RedirectStandardError $errorPath -PassThru
    $started = [Diagnostics.Stopwatch]::StartNew()
    try {
        $deadline = [DateTime]::UtcNow.AddSeconds(60)
        do {
            $launcher.Refresh()
            if ($launcher.HasExited) {
                throw "bootRun exited before OpenAPI returned 200 (exit=$($launcher.ExitCode), port=$port)."
            }
            try {
                $response = Invoke-WebRequest -UseBasicParsing -Uri "http://127.0.0.1:$port/v3/api-docs" -TimeoutSec 3
                if ($response.StatusCode -eq 200) { break }
            } catch {}
            Start-Sleep -Milliseconds 500
        } while ([DateTime]::UtcNow -lt $deadline)
        if (-not $response -or $response.StatusCode -ne 200) { throw "OpenAPI did not return 200 within 60 seconds (port=$port)." }
    } finally {
        $started.Stop()
        $terminated = Stop-Launcher $launcher (Join-Path $EvidenceDirectory 'bootrun-environment-check.stop.log')
    }
    $log = @((Get-Content -Raw $outputPath), (Get-Content -Raw $errorPath)) -join "`n"
    $log | Set-Content -Encoding UTF8 (Join-Path $EvidenceDirectory 'bootrun-environment-check.combined.log')
    if ($log -match "Could not resolve placeholder 'JWT_SECRET'" -or $log -match 'localhost:5432') {
        throw 'bootRun did not use the isolated environment configuration.'
    }
    $envFirstBytes = [BitConverter]::ToString([IO.File]::ReadAllBytes($environmentFile)[0..2])
    "status=$($response.StatusCode) port=$port startup_ms=$([int]$started.ElapsedMilliseconds) terminated=$terminated env_first_bytes=$envFirstBytes" |
        Set-Content -Encoding UTF8 (Join-Path $EvidenceDirectory 'bootrun-environment-check.meta')
    Write-Host "bootrun-env-load=PASS status=$($response.StatusCode) port=$port"
} finally {
    if ($createdEnvironmentFile -and (Test-Path -LiteralPath $environmentFile)) { [IO.File]::Delete($environmentFile) }
}
