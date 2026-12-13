@echo off
title Auto Continue - Deploy autoconfirm v2
REM Deploy: splice preload block, then repack app.asar via azure-orbit.
REM REQUIREMENT: Antigravity must be FULLY closed first (all windows/instances).

where node >nul 2>&1
if errorlevel 1 (
  echo [X] node not found in PATH. Install Node.js or run from a shell that has it.
  echo.
  pause
  exit /b 1
)

powershell -NoProfile -Command "if (Get-Process Antigravity* -ErrorAction SilentlyContinue) { exit 1 } else { exit 0 }" >nul 2>&1
if errorlevel 1 (
  echo.
  echo [X] Antigravity is still running.
  echo     Fully exit ALL Antigravity windows and instances first, then run this again.
  echo.
  pause
  exit /b 1
)

echo [OK] No Antigravity process detected. Repacking app.asar ...
echo.
node "%~dp0apply.mjs"
echo.
if errorlevel 1 (
  echo [FAIL] Deploy failed. Send the full output above to the assistant.
) else (
  echo [DONE] Deploy finished.
  echo        Restart Antigravity FROM ITS SHORTCUT - Start menu, taskbar or desktop icon.
  echo        Do NOT launch the bare Antigravity.exe.
)
echo.
pause
