param([switch]$Quiet)
. (Join-Path $PSScriptRoot 'Common.ps1')

$state = Read-RuntimeState
if (-not $state) {
    if (-not $Quiet) { Write-Host 'StoreFlow가 시작한 로컬 프로세스가 없습니다.' }
    exit 0
}

Stop-OwnedProcess $state.frontendPid
Stop-OwnedProcess $state.backendPid

if ($state.postgresMode -eq 'service') {
    Stop-Service -Name 'postgresql-x64-17' -ErrorAction Continue
} elseif ($state.postgresMode -eq 'pg_ctl') {
    $tools = Get-PostgresTools
    $data = if ($state.postgresData) { $state.postgresData } else { 'D:\postgresql\data' }
    & $tools['pg_ctl.exe'] stop -D $data -m fast | Out-Null
}

Remove-Item -LiteralPath $script:StatePath -Force -ErrorAction SilentlyContinue
if (-not $Quiet) { Write-Host 'StoreFlow가 시작한 프로세스만 중지했습니다.' }
