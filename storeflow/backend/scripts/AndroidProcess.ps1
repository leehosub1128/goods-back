Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

function Write-AndroidRuntimeState([Diagnostics.Process]$Process, [string]$EmulatorPath, [string]$StatePath) {
    $resolvedEmulator = [IO.Path]::GetFullPath($EmulatorPath)
    $processPath = [IO.Path]::GetFullPath($Process.Path)
    if (-not $processPath.Equals($resolvedEmulator, [StringComparison]::OrdinalIgnoreCase)) {
        throw "Started process executable does not match emulator: $processPath"
    }
    New-Item -ItemType Directory -Force (Split-Path $StatePath -Parent) | Out-Null
    @{
        pid = $Process.Id
        executablePath = $resolvedEmulator
        startTimeUtc = $Process.StartTime.ToUniversalTime().ToString('o')
        avd = 'storeflow_api35'
    } | ConvertTo-Json | Set-Content -Encoding UTF8 -LiteralPath $StatePath
}

function Stop-AndroidOwnedProcess([string]$StatePath, [string]$ExpectedExecutablePath) {
    if (-not (Test-Path -LiteralPath $StatePath)) { return $false }
    try {
        $state = Get-Content -Raw -LiteralPath $StatePath | ConvertFrom-Json
        if (-not $state.pid -or -not $state.executablePath -or -not $state.startTimeUtc -or $state.avd -ne 'storeflow_api35') {
            Write-Warning 'Android runtime state is incomplete; removing it without stopping a process.'
            return $false
        }
        $expected = if ($ExpectedExecutablePath) { $ExpectedExecutablePath } else { [string]$state.executablePath }
        if (-not $ExpectedExecutablePath -and [IO.Path]::GetFileName($expected) -ne 'emulator.exe') {
            Write-Warning 'Android runtime state does not name emulator.exe; removing it without stopping a process.'
            return $false
        }
        $process = Get-Process -Id ([int]$state.pid) -ErrorAction SilentlyContinue
        if (-not $process) { Write-Warning 'Tracked Android process no longer exists; removing stale state.'; return $false }
        $live = Get-CimInstance Win32_Process -Filter "ProcessId = $($process.Id)" -ErrorAction SilentlyContinue
        $samePath = $live -and $live.ExecutablePath -and
            [IO.Path]::GetFullPath($live.ExecutablePath).Equals([IO.Path]::GetFullPath($expected), [StringComparison]::OrdinalIgnoreCase) -and
            [IO.Path]::GetFullPath([string]$state.executablePath).Equals([IO.Path]::GetFullPath($expected), [StringComparison]::OrdinalIgnoreCase)
        $storedStart = [DateTimeOffset]::Parse([string]$state.startTimeUtc).UtcDateTime
        $sameStart = $process.StartTime.ToUniversalTime().Ticks -eq $storedStart.Ticks
        $sameAvd = $live -and $live.CommandLine -match '(?i)(?:^|\s)-avd\s+"?storeflow_api35(?:"|\s|$)'
        if (-not ($samePath -and $sameStart -and $sameAvd)) {
            Write-Warning 'Tracked PID identity does not match the launched StoreFlow emulator; removing stale state without stopping it.'
            return $false
        }
        Stop-Process -Id $process.Id -Force
        $process.WaitForExit(5000) | Out-Null
        $true
    } catch {
        Write-Warning "Android runtime state could not be verified: $($_.Exception.Message)"
        $false
    } finally {
        [IO.File]::Delete($StatePath)
    }
}
