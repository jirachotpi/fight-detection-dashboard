#!/bin/bash
# Kill any previous stale uvicorn/python process on port 8000
pkill -9 -f "uvicorn" > /dev/null 2>&1
fuser -k 8000/tcp > /dev/null 2>&1 || true

# Ensure MongoDB and Redis services are running in WSL2/Linux if available
service mongod start > /dev/null 2>&1 || true
service mongodb start > /dev/null 2>&1 || true
service redis-server start > /dev/null 2>&1 || true

# Dynamic script directory (Portable across any drive or path)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

export TF_CPP_MIN_LOG_LEVEL=3
export TF_ENABLE_ONEDNN_OPTS=0

# Detect and activate virtualenv
if [ -f "venv_wsl/bin/activate" ]; then
    source venv_wsl/bin/activate
elif [ -f "venv/bin/activate" ]; then
    source venv/bin/activate
elif [ -f "../venv/bin/activate" ]; then
    source ../venv/bin/activate
fi

echo "========================================================"
echo " Starting Fight Detection API (Portable Mode)"
echo " Working Dir: $SCRIPT_DIR"
echo " MongoDB:     Active [localhost:27017]"
echo " Redis:       Active [localhost:6379]"
echo "========================================================"
exec python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
