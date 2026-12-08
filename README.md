<div align="center">

# Real-Time CCTV Fight Detection Platform — Hybrid Edge-Cloud Dashboard

**Three-Tier Edge-Cloud Surveillance System with YOLO11-Pose, 2-Layer BiGRU, FastAPI, Redis, MongoDB & Next.js 16**

[![English](https://img.shields.io/badge/README-English-blue?style=for-the-badge)](README.md)
[![ภาษาไทย](https://img.shields.io/badge/README-ภาษาไทย-orange?style=for-the-badge)](README.th.md)
[![Live UI Demo](https://img.shields.io/badge/Live_Interactive_Demo-Vercel-ef4444?style=for-the-badge&logo=vercel)](https://fight-detection-dashboard.vercel.app/)
[![ML Pipeline Repo](https://img.shields.io/badge/ML_%26_Research_Pipeline-YOLO11_%2B_BiGRU-8b5cf6?style=for-the-badge&logo=github)](https://github.com/jirachotpi/fight-detection-ml-pipeline)

![Next.js](https://img.shields.io/badge/Next.js_16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React_19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?logo=mongodb&logoColor=white)
![Redis](https://img.shields.io/badge/Redis_Pub/Sub-DC382D?logo=redis&logoColor=white)
![Cloudflare](https://img.shields.io/badge/Cloudflare_Zero--Trust-F38020?logo=cloudflare&logoColor=white)

<br />
<br />

<img src="docs/assets/live_demo.gif" alt="Real-Time Fight Detection Dashboard Live Demo" width="95%" />
<p><em>Live Edge GPU inference in action: real-time 17-keypoint tracking → instant threat alert banner & snapshot capture → forensic MP4 evidence playback.</em></p>

</div>

---

## Executive Summary

A production-grade **real-time CCTV violence detection and forensic management platform** built on a **Three-Tier Hybrid Edge-Cloud Architecture**:

1. **Tier 1 — Edge AI Computing Layer:** Processes live RTSP/HTTP/USB camera streams locally on edge hardware (**AMD Ryzen 5 5600 + NVIDIA GeForce RTX 5060 8 GB GDDR7**) using **YOLO11-Pose** (17 COCO keypoints), **ByteTrack**, **9 Physics Interaction Features** (`0.077 ms/pair`), and **2-Layer BiGRU + Moving Average ($W=7$)** (`1.5 ms` GPU inference, **46–100+ FPS** throughput, **96.79% Accuracy**, **0.8702 Fight F1** on 86,025 test windows with per-pair causal smoothing, **0.9807 AUC-ROC**). Preserves **Privacy by Design** with an in-memory rolling buffer that automatically encodes **~9 s H.264 MP4 evidence clips** (5 s before the alert + 4 s after it) on-premise.
2. **Tier 2 — Cloudflare Zero-Trust Secure Tunnel:** Establishes an outbound encrypted QUIC / HTTP/2 tunnel (`cloudflared`) with **no router port forwarding** and **no static public IP** (≤ 45 ms RTT).
3. **Tier 3 — Cloud Backend & Monitoring Dashboard:** Asynchronous **FastAPI** service, **Redis Pub/Sub** event broker (≤ 25 ms WebSocket alert delivery), **MongoDB** incident archive (segregating Live CCTV vs. Test Lab logs), **Multimodal Multilingual CLIP** (`clip-ViT-B-32-multilingual-v1`) natural-language video search, and a responsive **Next.js 16 + React 19 + Tailwind CSS** operational dashboard.

> **Interactive UI Demo:** [**https://fight-detection-dashboard.vercel.app/**](https://fight-detection-dashboard.vercel.app/)  
> **Deep Learning Research & 5-Axis Ablation Study:** [**fight-detection-ml-pipeline**](https://github.com/jirachotpi/fight-detection-ml-pipeline)

---

## Application Routes & Operational Modules

| Route | Module | Core Responsibilities | Access Role |
| :--- | :--- | :--- | :---: |
| `/` | **Landing Portal** | System health overview, active model metrics, TH/EN language & Dark/Light theme switchers | Public |
| `/login` | **Authentication** | JWT Bearer authentication & Role-Based Access Control (Admin / Viewer) | Public |
| `/dashboard` | **Live CCTV Monitoring** | Multi-camera matrix grid, real-time 17-keypoint & bounding box overlay, WebSocket siren alerts | Admin / Viewer |
| `/cameras` | **Camera Management** | Register/edit RTSP, HTTP MJPEG, 1-click DirectShow USB webcams & per-camera thresholds | Admin |
| `/incidents` | **Incident Archive** | Segregated Live CCTV vs. Test Lab history, timestamp/camera filters & snapshot cards | Admin / Viewer |
| `/incidents/[id]` | **Forensic Video Player** | ~9 s H.264 MP4 evidence playback, Track ID snapshot inspection & officer audit verification form | Admin / Viewer |
| `/search` | **Semantic Video Search** | Thai/English natural-language video retrieval via `clip-ViT-B-32-multilingual-v1` + 15s clip export | Admin / Viewer |
| `/test` | **AI Video Test Lab** | Drag-and-drop video & live webcam testing with isolated alerts and automatic snapshot gallery | Admin / Viewer |
| `/settings` | **System & AI Registry** | Hot-swappable AI model registry, hardware telemetry, sensitivity tuning & SMTP email alerts | Admin |

---

## Web Interface Showcase (English UI)

### 1. Live Multi-Camera Surveillance Dashboard (`/dashboard`)
<div align="center">
  <img src="docs/assets/en/web_dashboard_live.png" alt="Live CCTV Grid Dashboard (English UI)" width="92%" />
</div>

### 2. Forensic Incident Audit & Evidence Verification (`/incidents/[id]`)
<div align="center">
  <img src="docs/assets/en/web_incident_detail.png" alt="Incident Forensics Detail Page (English UI)" width="92%" />
</div>

### 3. Natural-Language Semantic Video Search (`/search`)
<div align="center">
  <img src="docs/assets/en/web_semantic_search.png" alt="Multilingual CLIP Semantic Video Search (English UI)" width="92%" />
</div>

### 4. Camera Fleet Management & AI Model Hot-Swap Registry (`/cameras` & `/settings`)
<div align="center">
  <img src="docs/assets/en/web_camera_management.png" alt="Camera Management System (English UI)" width="48%" />
  <img src="docs/assets/en/web_model_settings.png" alt="System Settings & AI Model Registry (English UI)" width="48%" />
</div>

---

## Repository Structure

```text
fight-detection-dashboard/
├── ai_engine/                  # Edge AI Worker (YOLO11-Pose + ByteTrack + 2-Layer BiGRU + Rolling Buffer)
├── backend/                    # FastAPI REST API, WebSocket, Redis Pub/Sub, MongoDB & Multilingual CLIP
├── frontend/                   # Next.js 16 + React 19 + TypeScript + Tailwind CSS Web Dashboard
├── docs/assets/                # Web UI screenshots
├── docker-compose.yml          # Containerized stack deployment (MongoDB, Redis, Backend, Frontend)
├── docker-compose.gpu.yml      # NVIDIA GPU acceleration override
├── .env.example                # Sanitized environment configuration template
├── docs/archive/               # Older design notes (outdated, kept for reference)
├── EVENT_CLIPPING_AND_EXPORT_GUIDE.md # Evidence clip recording & export
├── README.md                   # English documentation
└── README.th.md                # Thai documentation
```

---

## Quick Start

### Option A: Full-Stack Deployment (Docker Compose)

```bash
# 1. Clone the repository
git clone https://github.com/jirachotpi/fight-detection-dashboard.git
cd fight-detection-dashboard

# 2. Configure environment variables
cp .env.example .env
#    Then edit .env and fill in the required secrets:
#    JWT_SECRET, AI_ENGINE_API_KEY (= AI_API_KEY) and ADMIN_PASSWORD.
#    Generate a random value with:
#    python -c "import secrets; print(secrets.token_urlsafe(48))"

# 3. Start Redis, MongoDB, FastAPI Backend & Next.js Frontend
docker compose up -d --build
```

* Sign in as **`admin`** with the `ADMIN_PASSWORD` you set (if left empty, a random password is printed once in the backend log). Change it later under **Settings → Change Password**.
* Every API route except login, `/health` and `/api/public-stats` requires a signed-in user; deleting data, uploading models and opening camera URLs directly require the `admin` role.
* Web Dashboard: **`http://localhost:3000`**
* FastAPI OpenAPI Docs: **`http://localhost:8000/docs`**

### Option B: Standalone Interactive UI Demo (`NEXT_PUBLIC_DEMO_MODE`)

```bash
cd frontend
npm install
NEXT_PUBLIC_DEMO_MODE=true npm run dev
```

---

## Author & Copyright

**Jirachot Pimpalia**  
- GitHub: [@jirachotpi](https://github.com/jirachotpi)
- Live Interactive Demo: [fight-detection-dashboard.vercel.app](https://fight-detection-dashboard.vercel.app/)
- Companion ML & Research Repo: [fight-detection-ml-pipeline](https://github.com/jirachotpi/fight-detection-ml-pipeline)

> **Copyright © 2026 Jirachot Pimpalia.** The source code is released under the [MIT License](LICENSE).
>
> The MIT License covers the code only:
> * **Model weights** (`ai_engine/models/fight_detection_final_BiGRU_BEST_NOW2_gpu.pt`) were trained on research datasets (UBI-Fights, CCTV-Fights, RWF-2000, Kranok-NV) whose terms mostly allow research use only. Use the weights for research and education, and follow each dataset's own license.
> * **YOLO11-Pose** comes from [Ultralytics](https://github.com/ultralytics/ultralytics), licensed under AGPL-3.0. Software that runs it must also meet the AGPL-3.0 terms (or an Ultralytics Enterprise license).
> * **Demo videos** in `frontend/public/videos/demo/` are not covered by the MIT License.
