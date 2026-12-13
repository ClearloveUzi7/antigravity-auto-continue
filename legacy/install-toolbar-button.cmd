@echo off
title Auto Continue - toolbar button installer
set "SCRIPT=%~dp0apply.mjs"
echo ==========================================================
echo   Auto Continue : install toolbar button
echo   Step 1: CLOSE Antigravity now. This window waits.
echo ==========================================================
:wait
tasklist /FI "IMAGENAME eq Antigravity.exe" 2>nul | find /I "Antigravity.exe" >nul
if %errorlevel%==0 (
  echo   waiting for Antigravity to close...
  timeout /t 2 /nobreak >nul
  goto wait
)
echo.
echo Antigravity is closed. Installing...
echo.
node "%SCRIPT%"
if errorlevel 1 (
  echo.
  echo [FAILED] Screenshot this window and send it to the agent.
  pause
  exit /b 1
)
echo.
echo [OK] Done. Starting Antigravity (with CDP flag so Obsidian Prism loads)...
rem Obsidian Prism injects through the Chrome DevTools port. Its patched shortcuts carry
rem --remote-debugging-port=0; launching the bare exe would start the host WITHOUT that
rem port and Prism would stay invisible. Prefer the patched shortcut, fall back to the flag.
set "LNK=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Antigravity.lnk"
if exist "%LNK%" (
  start "" "%LNK%"
) else (
  start "" "%LOCALAPPDATA%\Programs\Antigravity\Antigravity.exe" --remote-debugging-port=0
)
timeout /t 5 >nul
