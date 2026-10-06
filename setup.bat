@echo off
title Fight Detection Dashboard - First-Time Setup Wizard
cls
echo ========================================================
echo   FIGHT DETECTION PLATFORM - 1-CLICK INITIAL SETUP
echo ========================================================
echo.
echo This wizard prepares all dependencies on a new computer.
echo.

set "ROOT_DIR=%~dp0"
set "BACKEND_DIR=%ROOT_DIR%backend"
set "FRONTEND_DIR=%ROOT_DIR%frontend"

echo [1/3] Checking prerequisites...
where python >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Python is not found in PATH! Please install Python 3.10+ from python.org.
    pause
    exit /b 1
)

where node >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Node.js is not found in PATH! Please install Node.js 18+ from nodejs.org.
    pause
    exit /b 1
)
echo [OK] Python and Node.js detected.

echo.
echo [2/3] Setting up Backend Python environment...
cd /d "%BACKEND_DIR%"
if not exist "venv" (
    echo Creating virtual environment (venv)...
    python -m venv venv
)
call venv\Scripts\activate.bat
echo Installing Backend & AI dependencies...
pip install --upgrade pip
pip install -r requirements.txt
pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
pip install opencv-python-headless ultralytics

echo.
echo [3/3] Setting up Frontend dependencies (Next.js)...
cd /d "%FRONTEND_DIR%"
call npm install

echo.
echo ========================================================
echo   SETUP COMPLETED SUCCESSFULLY!
echo ========================================================
echo  You can now start the entire system anytime by running:
echo    - start.bat         (Auto-Detect WSL2 GPU or Windows)
echo    - start_windows.bat (Native Windows)
echo    - docker-compose up (Docker mode)
echo ========================================================
echo.
pause
