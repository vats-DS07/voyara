@echo off
rem ---------------------------------------------------------------
rem  VOYARA - one-click start for Windows.
rem  1. Checks server\.env (adds a JWT secret and the database name)
rem  2. Installs packages if needed
rem  3. Loads the demo data the first time (only if the database is empty)
rem  4. Opens the API and the website in two windows
rem ---------------------------------------------------------------
title VOYARA setup
cd /d "%~dp0server" || goto :fail

echo.
echo [1/4] Checking server\.env ...
call node scripts\setup-env.js || goto :fail

echo.
echo [2/4] Installing packages (first time can take a minute) ...
call npm install --no-fund --no-audit || goto :fail
cd /d "%~dp0client" || goto :fail
call npm install --no-fund --no-audit || goto :fail

echo.
echo [3/4] Loading demo data if the database is empty ...
cd /d "%~dp0server" || goto :fail
call npm run seed || goto :fail

echo.
echo [4/4] Starting the API and the website ...
start "VOYARA API (port 5000)" cmd /k "cd /d "%~dp0server" && npm run dev"
start "VOYARA website (port 5173)" cmd /k "cd /d "%~dp0client" && npm run dev"
timeout /t 8 /nobreak >nul
start "" http://localhost:5173
echo.
echo VOYARA is running at http://localhost:5173
echo.
echo IMPORTANT: keep the two windows "VOYARA API" and "VOYARA website" open
echo (minimise them) while you use the app. Closing them stops VOYARA.
echo You can close THIS window now.
pause
exit /b 0

:fail
echo.
echo Setup stopped. Read the message above, fix it, then double-click start-voyara.bat again.
pause
exit /b 1
