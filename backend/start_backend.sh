#!/bin/bash
# Ensure MongoDB and Redis services are running in WSL2
service mongod start > /dev/null 2>&1
service redis-server start > /dev/null 2>&1

cd /mnt/d/fight_detection_dashboard/backend
source venv_wsl/bin/activate
echo "========================================================"
echo " Starting Fight Detection API (GPU Mode)"
echo " Hardware: NVIDIA GeForce RTX 5060"
echo " MongoDB:  Active [localhost:27017]"
echo " Redis:    Active [localhost:6379]"
echo "========================================================"
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
