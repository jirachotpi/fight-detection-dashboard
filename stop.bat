@echo off
title Fight Detection Dashboard Stopper
cls
echo ========================================================
echo   FIGHT DETECTION PLATFORM - STOPPING ALL SERVICES
echo ========================================================
echo.

echo [1/2] Terminating processes on Port 8000 (Backend API)...
where wsl >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    wsl -u root killall -9 python python3 uvicorn >nul 2>&1
)
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :8000 ^| findstr LISTENING 2^>nul') do (
    taskkill /F /PID %%a >nul 2>&1
)

echo [2/2] Terminating processes on Port 3000 (Frontend Dashboard)...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :3000 ^| findstr LISTENING 2^>nul') do (
    taskkill /F /PID %%a >nul 2>&1
)

echo.
echo ========================================================
echo  [OK] All Fight Detection services stopped cleanly!
echo ========================================================
ping 127.0.0.1 -n 2 >nul
