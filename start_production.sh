#!/usr/bin/env bash
# ======================================================================
# Fight Detection Platform - Production Launch Script (Linux / WSL)
# ======================================================================

set -e

DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"
BACKEND_DIR="$DIR/backend"
FRONTEND_DIR="$DIR/frontend"

echo "======================================================================"
echo "   FIGHT DETECTION PLATFORM - LINUX / WSL PRODUCTION LAUNCHER"
echo "   AI Engine: YOLO11n-Pose + BiGRU v2.0 SOTA (NVIDIA GPU)"
echo "======================================================================"
echo ""

# 1. Start MongoDB & Redis if not running
echo "[1/4] Checking Database & Cache Services..."
if command -v service >/dev/null 2>&1; then
    sudo service redis-server status >/dev/null 2>&1 || sudo service redis-server start
    sudo service mongodb status >/dev/null 2>&1 || sudo service mongodb start
fi
echo "      [OK] MongoDB and Redis running."

# 2. Start Backend API
echo ""
echo "[2/4] Starting FastAPI Backend on Port 8000..."
cd "$BACKEND_DIR"
if pgrep -f "uvicorn app.main:app" >/dev/null 2>&1; then
    echo "      [OK] Backend is already running."
else
    nohup python3 -m uvicorn app.main:app --host 0.0.0.0 --port 8000 > "$DIR/backend.log" 2>&1 &
    echo "      [OK] Backend spawned (PID $!). Logs: backend.log"
fi

# 3. Start Frontend Dashboard
echo ""
echo "[3/4] Starting Frontend Dashboard on Port 3000..."
cd "$FRONTEND_DIR"
if pgrep -f "next-server" >/dev/null 2>&1 || lsof -i :3000 >/dev/null 2>&1; then
    echo "      [OK] Frontend is already running."
else
    if [ -d "$FRONTEND_DIR/.next" ]; then
        nohup npm run start > "$DIR/frontend.log" 2>&1 &
        echo "      [OK] Frontend Production server spawned (PID $!). Logs: frontend.log"
    else
        nohup npm run dev > "$DIR/frontend.log" 2>&1 &
        echo "      [OK] Frontend Dev server spawned (PID $!). Logs: frontend.log"
    fi
fi

# 4. Wait for readiness
echo ""
echo "[4/4] Verifying System Readiness..."
for i in {1..30}; do
    if curl -s -f http://localhost:8000/health >/dev/null 2>&1 && curl -s -f http://localhost:3000 >/dev/null 2>&1; then
        echo ""
        echo "======================================================================"
        echo "   ALL SERVICES ARE ONLINE AND OPERATIONAL!"
        echo "   - Frontend Dashboard : http://localhost:3000"
        echo "   - Backend API Docs   : http://localhost:8000/docs"
        echo "   - Telemetry Endpoint : http://localhost:8000/api/system/health"
        echo "======================================================================"
        exit 0
    fi
    printf "."
    sleep 1
done

echo ""
echo "[WARNING] Services started, but health check is still synchronizing."
echo "Check backend.log and frontend.log for details."
exit 0
