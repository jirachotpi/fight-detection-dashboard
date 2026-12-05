#!/usr/bin/env bash
# ======================================================================
# Fight Detection Platform - Stop All Services (Linux / WSL)
# ======================================================================

echo "Stopping Fight Detection Platform services..."

# Kill Uvicorn / Python backend
pkill -9 -f "uvicorn app.main:app" >/dev/null 2>&1 || true

# Kill Next.js frontend
pkill -9 -f "next-server" >/dev/null 2>&1 || true
fuser -k 3000/tcp >/dev/null 2>&1 || true
fuser -k 8000/tcp >/dev/null 2>&1 || true

echo "[OK] All backend and frontend services stopped cleanly."
