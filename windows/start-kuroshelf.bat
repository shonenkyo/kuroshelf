@echo off
setlocal
cd /d "%~dp0.."

set NODE_ENV=production
if "%PORT%"=="" set PORT=4173
set HOST=localhost

start "KuroShelf Server" /min cmd /c "node dist\server.mjs"
timeout /t 2 /nobreak >nul

set "APP_URL=http://localhost:%PORT%"

if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --app=%APP_URL%
) else if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" --app=%APP_URL%
) else if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
  start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --app=%APP_URL%
) else (
  start "" %APP_URL%
)
endlocal
