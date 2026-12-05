import os
import sys
import glob
import logging
import asyncio
import cv2
from datetime import datetime, timezone
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, HTTPException, Query, BackgroundTasks, Depends
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from app.core.database import get_db
from app.core.config import settings
from app.api.auth import get_current_user

logger = logging.getLogger(__name__)
router = APIRouter()

# Ensure project root and ai_engine are in sys.path
PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
AI_ENGINE_DIR = os.path.join(PROJECT_ROOT, "ai_engine")
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)
if AI_ENGINE_DIR not in sys.path:
    sys.path.insert(0, AI_ENGINE_DIR)


_indexing_progress: Dict[str, Dict[str, Any]] = {}


class IndexVideoRequest(BaseModel):
    video_id: str
    step_seconds: Optional[float] = 2.5
    max_duration_seconds: Optional[float] = None


def to_local_path(p: str) -> str:
    if not p:
        return ""
    if os.name == 'posix':
        if p.startswith("D:") or p.startswith("d:"):
            return "/mnt/d" + p[2:].replace("\\", "/")
        elif p.startswith("C:") or p.startswith("c:"):
            return "/mnt/c" + p[2:].replace("\\", "/")
    return p


def _find_video_file_on_disk(video_id: str) -> Optional[tuple[str, str, str]]:
    """
    ค้นหาตำแหน่งจริงของไฟล์วิดีโอบนดิสก์
    คืนค่า (absolute_path, relative_url, filename)
    """
    clean_id = os.path.basename(video_id)
    stem_id, ext = os.path.splitext(clean_id)
    target_stems = [clean_id, stem_id] if stem_id != clean_id else [clean_id]

    search_dirs = [
        (settings.UPLOADS_DIR, "/uploads"),
        (settings.CLIPS_DIR, "/clips"),
        ("/mnt/d/fight_detection_dashboard/backend/uploads", "/uploads"),
        ("/mnt/d/fight_detection_dashboard/backend/clips", "/clips"),
        ("./clips", "/clips"),
        ("./uploads", "/uploads")
    ]

    for d_path, url_prefix in search_dirs:
        abs_dir = os.path.abspath(d_path)
        if not os.path.exists(abs_dir):
            continue

        for st in target_stems:
            candidates = [
                st,
                f"{st}.mp4",
                f"{st}.avi",
                f"{st}.mov",
                f"{st}.mkv"
            ]
            for c in candidates:
                fp = os.path.join(abs_dir, c)
                if os.path.exists(fp):
                    rel_url = f"{url_prefix}/{os.path.basename(fp)}"
                    return fp, rel_url, os.path.basename(fp)

            for fp in glob.glob(os.path.join(abs_dir, f"*{st}*")):
                if os.path.isfile(fp):
                    rel_url = f"{url_prefix}/{os.path.basename(fp)}"
                    return fp, rel_url, os.path.basename(fp)

    return None


@router.get("/videos")
async def list_available_videos():
    """
    แสดงรายการไฟล์วิดีโอทั้งหมดในระบบ พร้อมสถานะว่าได้รับการสร้าง Semantic Index หรือยัง
    """
    db = get_db()
    videos: List[Dict[str, Any]] = []
    seen_paths = set()

    # 1. รวบรวมไฟล์จากโฟลเดอร์ uploads และ clips
    search_dirs = [
        (settings.UPLOADS_DIR, "/uploads"),
        (settings.CLIPS_DIR, "/clips")
    ]

    for d_path, url_prefix in search_dirs:
        abs_dir = os.path.abspath(d_path)
        if not os.path.exists(abs_dir):
            continue

        for ext in ("*.mp4", "*.avi", "*.mov", "*.mkv"):
            for fp in glob.glob(os.path.join(abs_dir, ext)):
                if fp in seen_paths:
                    continue
                seen_paths.add(fp)

                fn = os.path.basename(fp)
                vid_id = os.path.splitext(fn)[0]
                stat = os.stat(fp)
                rel_url = f"{url_prefix}/{fn}"

                # ตรวจสอบว่าใน DB มีการ index ไว้แล้วหรือไม่
                meta = await db.semantic_videos.find_one({"video_id": vid_id})
                seg_count = await db.semantic_segments.count_documents({"video_id": vid_id})

                videos.append({
                    "video_id": vid_id,
                    "filename": fn,
                    "video_path": fp,
                    "video_url": rel_url,
                    "file_size_mb": round(stat.st_size / (1024 * 1024), 2),
                    "is_indexed": seg_count > 0,
                    "total_segments": seg_count,
                    "duration_seconds": meta.get("duration_seconds", 0) if meta else 0,
                    "indexed_at": meta.get("indexed_at") if meta else None,
                    "status": _indexing_progress.get(vid_id, {}).get("status", "idle")
                })

    return videos


