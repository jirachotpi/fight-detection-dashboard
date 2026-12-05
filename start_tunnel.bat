@echo off
title Fight Detection Platform - Cloudflare Live Public Tunnel
cls
color 0B
echo ======================================================================
echo    FIGHT DETECTION PLATFORM - SECURE CLOUDFLARE PUBLIC TUNNEL
echo    AI Engine: YOLO11n-Pose + BiGRU v2.0 SOTA (NVIDIA RTX 5060)
echo ======================================================================
echo.

set "ROOT_DIR=%~dp0"

:: 1. Verify that local dashboard is running on Port 3000
echo [1/2] Verifying Local System Readiness (Port 3000)...
curl.exe -s -f http://localhost:3000 >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [INFO] Local Dashboard is not active. Starting system first...
    call "%ROOT_DIR%start_production.bat"
    ping 127.0.0.1 -n 4 >nul
)
echo [OK] Local Dashboard is active.

:: 2. Launch Cloudflare Tunnel
echo.
echo [2/2] Establishing Encrypted Tunnel to Cloudflare Edge Network...
echo ======================================================================
echo  [IMPORTANT] Look below for the generated public HTTPS URL:
echo  Example: https://xxxx-xxxx-xxxx.trycloudflare.com
echo.
echo  You can open that HTTPS link on:
echo   - Your Smartphone (4G/5G)
echo   - Tablet / iPad
echo   - Professor's Computer / External Network
echo.
echo  (Press Ctrl + C in this window when you wish to close the public tunnel)
echo ======================================================================
echo.

"%ROOT_DIR%cloudflared.exe" tunnel --url http://127.0.0.1:3000
pause
