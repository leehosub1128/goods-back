$ErrorActionPreference = 'Stop'
$files = 'Common.ps1','AndroidProcess.ps1','Start-Local.ps1','Stop-Local.ps1','Test-AndroidPrerequisites.ps1','Start-AndroidEmulator.ps1','Stop-AndroidEmulator.ps1','Test-IsolatedBootstrap.ps1','Test-FailureMatrix.ps1','Test-AndroidProcessOwnership.ps1'
foreach ($file in $files) {
    $tokens = $null; $errors = $null
    [Management.Automation.Language.Parser]::ParseFile((Join-Path $PSScriptRoot $file), [ref]$tokens, [ref]$errors) | Out-Null
    if ($errors.Count) { throw "$file 구문 오류: $($errors[0].Message)" }
}

. (Join-Path $PSScriptRoot 'Common.ps1')
$listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, 0)
$listener.Start()
$occupied = ([Net.IPEndPoint]$listener.LocalEndpoint).Port
try { if (-not (Test-TcpPort $occupied)) { throw 'occupied port detection failed' } } finally { $listener.Stop() }
if (Test-TcpPort $occupied) { throw 'released port detection failed' }

$seed = Get-Content -Raw (Join-Path $PSScriptRoot 'seed.sql')
foreach ($marker in 'storeflow_owner','storeflow_staff','SF1001','SF1002','ON CONFLICT','inventory_item','workforce_request','improvement_checklist_template') {
    if ($seed -notmatch [regex]::Escape($marker)) { throw "seed marker missing: $marker" }
}
Write-Host 'local-runtime-self-check=PASS'
