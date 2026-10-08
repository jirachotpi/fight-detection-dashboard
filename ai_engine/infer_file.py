"""
infer_file.py — รัน fight detection บน video file (สำหรับ Test Video upload)
"""
import sys

def _get_int_max_str_digits() -> int:
    return 4300

def _set_int_max_str_digits(maxdigits: int) -> None:
    pass

if not hasattr(sys, 'get_int_max_str_digits'):
    sys.get_int_max_str_digits = _get_int_max_str_digits

if not hasattr(sys, 'set_int_max_str_digits'):
    sys.set_int_max_str_digits = _set_int_max_str_digits

import argparse
import json
import os

os.environ["TF_CPP_MIN_LOG_LEVEL"] = "3"
os.environ["TF_ENABLE_ONEDNN_OPTS"] = "0"

import cv2
import numpy as np
from collections import deque

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--video", required=True)
    parser.add_argument("--model", required=True)
    parser.add_argument("--threshold", type=float, default=0.5)
    parser.add_argument("--frame-stride", type=int, default=2, help="Skip frames for speed optimization")
    parser.add_argument("--output-json", action="store_true")
    parser.add_argument("--output-video", default=None)
    args = parser.parse_args()

    if not os.path.exists(args.video):
        print(json.dumps({"error": f"Video not found: {args.video}"}))
        sys.exit(1)

    if not os.path.exists(args.model):
        print(json.dumps({"error": f"Model not found: {args.model}"}))
        sys.exit(1)

    # Setup
    from camera_source import CameraSource
    from detector import FightDetectionEngine

    engine = FightDetectionEngine(
        camera_id="test",
        model_path=args.model,
        yolo_model_path=os.getenv("YOLO_MODEL_PATH", os.path.join(os.path.dirname(os.path.abspath(__file__)), "models", "yolo11n-pose.pt")),
        conf_threshold=args.threshold,
        api_url="",  # ไม่ส่ง event
        api_key="",
    )

    source = CameraSource("file", args.video, "test")
    cap = cv2.VideoCapture(args.video)
    fps = cap.get(cv2.CAP_PROP_FPS) or 30
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    cap.release()

    # Process
    detections = []
    frame_idx = 0

    writer = None
    if args.output_video:
        temp_cap = cv2.VideoCapture(args.video)
        w = int(temp_cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        h = int(temp_cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        temp_cap.release()
        fourcc = cv2.VideoWriter_fourcc(*"mp4v")
        writer = cv2.VideoWriter(args.output_video, fourcc, fps, (w, h))

    for frame in source.frames(max_reconnect=0):
        frame_idx += 1

        # H-09 Fix: Track ทุกเฟรมเพื่อให้ physics features (velocity, acceleration) ถูกต้อง
        # แต่ Predict เฉพาะทุก N เฟรม เพื่อลดภาระ GPU
        fight_events = engine.process_frame(frame)

        # บันทึกผลเฉพาะทุก stride เฟรม (ลดภาระการ predict ซ้ำ)
        if args.frame_stride > 1 and (frame_idx % args.frame_stride != 0):
            if writer:
                writer.write(frame)
            continue

        if fight_events:
            time_sec = frame_idx / fps
            for ev in fight_events:
                detections.append({
                    "frame": frame_idx,
                    "time_seconds": round(time_sec, 2),
                    "time_label": f"{int(time_sec//60):02d}:{int(time_sec%60):02d}",
                    **ev
                })

        if writer:
            annotated = engine.annotate_frame(frame, fight_events)
            writer.write(annotated)

    if writer:
        writer.release()

    result = {
        "total_frames": frame_idx,
        "total_fights": len(detections),
        "fps": fps,
        "duration_seconds": round(frame_idx / fps, 2),
        "detections": detections,
        "output_video": args.output_video
    }

    if args.output_json:
        print(json.dumps(result, ensure_ascii=False))
    else:
        print(f"[RESULT] Processed {frame_idx} frames, found {len(detections)} fight events")
        for d in detections:
            print(f"  [{d['time_label']}] FIGHT! confidence={d['confidence']:.1%}")

if __name__ == "__main__":
    main()
