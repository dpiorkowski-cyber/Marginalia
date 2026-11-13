@echo off
rem Stops Marginalia.
rem   stop.bat          - stops the dev server listening on port 7227 (with its child processes)
rem   stop.bat docker   - docker compose down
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
echo Zatrzymuje kontener Marginalii (docker compose down)...
docker compose down || exit /b 1
echo Marginalia zatrzymana.
exit /b 0
