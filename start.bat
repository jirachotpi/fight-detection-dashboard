@echo off
title Fight Detection Dashboard Launcher
cls
echo ========================================================
echo   FIGHT DETECTION PLATFORM - AUTOMATED LAUNCHER
echo ========================================================
echo.

set "BACKEND_DIR=%~dp0backend"
set "FRONTEND_DIR=%~dp0frontend"

echo [1/3] Starting Backend API (Auto-Detecting GPU WSL2 / Windows)...
start "Fight Detection Backend" powershell -NoExit -Command "$bDir='%BACKEND_DIR%'; $wsl=(wsl.exe wslpath -a ($bDir.Replace('\','/')) 2>$null); if ($wsl) { wsl.exe -u root bash ($wsl.Trim() + '/start_backend.sh') } else { Set-Location $bDir; if (Test-Path 'venv\Scripts\Activate.ps1') { & 'venv\Scripts\Activate.ps1' }; python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 }"

echo Waiting for Backend API on Port 8000 (up to 40s)...
set /a backend_retries=0
:wait_backend
curl.exe -s -f http://localhost:8000/health >nul 2>&1
if %ERRORLEVEL% EQU 0 goto backend_ready

set /a backend_retries+=1
if %backend_retries% GEQ 45 (
    echo.
    echo [WARNING] Backend is taking longer than usual to respond.
    echo Please check the "Fight Detection Backend" terminal window for error logs.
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
echo [2/3] Starting Frontend Dashboard (Next.js)...
cd /d "%FRONTEND_DIR%"
start "Fight Detection Frontend" npm run dev

echo Waiting for Frontend on Port 3000 (up to 30s)...
set /a frontend_retries=0
:wait_frontend
curl.exe -s -f http://localhost:3000 >nul 2>&1
if %ERRORLEVEL% EQU 0 goto frontend_ready

set /a frontend_retries+=1
if %frontend_retries% GEQ 30 (
    echo.
    echo [WARNING] Frontend compilation is still in progress.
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
echo  [3/3] System is ready!
echo  - Frontend Dashboard: http://localhost:3000
echo  - Backend API Docs:   http://localhost:8000/docs
echo ========================================================
timeout /t 2 >nul
start http://localhost:3000
