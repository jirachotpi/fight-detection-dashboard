#!/usr/bin/env bash
# ======================================================================
# Fight Detection Platform - Docker Compose Launcher (Linux / WSL)
# ======================================================================

set -e

DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"
cd "$DIR"

echo "======================================================================"
echo "   FIGHT DETECTION PLATFORM - DOCKER COMPOSE LAUNCHER"
echo "======================================================================"

COMPOSE_CMD="docker compose -f docker-compose.yml"

if command -v nvidia-smi >/dev/null 2>&1 && [ -f "$DIR/docker-compose.gpu.yml" ]; then
    echo "[INFO] NVIDIA GPU detected. Attempting GPU accelerated container..."
    COMPOSE_CMD="docker compose -f docker-compose.yml -f docker-compose.gpu.yml"
fi

echo "Running: $COMPOSE_CMD up -d --build"
if ! $COMPOSE_CMD up -d --build; then
    echo "[WARNING] GPU mode failed or toolkit not present. Falling back to CPU..."
    docker compose -f docker-compose.yml up -d --build
fi

echo ""
echo "======================================================================"
echo "   CONTAINERS ARE RUNNING!"
echo "   - Frontend : http://localhost:3000"
echo "   - Backend  : http://localhost:8000/docs"
echo "======================================================================"
