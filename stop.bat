@echo off
title Fight Detection Dashboard Stopper
cls
echo ========================================================
echo   FIGHT DETECTION PLATFORM - STOPPING ALL SERVICES
echo ========================================================
echo.

echo [1/2] Stopping Backend API (WSL2 Python/Uvicorn)...
powershell -Command "wsl.exe -u root bash -c 'pkill -9 -f uvicorn > /dev/null 2>&1 || true; fuser -k 8000/tcp > /dev/null 2>&1 || true'" >nul 2>&1

echo [2/2] Stopping Frontend & Orphaned Node processes...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :3000 ^| findstr LISTENING') do (
    taskkill /F /PID %%a >nul 2>&1
)

for /f "tokens=5" %%a in ('netstat -aon ^| findstr :8000 ^| findstr LISTENING') do (
    taskkill /F /PID %%a >nul 2>&1
)

echo.
echo ========================================================
echo  All Fight Detection services have been stopped.
echo ========================================================
timeout /t 2 >nul
