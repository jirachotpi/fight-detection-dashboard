#!/usr/bin/env bash
# ======================================================================
# Fight Detection Platform - Cloudflare Public Tunnel (Linux / WSL)
# ======================================================================

DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"

echo "======================================================================"
echo "   FIGHT DETECTION PLATFORM - SECURE CLOUDFLARE PUBLIC TUNNEL"
echo "   AI Engine: YOLO11n-Pose + BiGRU v2.0 SOTA (NVIDIA RTX 5060)"
echo "======================================================================"
echo ""

# Check if local dashboard is running
if ! curl -s -f http://localhost:3000 >/dev/null 2>&1; then
    echo "[INFO] Starting local services first..."
    "$DIR/start_production.sh"
    sleep 3
fi

echo "[OK] Local Dashboard is active."
echo ""
echo "[INFO] Starting Cloudflare Tunnel..."
echo "Look for the public HTTPS URL in the logs below (e.g., https://xxxx.trycloudflare.com)"
echo "Press Ctrl+C to stop the tunnel."
echo "======================================================================"
echo ""

if [ -f "$DIR/cloudflared" ]; then
    "$DIR/cloudflared" tunnel --url http://127.0.0.1:3000
elif command -v cloudflared >/dev/null 2>&1; then
    cloudflared tunnel --url http://127.0.0.1:3000
else
    "$DIR/cloudflared.exe" tunnel --url http://127.0.0.1:3000
fi
