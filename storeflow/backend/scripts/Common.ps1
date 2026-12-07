Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$script:BackendRoot = Split-Path $PSScriptRoot -Parent
$script:LocalRoot = Join-Path $script:BackendRoot '.storeflow-local'
$script:StatePath = Join-Path $script:LocalRoot 'runtime.json'

function Import-LocalEnvironment {
    $path = Join-Path $script:BackendRoot '.env.local'
    if (-not (Test-Path -LiteralPath $path)) { return }
    foreach ($line in Get-Content -LiteralPath $path) {
        if ($line -match '^\s*(?:#|$)') { continue }
        if ($line -notmatch '^\s*([A-Z][A-Z0-9_]*)\s*=\s*(.*)\s*$') {
            throw "환경 파일 형식이 잘못되었습니다: $line"
        }
        $name, $value = $Matches[1], $Matches[2].Trim().Trim('"').Trim("'")
        if ([string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable($name))) {
            [Environment]::SetEnvironmentVariable($name, $value, 'Process')
        }
    }
}

function Require-Environment([string]$Name) {
    $value = [Environment]::GetEnvironmentVariable($Name)
    if ([string]::IsNullOrWhiteSpace($value) -or $value -like 'replace-with-*') {
        throw "필수 환경 변수 $Name 이(가) 없습니다. backend/.env.example을 backend/.env.local로 복사한 뒤 값을 입력하세요."
    }
    $value
}

function Get-PostgresTools {
    $bin = 'D:\postgresql\bin'
    $tools = @{}
    foreach ($name in 'pg_ctl.exe','pg_isready.exe','psql.exe','createdb.exe') {
        $path = Join-Path $bin $name
        if (-not (Test-Path -LiteralPath $path)) { throw "PostgreSQL 도구가 없습니다: $path" }
        $tools[$name] = $path
    }
    $tools
}

function Test-TcpPort([int]$Port) {
    $client = [Net.Sockets.TcpClient]::new()
    try {
        $task = $client.ConnectAsync('127.0.0.1', $Port)
        return $task.Wait(300) -and $client.Connected
    } catch { return $false } finally { $client.Dispose() }
}

function Test-OwnedPort([int]$Port, [Nullable[int]]$ProcessId, [string]$Label) {
    if (-not (Test-TcpPort $Port)) { return $false }
    if (-not $ProcessId -or -not (Get-Process -Id $ProcessId -ErrorAction SilentlyContinue)) {
        throw "$Label 포트 $Port 가 StoreFlow가 시작하지 않은 프로세스에 사용 중입니다. 해당 프로세스를 중지하거나 포트를 비우세요."
    }
    $true
}

function Wait-Http([string]$Uri, [int]$Seconds = 90) {
    $deadline = [DateTime]::UtcNow.AddSeconds($Seconds)
    do {
        try {
            $response = Invoke-WebRequest -UseBasicParsing -Uri $Uri -TimeoutSec 3
            if ($response.StatusCode -ge 200 -and $response.StatusCode -lt 500) { return $response }
        } catch { Start-Sleep -Milliseconds 500 }
    } while ([DateTime]::UtcNow -lt $deadline)
    throw "제한 시간 ${Seconds}초 안에 응답하지 않았습니다: $Uri"
}

function Stop-OwnedProcess([Nullable[int]]$ProcessId) {
    if (-not $ProcessId) { return }
    $process = Get-Process -Id $ProcessId -ErrorAction SilentlyContinue
    if ($process) { & taskkill.exe /PID $ProcessId /T /F 2>$null | Out-Null }
}

function Write-RuntimeState([hashtable]$State) {
    New-Item -ItemType Directory -Force -Path $script:LocalRoot | Out-Null
    $State | ConvertTo-Json | Set-Content -Encoding UTF8 -LiteralPath $script:StatePath
}

function Read-RuntimeState {
    if (Test-Path -LiteralPath $script:StatePath) {
        return Get-Content -Raw -LiteralPath $script:StatePath | ConvertFrom-Json
    }
    $null
}
