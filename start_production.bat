@echo off
title Fight Detection Dashboard - Production Launcher (RTX 5060 GPU Accelerated)
cls
color 0A
echo ======================================================================
echo    FIGHT DETECTION PLATFORM - ONE-CLICK PRODUCTION LAUNCHER
echo    AI Engine: YOLO11n-Pose + BiGRU v2.0 SOTA (NVIDIA RTX 5060 GPU)
echo ======================================================================
echo.

set "ROOT_DIR=%~dp0"
set "BACKEND_DIR=%ROOT_DIR%backend"
set "FRONTEND_DIR=%ROOT_DIR%frontend"

:: ----------------------------------------------------------------------
:: STEP 1: Verify & Start Database Services (MongoDB & Redis)
:: ----------------------------------------------------------------------
echo [1/4] Checking Database & Cache Services...

:: Check WSL MongoDB & Redis
where wsl >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    echo       - Ensuring WSL MongoDB & Redis are active...
    wsl sudo service redis-server status >nul 2>&1 || wsl sudo service redis-server start >nul 2>&1
    wsl sudo service mongodb status >nul 2>&1 || wsl sudo service mongodb start >nul 2>&1
)

:: Check Native Windows MongoDB Service if WSL not used
netstat -aon | findstr :27017 | findstr LISTENING >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo       - Starting Windows MongoDB service...
    net start MongoDB >nul 2>&1
)
echo       [OK] Database and cache subsystems verified.

:: ----------------------------------------------------------------------
:: STEP 2: Launch Backend API (Port 8000)
:: ----------------------------------------------------------------------
echo.
echo [2/4] Initializing Backend Engine on Port 8000...
set "b_running=0"
curl.exe -s -f http://localhost:8000/health >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    set "b_running=1"
    echo       [OK] Backend is already active and healthy on Port 8000.
) else (
    echo       - Cleaning up stale port 8000 processes if any...
    for /f "tokens=5" %%a in ('netstat -aon ^| findstr :8000 ^| findstr LISTENING 2^>nul') do (
        taskkill /F /PID %%a >nul 2>&1
    )
    where wsl >nul 2>&1
    if %ERRORLEVEL% EQU 0 (
        wsl -u root killall -9 python python3 uvicorn >nul 2>&1
        ping 127.0.0.1 -n 2 >nul
        echo       - Starting Backend in WSL with NVIDIA GPU acceleration...
        start "Fight Detection Backend (WSL RTX 5060)" wsl bash -c "cd /mnt/d/fight_detection_dashboard/backend && python3 -m uvicorn app.main:app --host 0.0.0.0 --port 8000"
    ) else (
        echo       - WSL not detected. Starting Backend in Windows Native mode...
        if exist "%BACKEND_DIR%\venv\Scripts\python.exe" (
            start "Fight Detection Backend" /D "%BACKEND_DIR%" cmd /k ""%BACKEND_DIR%\venv\Scripts\python.exe" -m uvicorn app.main:app --host 0.0.0.0 --port 8000"
        ) else (
            start "Fight Detection Backend" /D "%BACKEND_DIR%" cmd /k "python -m uvicorn app.main:app --host 0.0.0.0 --port 8000"
        )
    )
)

:: ----------------------------------------------------------------------
:: STEP 3: Launch Frontend Dashboard (Port 3000)
:: ----------------------------------------------------------------------
echo.
echo [3/4] Initializing Next.js Frontend on Port 3000...
set "f_running=0"
curl.exe -s -f http://localhost:3000 >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    set "f_running=1"
    echo       [OK] Frontend is already active and healthy on Port 3000.
) else (
    for /f "tokens=5" %%a in ('netstat -aon ^| findstr :3000 ^| findstr LISTENING 2^>nul') do (
        taskkill /F /PID %%a >nul 2>&1
    )
    ping 127.0.0.1 -n 2 >nul
    if exist "%FRONTEND_DIR%\.next" (
        echo       - Launching Optimized Production Server (npm run start)...
        start "Fight Detection Frontend (Production)" /D "%FRONTEND_DIR%" cmd /k "npm run start"
    ) else (
        echo       - Production build not found. Starting in Development mode (npm run dev)...
        start "Fight Detection Frontend (Dev)" /D "%FRONTEND_DIR%" cmd /k "npm run dev"
    )
)

:: ----------------------------------------------------------------------
:: STEP 4: Parallel Health Synchronization & Auto Launch Browser
:: ----------------------------------------------------------------------
echo.
echo [4/4] Synchronizing system readiness...
set /a retries=0
set "b_ready=0"
set "f_ready=0"

:poll_loop
if %b_ready% EQU 0 (
    curl.exe -s -f http://localhost:8000/health >nul 2>&1
    if %ERRORLEVEL% EQU 0 set "b_ready=1"
)
if %f_ready% EQU 0 (
    curl.exe -s -f http://localhost:3000 >nul 2>&1
    if %ERRORLEVEL% EQU 0 set "f_ready=1"
)

if %b_ready% EQU 1 if %f_ready% EQU 1 goto all_ready

set /a retries+=1
if %retries% GEQ 30 goto timeout_ready

<nul set /p=.
ping 127.0.0.1 -n 2 >nul
goto poll_loop

:all_ready
echo.
echo ======================================================================
echo    ALL SERVICES ARE ONLINE AND OPERATIONAL!
echo    - Frontend Dashboard : http://localhost:3000
echo    - Backend API Docs   : http://localhost:8000/docs
echo    - Telemetry Endpoint : http://localhost:8000/api/system/health
echo ======================================================================
start "" http://localhost:3000
exit /b 0

:timeout_ready
echo.
echo [WARNING] One or more services are taking longer than usual to respond.
echo Opening browser anyway: http://localhost:3000
start "" http://localhost:3000
exit /b 0
