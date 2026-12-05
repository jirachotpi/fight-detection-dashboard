"""
Inference service สำหรับรัน fight detection บน video file ที่อัปโหลด
(ใช้สำหรับหน้า Test Video)
"""
import asyncio
import subprocess
import sys
import os
import json
import logging
from app.core.database import get_db

logger = logging.getLogger(__name__)


async def run_inference_on_file(video_path: str, model_id: str = None, threshold: float = 0.5) -> dict:
    """
    รัน AI inference บน video file (เรียก ai_engine ผ่าน subprocess)
    Returns: dict with detection results
    """
    db = get_db()
    model_doc = None

    if model_id:
        from bson import ObjectId
        query = {"_id": model_id}
        if ObjectId.is_valid(model_id):
            query = {"$or": [{"_id": ObjectId(model_id)}, {"_id": model_id}]}
        model_doc = await db.ai_models.find_one(query)

    if not model_doc:
        model_doc = await db.ai_models.find_one({"is_active": True})

    ai_engine_dir = os.path.abspath(
        os.path.join(os.path.dirname(__file__), "..", "..", "..", "ai_engine")
    )
    model_path = os.path.join(ai_engine_dir, "models", "fight_detection_final_BiGRU_BEST_NOW2_gpu.pt")
    if model_doc and model_doc.get("filename"):
        filename = model_doc["filename"]
        possible_paths = [
            os.path.join(ai_engine_dir, "models", filename),
            os.path.join("models", filename),
            os.path.join(".", filename)
        ]
        for p in possible_paths:
            if os.path.exists(p):
                model_path = os.path.abspath(p)
                break

    ai_engine_script = os.path.join(
        os.path.dirname(__file__),
        "..", "..", "..", "ai_engine", "infer_file.py"
    )
    ai_engine_script = os.path.abspath(ai_engine_script)

    if not os.path.exists(ai_engine_script):
        return {
            "error": "AI engine not available",
            "message": "กรุณา setup ai_engine ก่อน",
            "detections": [],
            "total_fights": 0
        }

    try:
        result = await asyncio.wait_for(
            asyncio.to_thread(
                subprocess.run,
                [sys.executable, ai_engine_script,
                 "--video", video_path,
                 "--model", model_path,
                 "--threshold", str(threshold),
                 "--frame-stride", "2",
                 "--output-json"],
                capture_output=True, text=True, timeout=600
            ),
            timeout=610
        )
        if result.returncode == 0:
            stdout = result.stdout.strip()
            start_idx = stdout.find("{")
            end_idx = stdout.rfind("}")
            if start_idx != -1 and end_idx != -1:
                return json.loads(stdout[start_idx:end_idx+1])
            return json.loads(stdout)
        else:
            logger.error(f"Inference error: {result.stderr}")
            return {"error": result.stderr, "detections": [], "total_fights": 0}
    except asyncio.TimeoutError:
        return {"error": "Inference timeout (>10 min)", "detections": [], "total_fights": 0}
    except Exception as e:
        logger.error(f"Inference exception: {e}")
        return {"error": str(e), "detections": [], "total_fights": 0}
