param([switch]$PassThru)
$ErrorActionPreference = 'Stop'

$roots = @($env:ANDROID_HOME, $env:ANDROID_SDK_ROOT, (Join-Path $env:LOCALAPPDATA 'Android\Sdk')) |
    Where-Object { -not [string]::IsNullOrWhiteSpace($_) } | Select-Object -Unique
$sdk = $roots | Where-Object { Test-Path (Join-Path $_ 'platform-tools\adb.exe') } | Select-Object -First 1
$suggestedSdk = if ($sdk) { $sdk } else { Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
$sdkManager = Join-Path $suggestedSdk 'cmdline-tools\latest\bin\sdkmanager.bat'
$avdManager = Join-Path $suggestedSdk 'cmdline-tools\latest\bin\avdmanager.bat'

function Show-SetupCommands {
    Write-Host 'Android 필수 구성요소가 없습니다. 다음 명령을 사용자가 직접 검토해 실행하세요:'
    Write-Host "& `"$sdkManager`" `"platform-tools`" `"emulator`" `"platforms;android-35`" `"system-images;android-35;google_apis;x86_64`""
    Write-Host "& `"$avdManager`" create avd --name storeflow_api35 --package `"system-images;android-35;google_apis;x86_64`" --device pixel_5"
    Write-Host "라이선스는 자동 수락하지 않습니다. 내용을 확인한 뒤 필요할 때 직접 실행하세요: & `"$sdkManager`" --licenses"
}

if (-not $sdk) { Show-SetupCommands; exit 2 }
$adb = Join-Path $sdk 'platform-tools\adb.exe'
$emulator = Join-Path $sdk 'emulator\emulator.exe'
if (-not (Test-Path $emulator)) { Show-SetupCommands; exit 2 }
$avds = & $emulator -list-avds
if ($avds -notcontains 'storeflow_api35') { Show-SetupCommands; exit 2 }
$config = Join-Path $env:USERPROFILE '.android\avd\storeflow_api35.avd\config.ini'
if (-not (Test-Path $config) -or (Get-Content -Raw $config) -notmatch '(?i)image\.sysdir\.1=.*android-35[\\/]+google_apis[\\/]+x86_64') {
    Write-Host 'storeflow_api35는 API 35 Google APIs x86_64 이미지가 아닙니다.'
    Show-SetupCommands
    exit 2
}

$result = [pscustomobject]@{ Sdk=$sdk; Adb=$adb; Emulator=$emulator; Avd='storeflow_api35'; Config=$config }
Write-Host "SDK: $sdk"
Write-Host "ADB: $adb"
Write-Host "Emulator: $emulator"
Write-Host 'AVD: storeflow_api35 (API 35 Google APIs x86_64)'
if ($PassThru) { $result }
