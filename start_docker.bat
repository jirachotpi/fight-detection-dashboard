@echo off
title Fight Detection Platform - Docker Compose Launcher
cls
color 0E
echo ======================================================================
echo    FIGHT DETECTION PLATFORM - DOCKER COMPOSE LAUNCHER
echo    Containerized: Backend (FastAPI + AI), Frontend, MongoDB, Redis
echo ======================================================================
echo.

:: 1. Check if Docker is installed and running
echo [1/3] Checking Docker Engine...
where docker >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Docker is not found in PATH!
    echo Please install Docker Desktop from https://www.docker.com/products/docker-desktop/
    pause
    exit /b 1
)

docker info >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Docker daemon is not running!
    echo Please open Docker Desktop and wait until the engine starts, then try again.
    pause
    exit /b 1
)
echo [OK] Docker daemon is active.

:: 2. Check GPU support
echo.
echo [2/3] Checking GPU Passthrough capability...
set "COMPOSE_FILES=-f docker-compose.yml"
where nvidia-smi >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    echo [INFO] NVIDIA GPU detected. Checking GPU compose overlay...
    if exist "docker-compose.gpu.yml" (
        set "COMPOSE_FILES=-f docker-compose.yml -f docker-compose.gpu.yml"
        echo [OK] NVIDIA GPU Compose overlay enabled.
    )
) else (
    echo [INFO] No dedicated NVIDIA GPU found or driver not in PATH. Running in Universal CPU mode.
)

:: 3. Launch Docker Containers
echo.
echo [3/3] Building and starting all 4 containers in background...
echo Command: docker compose %COMPOSE_FILES% up -d --build
docker compose %COMPOSE_FILES% up -d --build

if %ERRORLEVEL% NEQ 0 (
    echo.
    echo [WARNING] GPU mode failed or toolkit not configured. Retrying in CPU mode...
    docker compose -f docker-compose.yml up -d --build
)

echo.
echo ======================================================================
echo  Docker Containers are initializing!
echo  - Frontend Dashboard: http://localhost:3000
echo  - Backend API Docs:   http://localhost:8000/docs
echo ======================================================================
echo Waiting 5 seconds before opening browser...
ping 127.0.0.1 -n 6 >nul
start "" http://localhost:3000
exit /b 0
