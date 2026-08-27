@echo off
title Fight Detection Dashboard Launcher
echo ========================================================
echo  Fight Detection Dashboard - Starting Services
echo ========================================================

echo [1/2] Starting Backend (WSL2 GPU API)...
start "Fight Detection Backend" powershell -NoExit -Command "wsl.exe -u root bash /mnt/d/fight_detection_dashboard/backend/start_backend.sh"

timeout /t 3 /nobreak >nul

echo [2/2] Starting Frontend (Next.js)...
cd /d "%~dp0frontend"
start "Fight Detection Frontend" npm run dev

echo ========================================================
echo  System is starting!
echo  - Frontend: http://localhost:3000
echo  - Backend API: http://localhost:8000/docs
echo ========================================================
timeout /t 4 >nul
start http://localhost:3000
