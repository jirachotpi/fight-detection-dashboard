@echo off
title Fight Detection Dashboard Launcher (High-Speed)
cls
echo ========================================================
echo   FIGHT DETECTION PLATFORM - HIGH-SPEED LAUNCHER
echo ========================================================
echo.

set "BACKEND_DIR=%~dp0backend"
set "FRONTEND_DIR=%~dp0frontend"

:: Ensure MongoDB is running if not already listening on Port 27017
netstat -aon | findstr :27017 | findstr LISTENING >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [INFO] Starting MongoDB service...
    net start MongoDB >nul 2>&1
)

:: 1. Launch Backend in Parallel (Port 8000)
echo [1/3] Launching Backend API (Port 8000)...
:: Ensure WSL does not intercept Port 8000 (Native Windows Python is required for DirectShow USB Webcam)
where wsl >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    wsl -u root pkill -9 -f uvicorn >nul 2>&1
    wsl -u root killall -9 python >nul 2>&1
    wsl -u root killall -9 python3 >nul 2>&1
    ping 127.0.0.1 -n 2 >nul
)
set "b_running=0"
netstat -aon | findstr :8000 | findstr LISTENING >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    curl.exe -s -f http://localhost:8000/health >nul 2>&1
    if %ERRORLEVEL% EQU 0 (
        set "b_running=1"
        echo       - Backend is already active and healthy on Port 8000.
    ) else (
        echo       - Port 8000 is busy but not responding. Cleaning up stale process...
        for /f "tokens=5" %%a in ('netstat -aon ^| findstr :8000 ^| findstr LISTENING 2^>nul') do (
            taskkill /F /PID %%a >nul 2>&1
        )
        where wsl >nul 2>&1
        if %ERRORLEVEL% EQU 0 (
            wsl -u root pkill -9 -f uvicorn >nul 2>&1
            wsl -u root killall -9 python >nul 2>&1
            wsl -u root killall -9 python3 >nul 2>&1
        )
        ping 127.0.0.1 -n 2 >nul
    )
)
if %b_running% EQU 0 (
    if exist "%BACKEND_DIR%\venv\Scripts\python.exe" (
        start "Fight Detection Backend" /D "%BACKEND_DIR%" cmd /k ""%BACKEND_DIR%\venv\Scripts\python.exe" -m uvicorn app.main:app --host 0.0.0.0 --port 8000"
    ) else (
        start "Fight Detection Backend" /D "%BACKEND_DIR%" cmd /k "python -m uvicorn app.main:app --host 0.0.0.0 --port 8000"
    )
)

:: 2. Launch Frontend in Parallel (Port 3000)
echo [2/3] Launching Frontend Dashboard in Parallel (Port 3000)...
set "f_running=0"
netstat -aon | findstr :3000 | findstr LISTENING >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    curl.exe -s -f http://localhost:3000 >nul 2>&1
    if %ERRORLEVEL% EQU 0 (
        set "f_running=1"
        echo       - Frontend is already active and healthy on Port 3000.
    ) else (
        echo       - Port 3000 is busy but not responding. Cleaning up stale process...
        for /f "tokens=5" %%a in ('netstat -aon ^| findstr :3000 ^| findstr LISTENING 2^>nul') do (
            taskkill /F /PID %%a >nul 2>&1
        )
        ping 127.0.0.1 -n 2 >nul
    )
)
if %f_running% EQU 0 (
    start "Fight Detection Frontend" /D "%FRONTEND_DIR%" cmd /k "npm run dev"
)

:: 3. Fast Parallel Polling (Checks both ports simultaneously)
echo.
echo [3/3] Synchronizing services (Parallel Check)...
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
if %retries% GEQ 20 goto timeout_ready

<nul set /p=.
ping 127.0.0.1 -n 2 >nul
goto poll_loop

:all_ready
echo.
echo [OK] All services are online and ready!
goto open_browser

:timeout_ready
echo.
echo [INFO] Services are initializing in the background.

:open_browser
echo.
echo ========================================================
echo  System is ready!
echo  - Frontend Dashboard: http://localhost:3000
echo  - Backend API Docs:   http://localhost:8000/docs
echo ========================================================
start "" http://localhost:3000
exit /b 0
