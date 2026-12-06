@echo off
rem Switches VOYARA to a different MongoDB Atlas database user, then checks that it can read and write.
rem It never shows the password. Close the "VOYARA API" window first; start-voyara.bat again afterwards.
title VOYARA - change database user
cd /d "%~dp0server" || goto :fail
call npm run db:user || goto :fail
echo.
echo Checking the new user ...
call npm run db:check || goto :fail
echo.
echo Done. Now double-click start-voyara.bat to restart VOYARA with the new user.
pause
exit /b 0
:fail
echo.
echo Nothing more was done. Read the message above.
pause
exit /b 1
