#!/bin/bash
# Kill any previous stale uvicorn/python process on port 8000
pkill -9 -f "uvicorn" > /dev/null 2>&1
fuser -k 8000/tcp > /dev/null 2>&1 || true

# Ensure MongoDB and Redis services are running in WSL2
service mongod start > /dev/null 2>&1
service redis-server start > /dev/null 2>&1

cd /mnt/d/fight_detection_dashboard/backend
export TF_CPP_MIN_LOG_LEVEL=3
export TF_ENABLE_ONEDNN_OPTS=0
source venv_wsl/bin/activate
echo "========================================================"
echo " Starting Fight Detection API (GPU Mode)"
echo " Hardware: NVIDIA GeForce RTX 5060"
echo " MongoDB:  Active [localhost:27017]"
echo " Redis:    Active [localhost:6379]"
echo "========================================================"
exec python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
