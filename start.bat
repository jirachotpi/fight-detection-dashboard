@echo off
title Fight Detection Dashboard Launcher
echo ========================================================
echo  Fight Detection Dashboard - Starting Services
echo ========================================================

echo [1/2] Starting Backend (WSL2 GPU API)...
start "Fight Detection Backend" powershell -NoExit -Command "wsl.exe -u root bash /mnt/d/fight_detection_dashboard/backend/start_backend.sh"

echo Waiting for Backend API to become ready...
:wait_backend
powershell -Command "try { $r = Invoke-RestMethod -Uri 'http://localhost:8000/health' -TimeoutSec 1; if ($r.status -eq 'ok') { exit 0 } else { exit 1 } } catch { exit 1 }" >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    timeout /t 1 /nobreak >nul
    goto wait_backend
)
echo [OK] Backend API is live and healthy on Port 8000!

echo [2/2] Starting Frontend (Next.js)...
cd /d "%~dp0frontend"
start "Fight Detection Frontend" npm run dev

echo Waiting for Frontend to become ready...
:wait_frontend
powershell -Command "try { $r = Invoke-WebRequest -Uri 'http://localhost:3000' -UseBasicParsing -TimeoutSec 1; exit 0 } catch { exit 1 }" >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    timeout /t 1 /nobreak >nul
    goto wait_frontend
)
echo [OK] Frontend is ready on Port 3000!

echo ========================================================
echo  System is fully running!
echo  - Frontend: http://localhost:3000
echo  - Backend API: http://localhost:8000/docs
echo ========================================================
timeout /t 1 >nul
start http://localhost:3000