def _run_indexing_worker(video_id: str, file_path: str, filename: str, step_seconds: float, max_duration: Optional[float]):
    """Background worker ทำการสกัด Keyframes และสร้าง Index"""
    try:
        from semantic_indexer import VideoSemanticIndexer
        _indexing_progress[video_id] = {
            "status": "indexing",
            "progress_percent": 0.0,
            "message": "กำลังเตรียมโมเดลวิเคราะห์ภาพ..."
        }

        def on_progress(pct: float, msg: str):
            _indexing_progress[video_id]["progress_percent"] = pct
            _indexing_progress[video_id]["message"] = msg

        indexer = VideoSemanticIndexer()
        segments = indexer.index_video(
            video_path=file_path,
            video_id=video_id,
            video_title=filename,
            step_seconds=step_seconds,
            max_duration_seconds=max_duration,
            progress_callback=on_progress
        )

        # บันทึกลง MongoDB (ใช้ pymongo แบบ Synchronous เพื่อความปลอดภัยใน Background Thread)
        def _save_to_db_sync():
            from pymongo import MongoClient
            client = MongoClient(settings.MONGODB_URL, serverSelectionTimeoutMS=5000)
            db_name = getattr(settings, "MONGODB_DB", "fight_detection")
            sync_db = client[db_name]
            try:
                # เคลียร์ segments เก่าของวิดีโอนี้
                sync_db.semantic_segments.delete_many({"video_id": video_id})
                if segments:
                    sync_db.semantic_segments.insert_many(segments)

                # อัปเดตตารางสรุปวิดีโอ
                total_dur = segments[-1]["end_sec"] if segments else 0.0
                sync_db.semantic_videos.update_one(
                    {"video_id": video_id},
                    {"$set": {
                        "video_id": video_id,
                        "filename": filename,
                        "video_path": file_path,
                        "total_segments": len(segments),
                        "duration_seconds": total_dur,
                        "indexed_at": datetime.now(timezone.utc).isoformat()
                    }},
                    upsert=True
                )
            finally:
                client.close()

        _save_to_db_sync()

        _indexing_progress[video_id] = {
            "status": "completed",
            "progress_percent": 100.0,
            "message": f"เสร็จสิ้น! บันทึก {len(segments)} ช่วงเวลาเรียบร้อยแล้ว"
        }
        logger.info(f"Indexing completed for {video_id}: {len(segments)} segments saved.")
    except Exception as e:
        logger.error(f"Indexing failed for {video_id}: {e}", exc_info=True)
        _indexing_progress[video_id] = {
            "status": "error",
            "progress_percent": 0.0,
            "message": str(e)
        }


@router.post("/index")
async def trigger_video_index(req: IndexVideoRequest, background_tasks: BackgroundTasks):
    """
    สั่งให้ระบบเริ่มวิเคราะห์วิดีโอและสร้าง Semantic Index ในเบื้องหลัง (Background Task)
    """
    found = _find_video_file_on_disk(req.video_id)
    if not found:
        raise HTTPException(status_code=404, detail=f"ไม่พบไฟล์วิดีโอสำหรับรหัส: {req.video_id}")

    file_path, rel_url, filename = found

    # รัน worker ใน background
    background_tasks.add_task(
        _run_indexing_worker,
        video_id=req.video_id,
        file_path=file_path,
        filename=filename,
        step_seconds=req.step_seconds or 2.5,
        max_duration=req.max_duration_seconds
    )

    return {
        "ok": True,
        "message": f"เริ่มกระบวนการสกัดและวิเคราะห์วิดีโอ '{filename}' ในเบื้องหลังแล้ว",
        "video_id": req.video_id,
        "filename": filename
    }


