param(
    [switch]$NoFrontend,
    [switch]$CheckOnly
)
. (Join-Path $PSScriptRoot 'Common.ps1')

Import-LocalEnvironment
$dbUser = if ($env:SPRING_DATASOURCE_USERNAME) { $env:SPRING_DATASOURCE_USERNAME } else { 'postgres' }
$dbPassword = Require-Environment 'SPRING_DATASOURCE_PASSWORD'
$jwtSecret = Require-Environment 'JWT_SECRET'
$seedPassword = Require-Environment 'STOREFLOW_SEED_PASSWORD'
if ($jwtSecret.Length -lt 32) { throw 'JWT_SECRET은 최소 32자여야 합니다.' }
if ($seedPassword.Length -lt 8) { throw 'STOREFLOW_SEED_PASSWORD는 최소 8자여야 합니다.' }
$tools = Get-PostgresTools
$postgresPort = if ($env:STOREFLOW_POSTGRES_PORT) { [int]$env:STOREFLOW_POSTGRES_PORT } else { 5432 }
$postgresData = if ($env:STOREFLOW_POSTGRES_DATA) { $env:STOREFLOW_POSTGRES_DATA } else { 'D:\postgresql\data' }
$backendPort = if ($env:STOREFLOW_BACKEND_PORT) { [int]$env:STOREFLOW_BACKEND_PORT } else { 8080 }
$frontendPort = if ($env:STOREFLOW_FRONTEND_PORT) { [int]$env:STOREFLOW_FRONTEND_PORT } else { 8081 }
if ($CheckOnly) { Write-Host '필수 환경 변수와 PostgreSQL 도구를 확인했습니다.'; exit 0 }

New-Item -ItemType Directory -Force -Path $script:LocalRoot | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $script:LocalRoot 'uploads') | Out-Null
$state = @{ postgresMode = 'preexisting'; postgresData = $postgresData; backendPid = $null; frontendPid = $null }
$oldState = Read-RuntimeState
if ($oldState) {
    $state.postgresMode = $oldState.postgresMode
    $state.backendPid = $oldState.backendPid
    $state.frontendPid = $oldState.frontendPid
}

