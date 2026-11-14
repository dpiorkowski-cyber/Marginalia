@echo off
rem Starts Marginalia.
rem   start.bat          - dev server (npm run dev) on port 7227, all interfaces (LAN), in a separate minimized window
rem   start.bat docker   - Docker Compose container on http://localhost:7228 (starts Docker Desktop if needed)
rem Dev and Docker share data\marginalia.db (WAL), so only one of them may run at a time.
setlocal
chcp 65001 >nul
cd /d "%~dp0.."

if /i "%~1"=="docker" goto docker
if not "%~1"=="" (
	echo Nieznany tryb: %~1. Uzycie: start.bat [docker]
	exit /b 1
)

set "PORT=7227"
set "URL=http://localhost:%PORT%"

call :is_listening %PORT%
if not errorlevel 1 (
	echo Marginalia juz dziala na porcie %PORT%: %URL%
	goto open_browser
)

call :is_listening 7228
if not errorlevel 1 (
	echo Dziala kontener Marginalii na porcie 7228, a korzysta on z tej samej bazy.
	echo Najpierw zatrzymaj go: SKRYPTY\stop.bat docker
	exit /b 1
)

if not exist "node_modules\" (
	echo Brak node_modules - uruchamiam npm install...
	call npm install || exit /b 1
)

echo Uruchamiam serwer deweloperski Marginalii...
start "Marginalia (dev)" /min cmd /c "npm run dev -- --host 0.0.0.0"

rem Wait up to 60 s for the server to listen.
set /a TRIES=0
:wait_dev
ping -n 2 127.0.0.1 >nul
call :is_listening %PORT%
if not errorlevel 1 goto started
set /a TRIES+=1
if %TRIES% lss 60 goto wait_dev
echo Serwer nie wystartowal w ciagu 60 s. Sprawdz okno "Marginalia (dev)".
exit /b 1

:started
echo Marginalia dziala: %URL%
echo Zatrzymanie: SKRYPTY\stop.bat
goto open_browser

:docker
set "URL=http://localhost:7228"

call :is_listening 7227
if not errorlevel 1 (
	echo Dziala serwer deweloperski na porcie 7227, a korzysta on z tej samej bazy.
	echo Najpierw zatrzymaj go: SKRYPTY\stop.bat
	exit /b 1
)

docker info >nul 2>&1
if not errorlevel 1 goto docker_ready
set "DOCKER_DESKTOP=%ProgramFiles%\Docker\Docker\Docker Desktop.exe"
if not exist "%DOCKER_DESKTOP%" (
	echo Docker nie dziala, a nie znaleziono "%DOCKER_DESKTOP%". Uruchom Docker recznie.
	exit /b 1
)
echo Uruchamiam Docker Desktop...
start "" "%DOCKER_DESKTOP%"
rem Wait up to ~3 min for the Docker engine.
set /a TRIES=0
:wait_docker
ping -n 4 127.0.0.1 >nul
docker info >nul 2>&1
if not errorlevel 1 goto docker_ready
set /a TRIES+=1
if %TRIES% lss 60 goto wait_docker
echo Docker Desktop nie wystartowal w ciagu 3 min. Sprawdz jego okno.
exit /b 1

:docker_ready
echo Uruchamiam kontener Marginalii (docker compose up -d --build)...
docker compose up -d --build || exit /b 1
echo Marginalia dziala: %URL%
echo Zatrzymanie: SKRYPTY\stop.bat docker
goto open_browser

:open_browser
start "" "%URL%"
exit /b 0

rem Sets errorlevel 0 if something listens on the given TCP port, 1 otherwise.
:is_listening
powershell -NoProfile -Command "if (Get-NetTCPConnection -State Listen -LocalPort %1 -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }"
exit /b %errorlevel%
