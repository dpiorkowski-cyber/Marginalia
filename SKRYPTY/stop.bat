@echo off
rem Stops Marginalia.
rem   stop.bat          - stops the dev server listening on port 7227 (with its child processes)
rem   stop.bat docker [--no-backup]
rem                     - database backup into the volume, then docker compose down (same env file as
rem                       start.bat docker; volumes stay). A failed backup does not keep the app
rem                       running, but the exit code is 1 (ADR-031)
setlocal
chcp 65001 >nul
cd /d "%~dp0.."

if /i "%~1"=="docker" goto docker
if not "%~1"=="" (
	echo Nieznany tryb: %~1. Uzycie: stop.bat [docker]
	exit /b 1
)

set "PORT=7227"
powershell -NoProfile -Command ^
	"$pids = Get-NetTCPConnection -State Listen -LocalPort %PORT% -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique;" ^
	"if (-not $pids) { Write-Host 'Marginalia nie dziala (port %PORT% wolny).'; exit 0 }" ^
	"foreach ($p in $pids) { Write-Host ('Zatrzymuje proces ' + $p); taskkill /PID $p /T /F | Out-Null }" ^
	"Start-Sleep -Seconds 1;" ^
	"if (Get-NetTCPConnection -State Listen -LocalPort %PORT% -ErrorAction SilentlyContinue) { Write-Host 'Port %PORT% nadal zajety.'; exit 1 }" ^
	"Write-Host 'Marginalia zatrzymana.'"
exit /b %errorlevel%

:docker
set "ENVF=.env.container"
if exist ".env" (
	findstr /b /c:"COMPOSE_FILE=" ".env" >nul 2>&1 && set "ENVF=.env"
)
if not exist "%ENVF%" (
	echo Brak %ENVF% - kontenery nie byly uruchamiane przez start.bat docker.
	exit /b 0
)
set "BACKUP=1"
if /i "%~2"=="--no-backup" (
	set "BACKUP=0"
) else if not "%~2"=="" (
	echo Nieznany parametr: %~2. Uzycie: stop.bat docker [--no-backup]
	exit /b 1
)
set "APPID="
for /f "delims=" %%i in ('docker compose --env-file "%ENVF%" ps -q app') do set "APPID=%%i"
set "FAILED=0"
if "%BACKUP%"=="0" goto down
if not defined APPID (
	echo Aplikacja nie dziala - bez kopii bazy.
	goto down
)
echo Kopia bazy przed zatrzymaniem...
docker compose --env-file "%ENVF%" exec -T app node scripts/backup.ts || set "FAILED=1"
:down
echo Zatrzymuje kontenery Marginalii (docker compose down, plik %ENVF%, dane zostaja)...
docker compose --env-file "%ENVF%" down || exit /b 1
if "%FAILED%"=="1" (
	echo Marginalia zatrzymana, ale kopia bazy sie nie udala - szczegoly wyzej.
	exit /b 1
)
echo Marginalia zatrzymana.
exit /b 0
