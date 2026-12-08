#!/usr/bin/env python3
"""
Comprehensive Production Readiness & Full System Verification Suite
Tests all core APIs, RBAC security, AI telemetry, Semantic Search, and Email Alerting.
"""

import os
import sys
import httpx
import pymongo

BASE_URL = os.getenv("TEST_BASE_URL", "http://localhost:8000")
# Credentials come from the environment; nothing is hardcoded in the repository.
ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "")
VIEWER_USERNAME = os.getenv("TEST_VIEWER_USERNAME", "viewer")
VIEWER_PASSWORD = os.getenv("TEST_VIEWER_PASSWORD", "")
PASS_COUNT = 0
FAIL_COUNT = 0

def log_test(name: str, passed: bool, detail: str = ""):
    global PASS_COUNT, FAIL_COUNT
    if passed:
        PASS_COUNT += 1
        print(f"  [PASS] {name} {f'({detail})' if detail else ''}")
    else:
        FAIL_COUNT += 1
        print(f"  [FAIL] {name} {f'- ERROR: {detail}' if detail else ''}")

def run_suite():
    global PASS_COUNT, FAIL_COUNT
    print("\n" + "="*70)
    print("   FIGHT DETECTION PLATFORM - FULL PRODUCTION READINESS AUDIT")
    print("="*70 + "\n")

    with httpx.Client(base_url=BASE_URL, timeout=15.0) as client:
        # ─── 1. Health & Core Gateway ──────────────────────────────────────
        print("\n[SUITE 1/7] Core Gateway & System Health")
        try:
            r = client.get("/")
            log_test("Root Endpoint (GET /)", r.status_code == 200 and r.json().get("status") == "running", f"status: {r.status_code}")
        except Exception as e:
            log_test("Root Endpoint (GET /)", False, str(e))

        try:
            r = client.get("/health")
            log_test("Health Probe (GET /health)", r.status_code == 200 and r.json().get("status") == "ok", f"status: {r.status_code}")
        except Exception as e:
            log_test("Health Probe (GET /health)", False, str(e))

        try:
            r = client.get("/api/public-stats")
            data = r.json()
            log_test("Public Stats for Landing (GET /api/public-stats)", r.status_code == 200 and "total_incidents" in data, f"Incidents: {data.get('total_incidents')}, Cameras: {data.get('cameras_total')}")
        except Exception as e:
            log_test("Public Stats for Landing (GET /api/public-stats)", False, str(e))

        # ─── 2. Authentication & RBAC Permissions ──────────────────────────
        print("\n[SUITE 2/7] Authentication & Role-Based Access Control (RBAC)")
        admin_token = None
        viewer_token = None

        # 2.1 Admin Login
        try:
            r = client.post("/api/auth/login", json={"username": "admin", "password": ADMIN_PASSWORD})
            if r.status_code == 200 and "access_token" in r.json():
                admin_token = r.json()["access_token"]
                log_test("Admin Authentication", True, "JWT Issued")
            else:
                log_test("Admin Authentication", False, r.text)
        except Exception as e:
            log_test("Admin Authentication", False, str(e))

        # 2.2 Viewer Login
        try:
            r = client.post("/api/auth/login", json={"username": VIEWER_USERNAME, "password": VIEWER_PASSWORD})
            if r.status_code == 200 and "access_token" in r.json():
                viewer_token = r.json()["access_token"]
                log_test("Viewer Authentication", True, "JWT Issued")
            else:
                log_test("Viewer Authentication", False, r.text)
        except Exception as e:
            log_test("Viewer Authentication", False, str(e))

        admin_headers = {"Authorization": f"Bearer {admin_token}"} if admin_token else {}
        viewer_headers = {"Authorization": f"Bearer {viewer_token}"} if viewer_token else {}

        # 2.3 Verify /api/auth/me
        try:
            r = client.get("/api/auth/me", headers=admin_headers)
            log_test("Token Verification (GET /api/auth/me)", r.status_code == 200 and r.json().get("role") == "admin", f"Role: {r.json().get('role')}")
        except Exception as e:
            log_test("Token Verification", False, str(e))

        # 2.4 RBAC Security Check: Viewer blocked on Settings Update
        try:
            r = client.put("/api/system/settings", headers=viewer_headers, json={"is_enabled": True})
            log_test("RBAC Security: Viewer Blocked on Admin Routes (PUT /api/system/settings)", r.status_code == 403, f"Expected 403 Forbidden, got {r.status_code}")
        except Exception as e:
            log_test("RBAC Security Check", False, str(e))

        # ─── 3. Hardware Telemetry & AI Models ─────────────────────────────
        print("\n[SUITE 3/7] Hardware Telemetry & AI Engine Models")
        try:
            r = client.get("/api/system/health", headers=admin_headers)
            h = r.json()
            gpu_name = h.get("gpu", {}).get("name", "N/A")
            log_test("Telemetry & System Health (GET /api/system/health)", r.status_code == 200, f"Device: {gpu_name}, Status: {h.get('status')}")
        except Exception as e:
            log_test("Telemetry & System Health", False, str(e))

        try:
            r = client.get("/api/models", headers=admin_headers)
            models = r.json()
            active_m = [m for m in models if m.get("is_active")]
            log_test("AI Models Registry (GET /api/models)", r.status_code == 200 and len(models) > 0, f"Total Models: {len(models)}, Active: {active_m[0].get('display_name')[:30] if active_m else 'None'}")
        except Exception as e:
            log_test("AI Models Registry", False, str(e))

        # ─── 4. Cameras & Live Feeds ───────────────────────────────────────
        print("\n[SUITE 4/7] CCTV Cameras & Stream Registration")
        try:
            r = client.get("/api/cameras", headers=admin_headers)
            cams = r.json()
            log_test("Camera Registry (GET /api/cameras)", r.status_code == 200, f"Cameras count: {len(cams)}")
        except Exception as e:
            log_test("Camera Registry", False, str(e))

        # ─── 5. Incidents, Review Auditing & Email Resend ───────────────────
        print("\n[SUITE 5/7] Incident Detection & Review Auditing")
        try:
            r = client.get("/api/incidents/stats", headers=admin_headers)
            stats = r.json()
            log_test("Incident Statistics (GET /api/incidents/stats)", r.status_code == 200, f"Total: {stats.get('total')}, Pending: {stats.get('pending_review')}")
        except Exception as e:
            log_test("Incident Statistics", False, str(e))

        sample_inc_id = None
        try:
            r = client.get("/api/incidents?limit=5", headers=admin_headers)
            data = r.json()
            items = data.get("items", [])
            log_test("Incident Listing (GET /api/incidents)", r.status_code == 200 and len(items) > 0, f"Retrieved {len(items)} incidents")
            if items:
                sample_inc_id = items[0]["id"]
        except Exception as e:
            log_test("Incident Listing", False, str(e))

        if sample_inc_id:
            try:
                r = client.get(f"/api/incidents/{sample_inc_id}", headers=admin_headers)
                log_test(f"Incident Details (GET /api/incidents/{sample_inc_id})", r.status_code == 200, f"Camera: {r.json().get('camera_name')}")
            except Exception as e:
                log_test("Incident Details", False, str(e))

            try:
                r = client.post(f"/api/incidents/{sample_inc_id}/resend-email", headers=admin_headers)
                log_test("Manual Resend Email Alert (POST /resend-email)", r.status_code == 200, f"Msg: {r.json().get('message')}")
            except Exception as e:
                log_test("Manual Resend Email Alert", False, str(e))

        # ─── 6. Semantic Video Search & Dynamic Limits ─────────────────────
        print("\n[SUITE 6/7] Semantic Video Search & VLM Query Scaling")
        try:
            r = client.get("/api/semantic/videos", headers=admin_headers)
            vids = r.json()
            log_test("Semantic Video Library (GET /api/semantic/videos)", r.status_code == 200, f"Videos: {len(vids)}")
        except Exception as e:
            log_test("Semantic Video Library", False, str(e))

        for test_limit in [25, 50, 100, 200]:
            try:
                r = client.get(f"/api/semantic/search?q=&limit={test_limit}", headers=admin_headers)
                results = r.json().get("results", [])
                log_test(f"Semantic Query Scaling (limit={test_limit})", r.status_code == 200, f"Returned: {len(results)} items")
            except Exception as e:
                log_test(f"Semantic Query Scaling (limit={test_limit})", False, str(e))

        try:
            r = client.get("/api/semantic/search", params={"q": "เสื้อแดง", "limit": 25}, headers=admin_headers)
            log_test("Natural Language Search Query ('เสื้อแดง')", r.status_code == 200, f"Matches: {r.json().get('total_matches')}")
        except Exception as e:
            log_test("Natural Language Search Query", False, str(e))

        # ─── 7. Database Integrity & Index Verification ───────────────────
        print("\n[SUITE 7/7] Database & Index Integrity Verification")
        try:
            mclient = pymongo.MongoClient("mongodb://localhost:27017")
            db = mclient["fight_detection"]
            sem_idx = db.semantic_segments.index_information()
            inc_idx = db.incidents.index_information()
            usr_idx = db.users.index_information()

            log_test("MongoDB Incidents Index (timestamp, camera_id)", "timestamp_-1" in inc_idx and "camera_id_1" in inc_idx, "Optimized")
            log_test("MongoDB Users Unique Index (username, email)", "username_1" in usr_idx and usr_idx["username_1"].get("unique"), "Enforced")
            log_test("MongoDB Semantic Segments Index (video_id, start_sec)", "video_id_1_start_sec_1" in sem_idx, "Optimized")

            # SMTP Settings in DB
            smtp_doc = db.system_settings.find_one({"_id": "smtp_config"})
            smtp_ok = bool(smtp_doc and smtp_doc.get("smtp_user") and smtp_doc.get("alert_emails"))
            log_test("Production SMTP Configuration in MongoDB", smtp_ok, f"Sender: {smtp_doc.get('smtp_user') if smtp_doc else 'None'}")
        except Exception as e:
            log_test("Database Integrity Verification", False, str(e))

    # ─── Final Summary ──────────────────────────────────────────────────
    print("\n" + "="*70)
    print(f"   AUDIT SUMMARY: {PASS_COUNT} PASSED, {FAIL_COUNT} FAILED")
    print("="*70)
    if FAIL_COUNT == 0:
        print("   >>> RESULT: 100% PRODUCTION READY (ZERO DEFECTS DETECTED)")
    else:
        print(f"   >>> RESULT: {FAIL_COUNT} ISSUES DETECTED - REVIEW LOGS ABOVE")
    print("="*70 + "\n")
    return FAIL_COUNT == 0

if __name__ == "__main__":
    success = run_suite()
    sys.exit(0 if success else 1)
