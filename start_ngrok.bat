@echo off
title Fight Detection Platform - ngrok Permanent Tunnel
cls
color 0A
echo ======================================================================
echo    FIGHT DETECTION PLATFORM - NGROK PERMANENT CUSTOM DOMAIN
echo    AI Engine: YOLO11n-Pose + BiGRU v2.0 SOTA (NVIDIA RTX 5060)
echo ======================================================================
echo.

set "ROOT_DIR=%~dp0"
cd /d "%ROOT_DIR%"

:: 1. Check if authtoken is already configured
"%ROOT_DIR%ngrok.exe" config check >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [STEP 1/2] Authtoken Configuration Required
    echo ----------------------------------------------------------------------
    echo 1. Go to: https://dashboard.ngrok.com/get-started/your-authtoken
    echo 2. Copy your personal Authtoken
    echo.
    set /p "NGROK_TOKEN=Paste your ngrok Authtoken here: "
    if defined NGROK_TOKEN (
        "%ROOT_DIR%ngrok.exe" config add-authtoken %NGROK_TOKEN%
        echo [OK] Authtoken saved successfully!
    ) else (
        echo [ERROR] No Authtoken provided. Exiting.
        pause
        exit /b 1
    )
    echo.
)

:: 2. Check for saved domain or prompt
set "NGROK_DOMAIN="
if exist "%ROOT_DIR%ngrok_domain.txt" (
    set /p NGROK_DOMAIN=<"%ROOT_DIR%ngrok_domain.txt"
)

if not defined NGROK_DOMAIN (
    echo [STEP 2/2] Free Custom Domain Configuration
    echo ----------------------------------------------------------------------
    echo 1. Go to: https://dashboard.ngrok.com/cloud-edge/domains
    echo 2. Create or copy your Free Static Domain (e.g., your-name.ngrok-free.app)
    echo.
    set /p "NGROK_DOMAIN=Paste your ngrok domain here (or press Enter for auto): "
    if defined NGROK_DOMAIN (
        echo %NGROK_DOMAIN%> "%ROOT_DIR%ngrok_domain.txt"
        echo [OK] Domain saved! You will not need to type this again.
    )
    echo.
)

:: 3. Verify local dashboard is running
curl.exe -s -f http://127.0.0.1:3000 >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [INFO] Local Dashboard is not active. Starting system first...
    call "%ROOT_DIR%start_production.bat"
    ping 127.0.0.1 -n 3 >nul
)

:: 4. Start ngrok tunnel
echo.
echo ======================================================================
echo  Starting ngrok Tunnel...
if defined NGROK_DOMAIN (
    echo  Public URL: https://%NGROK_DOMAIN%
    echo ======================================================================
    echo.
    "%ROOT_DIR%ngrok.exe" http 3000 --domain=%NGROK_DOMAIN%
) else (
    echo ======================================================================
    echo.
    "%ROOT_DIR%ngrok.exe" http 3000
)
pause
