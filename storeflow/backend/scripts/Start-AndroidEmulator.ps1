param([int]$BootTimeoutSeconds = 180)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'AndroidProcess.ps1')
$gate = & (Join-Path $PSScriptRoot 'Test-AndroidPrerequisites.ps1') -PassThru
if ($LASTEXITCODE -ne 0 -or -not $gate) { exit 2 }

$alreadyRunning = $false
foreach ($line in (& $gate.Adb devices)) {
    if ($line -match '^(emulator-\d+)\s+device$') {
        $name = (& $gate.Adb -s $Matches[1] emu avd name 2>$null | Select-Object -First 1)
        if ($name -eq 'storeflow_api35') { $alreadyRunning = $true; break }
    }
}

$statePath = Join-Path (Split-Path $PSScriptRoot -Parent) '.storeflow-local\android-runtime.json'
try {
    if (-not $alreadyRunning) {
        $process = Start-Process -FilePath $gate.Emulator -ArgumentList '-avd','storeflow_api35','-no-snapshot','-no-boot-anim' -PassThru
        Write-AndroidRuntimeState -Process $process -EmulatorPath $gate.Emulator -StatePath $statePath
    }

    $waitForDevice = Start-Process -FilePath $gate.Adb -ArgumentList 'wait-for-device' -PassThru -NoNewWindow
    $deviceWaitSeconds = [Math]::Min(60, $BootTimeoutSeconds)
    if (-not $waitForDevice.WaitForExit($deviceWaitSeconds * 1000)) {
        Stop-Process -Id $waitForDevice.Id -Force -ErrorAction SilentlyContinue
        throw "adb.exe wait-for-device가 ${deviceWaitSeconds}초 안에 완료되지 않았습니다."
    }
    if ($waitForDevice.ExitCode -ne 0) { throw 'adb.exe wait-for-device가 실패했습니다.' }
    $deadline = [DateTime]::UtcNow.AddSeconds($BootTimeoutSeconds)
    do {
        $booted = [string](& $gate.Adb shell getprop sys.boot_completed 2>$null)
        if ($booted.Trim() -eq '1') { Write-Host 'adb shell getprop sys.boot_completed=1'; exit 0 }
        Start-Sleep -Seconds 2
    } while ([DateTime]::UtcNow -lt $deadline)
    throw "storeflow_api35가 ${BootTimeoutSeconds}초 안에 부팅되지 않았습니다."
} catch {
    if (-not $alreadyRunning) {
        Stop-AndroidOwnedProcess -StatePath $statePath -ExpectedExecutablePath $gate.Emulator | Out-Null
    }
    throw
}