$env:PGPASSWORD = $dbPassword
try {
    function Start-PostgresProcess {
        $out = Join-Path $script:LocalRoot 'postgres-start.out.log'
        $err = Join-Path $script:LocalRoot 'postgres-start.err.log'
        $arguments = @('start', '-D', "`"$postgresData`"", '-w', '-o', "`"-p $postgresPort`"")
        $process = Start-Process -FilePath $tools['pg_ctl.exe'] -ArgumentList $arguments -RedirectStandardOutput $out -RedirectStandardError $err -PassThru
        $process.WaitForExit()
        $process.ExitCode
    }

    & $tools['pg_isready.exe'] -h 127.0.0.1 -p $postgresPort -U $dbUser -q
    if ($LASTEXITCODE -ne 0) {
        if (Test-TcpPort $postgresPort) { throw "포트 $postgresPort 가 PostgreSQL이 아닌 프로세스에 사용 중입니다." }
        $service = if ($postgresPort -eq 5432 -and $postgresData -eq 'D:\postgresql\data') { Get-Service -Name 'postgresql-x64-17' -ErrorAction SilentlyContinue } else { $null }
        if ($service) {
            try {
                Start-Service -Name $service.Name
                $service.WaitForStatus('Running', [TimeSpan]::FromSeconds(20))
                $state.postgresMode = 'service'
            } catch {
                if ((Start-PostgresProcess) -ne 0) { throw "PostgreSQL 서비스와 pg_ctl 시작이 모두 실패했습니다. 관리자 권한과 $postgresData 로그를 확인하세요." }
                $state.postgresMode = 'pg_ctl'
            }
        } else {
            if ((Start-PostgresProcess) -ne 0) { throw "D:\postgresql\bin\pg_ctl.exe로 $postgresData 클러스터를 시작하지 못했습니다." }
            $state.postgresMode = 'pg_ctl'
        }
        Write-RuntimeState $state
    }

    foreach ($database in 'storeflow','storeflow_test') {
        $queryResult = & $tools['psql.exe'] -w -h 127.0.0.1 -p $postgresPort -U $dbUser -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='$database'"
        $exists = if ($null -eq $queryResult) { '' } else { $queryResult.ToString().Trim() }
        if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL 인증에 실패했습니다. SPRING_DATASOURCE_USERNAME/PASSWORD를 확인하세요.' }
        if ($exists -ne '1') {
            & $tools['createdb.exe'] -w -h 127.0.0.1 -p $postgresPort -U $dbUser $database
            if ($LASTEXITCODE -ne 0) { throw "$database 데이터베이스를 만들지 못했습니다. CREATEDB 권한을 확인하세요." }
        }
    }

    Push-Location $script:BackendRoot
    try { & .\gradlew.bat bootJar --quiet } finally { Pop-Location }
    if ($LASTEXITCODE -ne 0) { throw 'Gradle bootJar 빌드가 실패했습니다.' }
    $jar = Get-ChildItem (Join-Path $script:BackendRoot 'build\libs\*.jar') | Where-Object Name -NotLike '*-plain.jar' | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if (-not $jar) { throw '실행할 backend JAR를 찾지 못했습니다.' }

    function Start-Backend([string]$Database, [int]$Port, [string]$Name) {
        $saved = @{
            SPRING_DATASOURCE_URL=$env:SPRING_DATASOURCE_URL; SPRING_DATASOURCE_USERNAME=$env:SPRING_DATASOURCE_USERNAME
            SPRING_DATASOURCE_PASSWORD=$env:SPRING_DATASOURCE_PASSWORD; JWT_SECRET=$env:JWT_SECRET
            STORE_FILE_ROOT=$env:STORE_FILE_ROOT; SERVER_PORT=$env:SERVER_PORT; APP_FRONTEND_URL=$env:APP_FRONTEND_URL
        }
        try {
            $env:SPRING_DATASOURCE_URL = "jdbc:postgresql://127.0.0.1:$postgresPort/$Database"
            $env:SPRING_DATASOURCE_USERNAME = $dbUser
            $env:SPRING_DATASOURCE_PASSWORD = $dbPassword
            $env:JWT_SECRET = $jwtSecret
            $env:STORE_FILE_ROOT = Join-Path $script:LocalRoot 'uploads'
            $env:SERVER_PORT = "$Port"
            $env:APP_FRONTEND_URL = if ($env:APP_FRONTEND_URL) { $env:APP_FRONTEND_URL } else { "http://localhost:$frontendPort" }
            $out = Join-Path $script:LocalRoot "$Name.out.log"
            $err = Join-Path $script:LocalRoot "$Name.err.log"
            Start-Process -FilePath 'java.exe' -ArgumentList '-jar', $jar.FullName -WorkingDirectory $script:BackendRoot -RedirectStandardOutput $out -RedirectStandardError $err -PassThru
        } finally {
            foreach ($key in $saved.Keys) { [Environment]::SetEnvironmentVariable($key, $saved[$key], 'Process') }
        }
    }

    $listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, 0)
    $listener.Start(); $migrationPort = ([Net.IPEndPoint]$listener.LocalEndpoint).Port; $listener.Stop()
    $migration = Start-Backend 'storeflow_test' $migrationPort 'migration-test'
    try { Wait-Http "http://127.0.0.1:$migrationPort/v3/api-docs" 120 | Out-Null } finally { Stop-OwnedProcess $migration.Id }

    if (Test-OwnedPort $backendPort $state.backendPid 'Backend') {
        $apiResponse = Wait-Http "http://127.0.0.1:$backendPort/v3/api-docs" 5
    } else {
        $backend = Start-Backend 'storeflow' $backendPort 'backend'
        $state.backendPid = $backend.Id
        Write-RuntimeState $state
        $apiResponse = Wait-Http "http://127.0.0.1:$backendPort/v3/api-docs" 120
    }
    Write-Host "openapi-probe=PASS status=$($apiResponse.StatusCode) port=$backendPort"

    $savedErrorPreference = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    & $tools['psql.exe'] -w -h 127.0.0.1 -p $postgresPort -U $dbUser -d storeflow -f (Join-Path $PSScriptRoot 'seed.sql')
    $seedExitCode = $LASTEXITCODE
    $ErrorActionPreference = $savedErrorPreference
    if ($seedExitCode -ne 0) { throw '결정적 데모 데이터 시드가 실패했습니다.' }

    $origin = if ($env:APP_FRONTEND_URL) { $env:APP_FRONTEND_URL } else { "http://localhost:$frontendPort" }
    $cors = Invoke-WebRequest -UseBasicParsing -Method Options -Uri "http://127.0.0.1:$backendPort/v3/api-docs" -Headers @{ Origin=$origin; 'Access-Control-Request-Method'='GET' }
    if ($cors.Headers['Access-Control-Allow-Origin'] -ne $origin) { throw "$origin CORS 응답이 올바르지 않습니다." }
    Write-Host "cors-probe=PASS origin=$origin"

    if (-not $NoFrontend) {
        if (Test-OwnedPort $frontendPort $state.frontendPid 'Frontend') {
            $webResponse = Wait-Http "http://127.0.0.1:$frontendPort" 5
        } else {
            $frontRoot = Resolve-Path (Join-Path $script:BackendRoot '..\front')
            $frontOut = Join-Path $script:LocalRoot 'frontend.out.log'; $frontErr = Join-Path $script:LocalRoot 'frontend.err.log'
            $frontend = Start-Process -FilePath 'npm.cmd' -ArgumentList 'run','web','--','--port',"$frontendPort" -WorkingDirectory $frontRoot -RedirectStandardOutput $frontOut -RedirectStandardError $frontErr -PassThru
            $state.frontendPid = $frontend.Id
            Write-RuntimeState $state
            $webResponse = Wait-Http "http://127.0.0.1:$frontendPort" 120
        }
        Write-Host "web-probe=PASS status=$($webResponse.StatusCode) port=$frontendPort"
    }

    Write-RuntimeState $state
    Write-Host "StoreFlow 준비 완료: PostgreSQL $postgresPort, API $backendPort, Web $frontendPort"
    Write-Host '데모 계정: storeflow_owner / storeflow_staff (비밀번호는 STOREFLOW_SEED_PASSWORD 값)'
} catch {
    throw
} finally {
    Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
}
