@echo off
rem Starts Marginalia.
rem   start.bat          - dev server (pnpm dev) on port 7227, all interfaces (LAN), in a separate minimized window
rem   start.bat docker   - Docker Compose containers (starts Docker Desktop if needed). Env file, as in
rem                        SKRYPTY/start.sh container: .env when it has COMPOSE_FILE (production directory),
rem                        otherwise the local profile .env.container, created on first use:
rem                        http://localhost:7228 on this computer only, no Tailscale, own volume.
rem Dev uses data\marginalia.db, the containers a named volume, so both may run at the same time.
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

if not exist "node_modules\" (
	echo Brak node_modules - uruchamiam pnpm install...
	call pnpm install || exit /b 1
)

echo Uruchamiam serwer deweloperski Marginalii...
start "Marginalia (dev)" /min cmd /c "pnpm dev --host 0.0.0.0"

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
call :container_env || exit /b 1
set "URL="
for /f "usebackq tokens=1,* delims==" %%a in (`findstr /b /c:"ORIGIN=" "%ENVF%"`) do set "URL=%%b"
if not defined URL set "URL=http://localhost:7228"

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
echo Buduje obraz (docker compose build app, plik %ENVF%)...
docker compose --env-file "%ENVF%" build app || exit /b 1
rem down first: the net container owns the network shared by app (and tailscale) - ADR-029.
echo Uruchamiam kontenery Marginalii (docker compose down + up -d)...
docker compose --env-file "%ENVF%" down || exit /b 1
docker compose --env-file "%ENVF%" up -d || exit /b 1
echo Marginalia dziala: %URL%
echo Pierwsze konto: docker compose --env-file "%ENVF%" exec app node scripts/create-user.ts
echo Zatrzymanie: SKRYPTY\stop.bat docker
goto open_browser

:open_browser
start "" "%URL%"
exit /b 0

rem Sets ENVF: .env when it has COMPOSE_FILE, otherwise .env.container (created if missing).
:container_env
set "ENVF=.env.container"
if exist ".env" (
	findstr /b /c:"COMPOSE_FILE=" ".env" >nul 2>&1 && set "ENVF=.env"
)
if "%ENVF%"==".env" exit /b 0
if exist ".env.container" exit /b 0
> ".env.container" (
	echo # Marginalia - local container profile, SKRYPTY\start.bat docker and start.sh container.
	echo # Only http://localhost:7228 on this computer. Production with Tailscale: README.
	echo COMPOSE_PROJECT_NAME=marginalia-local
	echo COMPOSE_FILE=docker-compose.yml;docker-compose.localport.yml
	echo MARGINALIA_IMAGE=localhost/marginalia
	echo MARGINALIA_IMAGE_TAG=prod
	echo MARGINALIA_HOST_PORT=7228
	echo ORIGIN=http://localhost:7228
	echo COOKIE_SECURE=false
	echo TZ=Europe/Warsaw
	echo TS_AUTHKEY=
)
if errorlevel 1 (
	echo Nie udalo sie utworzyc .env.container.
	exit /b 1
)
echo Utworzono lokalny profil kontenera: .env.container, adres http://localhost:7228
exit /b 0

rem Sets errorlevel 0 if something listens on the given TCP port, 1 otherwise.
:is_listening
powershell -NoProfile -Command "if (Get-NetTCPConnection -State Listen -LocalPort %1 -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }"
exit /b %errorlevel%
