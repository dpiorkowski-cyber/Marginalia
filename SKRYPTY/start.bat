@echo off
rem Starts Marginalia.
rem   start.bat          - dev server (npm run dev) on http://localhost:7227 in a separate minimized window
rem   start.bat docker   - Docker Compose container on http://localhost:7228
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
	echo Brak node_modules - uruchamiam npm install...
	call npm install || exit /b 1
)

echo Uruchamiam serwer deweloperski Marginalii...
start "Marginalia (dev)" /min cmd /c "npm run dev"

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
