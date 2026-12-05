@echo off
title Fight Detection Platform - Stop Docker Containers
cls
echo Stopping and removing Fight Detection Docker containers...
docker compose down
echo [OK] All containers stopped.
ping 127.0.0.1 -n 2 >nul
