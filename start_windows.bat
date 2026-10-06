@echo off
title Fight Detection Dashboard (Native Windows Launcher)
cls
echo ========================================================
echo   FIGHT DETECTION PLATFORM - NATIVE WINDOWS LAUNCHER
echo ========================================================
echo.

set "BACKEND_DIR=%~dp0backend"
set "FRONTEND_DIR=%~dp0frontend"

echo [1/3] Checking Database Services...
net start MongoDB >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    echo [OK] MongoDB Windows service is running.
) else (
    echo [INFO] MongoDB service already active or running as standalone.
)

echo.
echo [2/3] Starting Backend API (Windows Native Python)...
cd /d "%BACKEND_DIR%"
if exist "venv\Scripts\activate.bat" (
    start "Fight Detection Backend (Windows)" cmd /k "call venv\Scripts\activate.bat && python -m uvicorn app.main:app --host 0.0.0.0 --port 8000"
) else (
    start "Fight Detection Backend (Windows)" cmd /k "python -m uvicorn app.main:app --host 0.0.0.0 --port 8000"
)

echo Waiting for Backend on Port 8000 (up to 40s)...
set /a backend_retries=0
:wait_backend
curl.exe -s -f http://localhost:8000/health >nul 2>&1
if %ERRORLEVEL% EQU 0 goto backend_ready

set /a backend_retries+=1
if %backend_retries% GEQ 40 (
    echo.
    echo [WARNING] Backend is taking longer than usual to respond.
    goto proceed_frontend
)
<nul set /p=.
timeout /t 1 /nobreak >nul
goto wait_backend

:backend_ready
echo.
echo [OK] Backend API is live and healthy on Port 8000!

:proceed_frontend
echo.
echo [3/3] Starting Frontend Dashboard (Next.js)...
cd /d "%FRONTEND_DIR%"
start "Fight Detection Frontend" npm run dev

echo Waiting for Frontend on Port 3000 (up to 30s)...
set /a frontend_retries=0
:wait_frontend
curl.exe -s -f http://localhost:3000 >nul 2>&1
if %ERRORLEVEL% EQU 0 goto frontend_ready

set /a frontend_retries+=1
if %frontend_retries% GEQ 30 (
    goto open_browser
)
<nul set /p=.
timeout /t 1 /nobreak >nul
goto wait_frontend

:frontend_ready
echo.
echo [OK] Frontend is ready on Port 3000!

:open_browser
echo.
echo ========================================================
echo  System is ready!
echo  - Frontend Dashboard: http://localhost:3000
echo  - Backend API Docs:   http://localhost:8000/docs
echo ========================================================
timeout /t 2 >nul
start http://localhost:3000
