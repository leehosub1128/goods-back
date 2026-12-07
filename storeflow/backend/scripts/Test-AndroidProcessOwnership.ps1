$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'AndroidProcess.ps1')

$tempRoot = Join-Path $env:TEMP ('storeflow-android-ownership-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force $tempRoot | Out-Null
$sleepers = [Collections.Generic.List[int]]::new()

function Start-TestProcess([bool]$WithAvdMarker) {
    $command = if ($WithAvdMarker) {
        "& { Start-Sleep -Seconds 60 } # -avd storeflow_api35"
    } else {
        '& { Start-Sleep -Seconds 60 }'
    }
    $process = Start-Process -FilePath 'powershell.exe' -ArgumentList '-NoProfile','-Command',"`"$command`"" -PassThru
    $sleepers.Add($process.Id)
    Start-Sleep -Milliseconds 250
    $process
}

function Write-TestState($Process, [datetime]$StartTime, [string]$Path) {
    @{
        pid = $Process.Id
        executablePath = $Path
        startTimeUtc = $StartTime.ToUniversalTime().ToString('o')
        avd = 'storeflow_api35'
    } | ConvertTo-Json | Set-Content -Encoding UTF8 $statePath
}

try {
    $statePath = Join-Path $tempRoot 'android-runtime.json'

    $reused = Start-TestProcess $true
    Write-TestState $reused $reused.StartTime.AddSeconds(-10) $reused.Path
    if (Stop-AndroidOwnedProcess -StatePath $statePath -ExpectedExecutablePath $reused.Path) { throw 'PID reuse state was treated as owned' }
    if (-not (Get-Process -Id $reused.Id -ErrorAction SilentlyContinue)) { throw 'PID reuse test killed an unrelated process' }
    if (Test-Path $statePath) { throw 'PID reuse state was not removed' }
    Write-Host 'pid-reuse-safe=PASS'

    $stale = Start-TestProcess $false
    Write-TestState $stale $stale.StartTime $stale.Path
    if (Stop-AndroidOwnedProcess -StatePath $statePath -ExpectedExecutablePath $stale.Path) { throw 'stale command-line state was treated as owned' }
    if (-not (Get-Process -Id $stale.Id -ErrorAction SilentlyContinue)) { throw 'stale state killed an unrelated process' }
    if (Test-Path $statePath) { throw 'stale state was not removed' }
    Write-Host 'stale-state-safe=PASS'

    $owned = Start-TestProcess $true
    Write-AndroidRuntimeState -Process $owned -EmulatorPath $owned.Path -StatePath $statePath
    if (-not (Stop-AndroidOwnedProcess -StatePath $statePath -ExpectedExecutablePath $owned.Path)) { throw 'verified owned process was not stopped' }
    if (Get-Process -Id $owned.Id -ErrorAction SilentlyContinue) { throw 'verified owned process is still running' }
    if (Test-Path $statePath) { throw 'owned process state was not removed' }
    Write-Host 'verified-cleanup=PASS'

    $matrixOut = Join-Path $tempRoot 'matrix.out.log'
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'Test-FailureMatrix.ps1') *> $matrixOut
    $matrixExitCode = $LASTEXITCODE
    if ($matrixExitCode -ne 0) { throw "failure matrix exit code was $matrixExitCode" }
    Write-Host 'failure-matrix-exit=PASS'
} finally {
    foreach ($processId in $sleepers) { Stop-Process -Id $processId -Force -ErrorAction SilentlyContinue }
    if (Test-Path $tempRoot) { [IO.Directory]::Delete($tempRoot, $true) }
}