@router.get("/progress/{video_id}")
async def get_index_progress(video_id: str):
    """ตรวจสอบความคืบหน้าการวิเคราะห์ของวิดีโอ"""
    status = _indexing_progress.get(video_id, {"status": "idle", "progress_percent": 0.0, "message": "ไม่มีงานกำลังทำ"})
    return status


@router.get("/search")
async def search_semantic_segments(
    q: Optional[str] = Query("", description="คำค้นหาภาษาธรรมชาติ เช่น 'เสื้อแดง', 'เสื้อดำ', 'กางเกงยีนส์', 'วิ่ง', '2 คน'"),
    video_id: Optional[str] = Query(None, description="จำกัดการค้นหาเฉพาะ Video ID นี้"),
    limit: int = Query(50, ge=1, le=500)
):
    """
    สืบค้นวิดีโอเชิงความหมาย (Semantic Video Search)
    ใช้ Multimodal Multilingual CLIP Cosine Similarity ผสาน Keyword Boost พร้อมจัดอันดับคะแนน
    """
    db = get_db()
    query_text = (q or "").strip()

    filter_dict: Dict[str, Any] = {}
    if video_id and video_id.strip():
        filter_dict["video_id"] = video_id.strip()

    if query_text:
        import re
        tokens = [t.strip() for t in query_text.replace(",", " ").split() if t.strip()]
        kw_filter = dict(filter_dict)
        if tokens:
            token_regex = "|".join([re.escape(t) for t in tokens])
            kw_filter["$or"] = [
                {"tags": {"$regex": token_regex, "$options": "i"}},
                {"description": {"$regex": token_regex, "$options": "i"}},
                {"video_title": {"$regex": token_regex, "$options": "i"}}
            ]
        
        cursor = db.semantic_segments.find(kw_filter).limit(limit * 3)
        raw_results = await cursor.to_list(length=limit * 3)

        if len(raw_results) < limit:
            broad_cursor = db.semantic_segments.find(filter_dict).limit(limit * 4)
            broad_results = await broad_cursor.to_list(length=limit * 4)
            existing_ids = set(str(r["_id"]) for r in raw_results)
            for r in broad_results:
                if str(r["_id"]) not in existing_ids:
                    raw_results.append(r)
    else:
        cursor = db.semantic_segments.find(filter_dict).limit(limit * 5)
        raw_results = await cursor.to_list(length=limit * 5)

    if not raw_results:
        return {"query": query_text, "total_matches": 0, "results": []}

    # ถ้าไม่มีคำค้นหา ส่งคืนทุกรายการเรียงตามลำดับเวลา
    if not query_text:
        processed_results = []
        for item in raw_results:
            item["id"] = str(item["_id"])
            item.pop("_id", None)
            item.pop("embedding", None)
            item["match_score"] = 100.0
            fn = item.get("video_title") or f"{item.get('video_id')}.mp4"
            vp = item.get("video_path") or ""
            item["video_url"] = f"/clips/{fn}" if "/clips/" in vp else f"/uploads/{fn}"
            processed_results.append(item)
        processed_results.sort(key=lambda x: (x.get("video_id", ""), x.get("start_sec", 0)))
        return {
            "query": "",
            "total_matches": len(processed_results[:limit]),
            "results": processed_results[:limit]
        }

    # โหลด Multimodal CLIP Engine
    clip_engine = None
    query_emb = None
    try:
        from multimodal_clip_engine import get_clip_engine, MultimodalClipEngine
        clip_engine = get_clip_engine()
        query_emb = clip_engine.encode_text(query_text)
    except Exception as e:
        logger.warning(f"CLIP engine not available for search: {e}")

    tokens_lower = [t.lower() for t in query_text.replace(",", " ").split() if t.strip()]

    # แยกไอเท็มที่มีเวกเตอร์ Embedding
    items_with_emb = [item for item in raw_results if "embedding" in item and item["embedding"]]
    cos_scores_map = {}

    if query_emb is not None and items_with_emb:
        try:
            emb_matrix = [item["embedding"] for item in items_with_emb]
            from multimodal_clip_engine import MultimodalClipEngine
            scores = MultimodalClipEngine.compute_similarity(query_emb, emb_matrix)
            for item, s in zip(items_with_emb, scores):
                cos_scores_map[str(item["_id"])] = float(s)
        except Exception as e:
            logger.warning(f"Error computing CLIP similarity: {e}")

    processed_results = []
    for item in raw_results:
        item_id = str(item["_id"])
        item["id"] = item_id
        item.pop("_id", None)
        item.pop("embedding", None)  # ไม่ส่งเวกเตอร์ 512 มิติขนาดใหญ่กลับไปที่หน้าเว็บ

        desc_lower = (item.get("description") or "").lower()
        tags_lower = [str(tg).lower() for tg in (item.get("tags") or [])]

        # คำนวณ Keyword Match Boost
        kw_score = 0.0
        for tok in tokens_lower:
            if tok in desc_lower:
                kw_score += 0.15
            for tg in tags_lower:
                if tok in tg or tg in tok:
                    kw_score += 0.20

        if item_id in cos_scores_map:
            clip_cos = cos_scores_map[item_id]
            norm_clip = max(0.0, min(1.0, (clip_cos - 0.220) / 0.130))
            final_score = (norm_clip * 0.65) + (min(kw_score, 0.5) * 0.70)
            item["match_score"] = round(min(1.0, final_score) * 100, 1)
        else:
            item["match_score"] = round(min(1.0, kw_score) * 100, 1)

        # เติม video_url ให้สมบูรณ์เสมอ
        fn = item.get("video_title") or f"{item.get('video_id')}.mp4"
        vp = item.get("video_path") or ""
        item["video_url"] = f"/clips/{fn}" if "/clips/" in vp else f"/uploads/{fn}"

        if item["match_score"] >= 20.0 or kw_score >= 0.05 or not query_text:
            processed_results.append(item)

    processed_results.sort(key=lambda x: (-x["match_score"], x.get("start_sec", 0)))
    final_results = processed_results[:limit]

    return {
        "query": query_text,
        "total_matches": len(final_results),
        "results": final_results
    }


