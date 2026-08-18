#!/bin/bash
# Ensure MongoDB is running
sudo service mongod start > /dev/null 2>&1 || service mongod start > /dev/null 2>&1

cd /mnt/d/fight_detection_dashboard/backend
source venv_wsl/bin/activate
echo "=========================================="
echo " Starting Fight Detection API (GPU Mode)"
echo " TensorFlow + NVIDIA GeForce RTX 5060"
echo "=========================================="
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
