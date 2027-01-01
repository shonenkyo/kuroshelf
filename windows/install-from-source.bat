@echo off
setlocal enabledelayedexpansion
title KuroShelf Windows Installer (from GitHub source)

echo ==================================================
echo   KuroShelf - Windows Local Installer
echo ==================================================
echo.

cd /d "%~dp0.."

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js is not installed.
  echo Please install Node.js 20+ from https://nodejs.org/ and re-run this script.
  pause
  exit /b 1
)

echo [1/3] Installing dependencies...
call npm install
if errorlevel 1 (
  echo [ERROR] npm install failed.
  pause
  exit /b 1
)

echo [2/3] Building KuroShelf...
call npm run build
if errorlevel 1 (
  echo [ERROR] Build failed.
  pause
  exit /b 1
)

echo [3/3] Creating Desktop and Start Menu shortcuts...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ws = New-Object -ComObject WScript.Shell; ^
   $target = Join-Path '%~dp0' 'start-kuroshelf.bat'; ^
   $work = '%~dp0..'; ^
   $desktop = [Environment]::GetFolderPath('Desktop'); ^
   $s1 = $ws.CreateShortcut((Join-Path $desktop 'KuroShelf.lnk')); ^
   $s1.TargetPath = $target; ^
   $s1.WorkingDirectory = $work; ^
   $s1.Description = 'Launch KuroShelf Media Library'; ^
   $s1.Save(); ^
   $startMenu = [Environment]::GetFolderPath('Programs'); ^
   $s2 = $ws.CreateShortcut((Join-Path $startMenu 'KuroShelf.lnk')); ^
   $s2.TargetPath = $target; ^
   $s2.WorkingDirectory = $work; ^
   $s2.Description = 'Launch KuroShelf Media Library'; ^
   $s2.Save();"

echo.
echo [DONE] KuroShelf is installed!
echo You can now launch it from the Desktop or Start Menu shortcut.
echo.
set /p LAUNCH="Launch KuroShelf now? (Y/N): "
if /i "%LAUNCH%"=="Y" (
  start "" "%~dp0start-kuroshelf.bat"
)
endlocal
