@echo off
setlocal enabledelayedexpansion
title Auto Continue - Redeploy v3.3 and Restart
cd /d "%~dp0"

set "RES=%LOCALAPPDATA%\Programs\antigravity\resources"
set "ASAR=%RES%\app.asar"
set "BAK=%RES%\app.asar.bak-v32"
set "LNK=%USERPROFILE%\Desktop\Antigravity.lnk"

where node >nul 2>&1
if errorlevel 1 (
  echo [X] node not found in PATH. Install Node.js or run from a shell that has it.
  pause
  exit /b 1
)

echo.
echo [1/4] Closing Antigravity (all instances) ...
taskkill /IM Antigravity.exe /F >nul 2>&1
echo       waiting for full exit ...
set /a tries=0
:waitloop
tasklist /FI "IMAGENAME eq Antigravity.exe" 2>nul | find /I "Antigravity.exe" >nul
if errorlevel 1 goto closed
set /a tries+=1
if !tries! GEQ 30 goto closed
timeout /t 1 /nobreak >nul
goto waitloop
:closed
timeout /t 2 /nobreak >nul

echo [2/4] Verifying splice (check only, does not touch app.asar) ...
node "%~dp0apply.mjs" --check
if errorlevel 1 goto fail

echo [3/4] Repacking app.asar with v3.3 ...
node "%~dp0apply.mjs"
if errorlevel 1 goto fail

echo.
echo [DONE] Deploy finished. Relaunching Antigravity ...
goto relaunch

:fail
echo.
echo [X] Deploy step failed. Restoring backup (if present) so Antigravity still starts ...
if exist "%BAK%" copy /Y "%BAK%" "%ASAR%" >nul
echo     Backup restored. Will still relaunch so you are not stuck.

:relaunch
timeout /t 1 /nobreak >nul
start "" "%LNK%"
echo.
echo Reopening Antigravity from shortcut (with CDP flag). Please wait ~15s.
echo Then go back to the assistant and say: hao le
echo.
timeout /t 5 >nul
endlocal
