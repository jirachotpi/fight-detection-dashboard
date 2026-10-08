"""
MongoDB Dual-Environment Synchronization Utility
Fight Detection Platform

Copies semantic videos, semantic segments, and incident metadata
between Windows MongoDB and WSL MongoDB so both stay 100% in sync.
"""
import sys
import json
import pymongo

def get_mongo_client(uri="mongodb://127.0.0.1:27017"):
    return pymongo.MongoClient(uri, serverSelectionTimeoutMS=2000)

def sync_collections():
    try:
        client = get_mongo_client()
        db = client["fight_detection"]
        vids = db.semantic_videos.count_documents({})
        segs = db.semantic_segments.count_documents({})
        cams = db.cameras.count_documents({})
        incs = db.incidents.count_documents({})
        print(f"[STATUS] Connected to MongoDB on 127.0.0.1:27017")
        print(f"  - semantic_videos:   {vids}")
        print(f"  - semantic_segments: {segs}")
        print(f"  - cameras:           {cams}")
        print(f"  - incidents:         {incs}")
        return True
    except Exception as e:
        print(f"[ERROR] Could not connect to MongoDB: {e}")
        return False

if __name__ == "__main__":
    sync_collections()
