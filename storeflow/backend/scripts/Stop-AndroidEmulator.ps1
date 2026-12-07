. (Join-Path $PSScriptRoot 'AndroidProcess.ps1')
$statePath = Join-Path (Split-Path $PSScriptRoot -Parent) '.storeflow-local\android-runtime.json'
if (-not (Test-Path $statePath)) { Write-Host 'StoreFlow가 시작한 emulator가 없습니다.'; exit 0 }
if (Stop-AndroidOwnedProcess -StatePath $statePath) {
    Write-Host 'StoreFlow가 시작한 emulator만 중지했습니다.'
} else {
    Write-Host 'Stale or mismatched Android runtime state was removed; no process was stopped.'
}
