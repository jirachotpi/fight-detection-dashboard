#!/usr/bin/env bash
DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"
cd "$DIR"
echo "Stopping Docker containers..."
docker compose down
echo "[OK] Docker containers stopped."