@router.get("/segments/{video_id}")
async def get_video_segments(video_id: str):
    """ดึงข้อมูลช่วงเวลาทั้งหมดของวิดีโอนี้เพื่อนำไปแสดงผลบน Timeline Bar"""
    db = get_db()
    clean_id = os.path.splitext(os.path.basename(video_id))[0]
    cursor = db.semantic_segments.find({"$or": [{"video_id": video_id}, {"video_id": clean_id}]}).sort("start_sec", 1)
    items = await cursor.to_list(length=1000)
    for it in items:
        it["id"] = str(it["_id"])
        it.pop("_id", None)
        fn = it.get("video_title") or f"{it.get('video_id')}.mp4"
        vp = it.get("video_path") or ""
        it["video_url"] = f"/clips/{fn}" if "/clips/" in vp else f"/uploads/{fn}"
    return items


@router.delete("/index/{video_id}")
async def delete_video_index(video_id: str, admin: dict = Depends(get_current_user)):
    """ลบข้อมูล Semantic Index ของวิดีโอออกจากฐานข้อมูล"""
    db = get_db()
    clean_id = os.path.splitext(os.path.basename(video_id))[0]
    res1 = await db.semantic_segments.delete_many({"$or": [{"video_id": video_id}, {"video_id": clean_id}]})
    res2 = await db.semantic_videos.delete_one({"$or": [{"video_id": video_id}, {"video_id": clean_id}]})
    _indexing_progress.pop(video_id, None)
    _indexing_progress.pop(clean_id, None)

    return {
        "ok": True,
        "message": f"ลบข้อมูล Index ของวิดีโอ '{video_id}' สำเร็จแล้ว ({res1.deleted_count} รายการ)",
        "deleted_count": res1.deleted_count
    }


