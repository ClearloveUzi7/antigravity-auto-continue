@echo off
setlocal enabledelayedexpansion
title Auto Continue - Clean asar hack and Restart
set "RES=%LOCALAPPDATA%\Programs\antigravity\resources"
set "ASAR=%RES%\app.asar"
set "BAKHACK=%RES%\app.asar.bak-v33hack"
set "LNK=%USERPROFILE%\Desktop\Antigravity.lnk"
set "DEPLOY=%USERPROFILE%\.gemini\config\plugins\azure-orbit\runtime\scripts\deploy.mjs"
set "NODE=node"
set "LOG=%TEMP%\auto-continue-clean-asar.log"

echo [start] %DATE% %TIME%>"%LOG%"
echo waiting 12s before closing Antigravity ...>>"%LOG%"
timeout /t 12 /nobreak >nul

echo [1/4] closing Antigravity>>"%LOG%"
taskkill /IM Antigravity.exe /F >>"%LOG%" 2>&1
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

echo [2/4] backup current app.asar to bak-v33hack>>"%LOG%"
if exist "%ASAR%" copy /Y "%ASAR%" "%BAKHACK%" >>"%LOG%" 2>&1

echo [3/4] repack clean app.asar via deploy.mjs>>"%LOG%"
"%NODE%" "%DEPLOY%" >>"%LOG%" 2>&1
if errorlevel 1 goto fail

echo [4/4] verify agyAcMw removed from app.asar>>"%LOG%"
"%NODE%" -e "const fs=require('fs');const s=fs.readFileSync(process.argv[1]).toString('latin1');process.exit(s.indexOf('agyAcMw')>=0?3:0)" "%ASAR%" >>"%LOG%" 2>&1
if errorlevel 1 goto failverify

echo [OK] clean asar built (no agyAcMw)>>"%LOG%"
goto relaunch

:fail
echo [FAIL] deploy failed; restoring hack backup>>"%LOG%"
if exist "%BAKHACK%" copy /Y "%BAKHACK%" "%ASAR%" >>"%LOG%" 2>&1
goto relaunch

:failverify
echo [WARN] agyAcMw still present after repack; restoring hack backup>>"%LOG%"
if exist "%BAKHACK%" copy /Y "%BAKHACK%" "%ASAR%" >>"%LOG%" 2>&1
goto relaunch

:relaunch
timeout /t 1 /nobreak >nul
start "" "%LNK%"
echo [done] %DATE% %TIME%>>"%LOG%"
endlocal
exit /b 0
