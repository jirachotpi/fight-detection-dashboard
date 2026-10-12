@echo off
title Fight Detection Backend API (Port 8000)
cls
echo ========================================================
echo   FIGHT DETECTION PLATFORM - BACKEND API LAUNCHER
echo ========================================================
echo.

set "BACKEND_DIR=%~dp0backend"

:: Ensure MongoDB is running if not already listening on Port 27017
netstat -aon | findstr :27017 | findstr LISTENING >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [INFO] Starting MongoDB service...
    net start MongoDB >nul 2>&1
)

:: Ensure any WSL background python is stopped so Windows gets Port 8000
where wsl >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    wsl -u root pkill -9 -f uvicorn >nul 2>&1
    wsl -u root killall -9 python >nul 2>&1
    wsl -u root killall -9 python3 >nul 2>&1
    ping 127.0.0.1 -n 2 >nul
)

cd /d "%BACKEND_DIR%"
if exist "venv\Scripts\activate.bat" (
    echo [OK] Activating Python virtualenv...
    call venv\Scripts\activate.bat
)
echo [OK] Starting FastAPI Uvicorn on http://0.0.0.0:8000 ...
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
pause