@router.get("/export-clip")
async def export_video_clip(
    video_id: str = Query(..., description="ID ของวิดีโอ"),
    start_sec: float = Query(..., ge=0.0, description="วินาทีเริ่มต้น"),
    duration: float = Query(default=15.0, ge=1.0, le=60.0, description="ความยาวคลิป (วินาที)")
):
    """
    ตัดคลิปวิดีโอสั้น (.mp4) เฉพาะช่วงเวลาที่ระบุ เพื่อดาวน์โหลดไปใช้งานเป็นหลักฐานภายนอก
    """
    db = get_db()
    src_video_path = None
    clean_id = os.path.splitext(os.path.basename(video_id))[0]

    # 1. ค้นหา Path ไฟล์วิดีโอต้นฉบับจาก DB
    video_doc = await db.semantic_videos.find_one({"$or": [{"video_id": video_id}, {"video_id": clean_id}]})
    if video_doc and video_doc.get("video_path"):
        raw_p = to_local_path(video_doc["video_path"])
        if os.path.exists(raw_p):
            src_video_path = raw_p

    # 2. ค้นหาไฟล์จริงบนดิสก์ทั้ง uploads และ clips
    if not src_video_path or not os.path.exists(src_video_path):
        found = _find_video_file_on_disk(video_id)
        if found:
            src_video_path = found[0]

    if not src_video_path or not os.path.exists(src_video_path):
        raise HTTPException(status_code=404, detail=f"ไม่พบไฟล์วิดีโอสำหรับ video_id '{video_id}' บนเซิร์ฟเวอร์")

    os.makedirs(settings.CLIPS_DIR, exist_ok=True)
    out_filename = f"clip_{clean_id}_{int(start_sec)}s_{int(duration)}s.mp4"
    out_path = os.path.join(settings.CLIPS_DIR, out_filename)

    # 2. ตรวจสอบว่ามีไฟล์แคชที่ตัดไว้แล้วหรือไม่
    if not (os.path.exists(out_path) and os.path.getsize(out_path) > 1000):
        def _slice_video():
            cap = cv2.VideoCapture(src_video_path)
            if not cap.isOpened():
                raise ValueError(f"Cannot open video: {src_video_path}")

            fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
            width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 640)
            height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 360)
            total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)

            start_frame = int(start_sec * fps)
            num_frames = int(duration * fps)

            if start_frame >= total_frames and total_frames > 0:
                start_frame = max(0, total_frames - num_frames)

            cap.set(cv2.CAP_PROP_POS_FRAMES, start_frame)

            fourcc = cv2.VideoWriter_fourcc(*'mp4v')
            writer = cv2.VideoWriter(out_path, fourcc, fps, (width, height))

            written = 0
            while written < num_frames:
                ret, frame = cap.read()
                if not ret:
                    break
                writer.write(frame)
                written += 1

            writer.release()
            cap.release()

        try:
            await asyncio.to_thread(_slice_video)
        except Exception as e:
            logger.error(f"Error slicing video clip: {e}")
            raise HTTPException(status_code=500, detail=f"เกิดข้อผิดพลาดในการตัดต่อวิดีโอ: {str(e)}")

    if not os.path.exists(out_path) or os.path.getsize(out_path) == 0:
        raise HTTPException(status_code=500, detail="สร้างไฟล์คลิปวิดีโอไม่สำเร็จ")

    return FileResponse(
        path=out_path,
        media_type="video/mp4",
        filename=out_filename,
        headers={"Content-Disposition": f'attachment; filename="{out_filename}"'}
    )

