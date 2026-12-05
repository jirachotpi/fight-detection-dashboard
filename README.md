<div align="center">

# Real-Time CCTV Fight Detection Platform — Full-Stack Dashboard & Edge AI

**Hybrid Edge-Cloud Surveillance System with YOLO11-Pose, 2-Layer BiGRU, FastAPI, Redis, MongoDB & Next.js**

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
![Docker](https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=white)

</div>

---

## Executive Summary

An end-to-end **production-ready real-time CCTV violence detection platform** designed around a **Three-Tier Hybrid Edge-Cloud Architecture**:

1. **Edge AI Computing Layer:** Runs `YOLO11-Pose + ByteTrack + 9 Physics Interaction Features + 2-Layer BiGRU` locally on edge GPU (**46–100+ FPS**, **97.35% Accuracy**, **0.8914 F1**, **0.9805 AUC-ROC**) with an in-memory rolling frame buffer for automatic **8–10s MP4 forensic evidence clipping**—keeping raw video private on-premise.
2. **Backend API & Event Broker:** Asynchronous **FastAPI** service with **Redis Pub/Sub** real-time alert broadcasting, **MongoDB** incident persistence, **JWT RBAC** authentication, **SMTP email alerts**, and **Multilingual CLIP** natural-language semantic video search.
3. **Interactive Monitoring Dashboard:** Modern **Next.js 16 + React 19 + Tailwind CSS** web interface featuring multi-camera live grid streaming, WebSocket instant siren/banner alerts, forensic evidence player, interactive AI video test laboratory, hot-swappable AI model registry, and full Dark/Light + EN/TH support.

> **Looking for the Deep Learning Research, 5-Axis Ablation Study & Training Code?**  
> See the companion repository: [**fight-detection-ml-pipeline**](https://github.com/jirachotpi/fight-detection-ml-pipeline)

---

## System Architecture & Application Sitemap

<div align="center">
  <img src="docs/assets/architecture_diagram.png" alt="End-to-End System Architecture" width="95%" />
  <p><em>End-to-end hybrid Edge-Cloud architecture: Video Capture → Edge AI Engine → FastAPI & Redis Pub/Sub → Next.js Web Dashboard.</em></p>
</div>

<div align="center">
  <img src="docs/assets/sitemap_visual.png" alt="Application Sitemap & Navigation Flow" width="95%" />
  <p><em>Web application sitemap and user navigation flow across 9 operational routes.</em></p>
</div>

---

## Web Dashboard Showcase

### 1. Live Multi-Camera Surveillance Dashboard (`/dashboard`)
Real-time multi-camera matrix grid with system health telemetry, instant WebSocket threat alerts, audio siren warnings, and live recent incidents table.

<div align="center">
  <img src="docs/assets/web_dashboard_live.png" alt="Live CCTV Grid Dashboard" width="92%" />
</div>

### 2. Interactive AI Video Test Laboratory (`/test`)
Dry-run testing sandbox supporting drag-and-drop video uploads and live USB webcams with real-time **17-keypoint pose skeleton overlay**, threat confidence banner, and automatic snapshot gallery (isolated from live CCTV alerts).

<div align="center">
  <img src="docs/assets/web_video_test.png" alt="Interactive Video Test Laboratory" width="92%" />
</div>

### 3. Forensic Incident Audit & Evidence Player (`/incidents/[id]`)
Detailed incident review page displaying the exact confrontation snapshot with Track IDs, incident metadata, 8–10s auto-clipped MP4 playback, and security officer audit verification form.

<div align="center">
  <img src="docs/assets/web_incident_detail.png" alt="Incident Forensics Detail Page" width="92%" />
</div>

### 4. Camera Management & Hot-Swappable AI Model Registry (`/cameras` & `/settings`)
Manage RTSP IP cameras, HTTP MJPEG streams, USB webcams, and per-camera sensitivity thresholds—plus upload and **hot-swap** active AI models (`.keras` / `.pt`) with zero server downtime.

<div align="center">
  <img src="docs/assets/web_camera_management.png" alt="Camera Management System" width="48%" />
  <img src="docs/assets/web_model_settings.png" alt="AI Engine Registry and Hot-Swap" width="48%" />
</div>

---

## Key Capabilities

| Module | Highlights |
| :--- | :--- |
| **Real-Time AI Engine** | YOLO11-Pose (17 keypoints) + ByteTrack + 9 kinematic interaction features (0.077 ms/pair) + 2-Layer BiGRU + Moving Average ($W=7$) smoothing. |
| **Multi-Protocol Cameras** | Supports **RTSP IP Cameras**, **HTTP MJPEG Streams**, **1-Click Local USB Webcams (DirectShow)**, and **Video Files**. |
| **Auto Evidence Clipping** | In-memory rolling frame buffer automatically encodes **8–10s H.264 MP4 clips** (3s pre-event + fight + 3s post-event) + forensic JPEG snapshot. |
| **Semantic Video Search** | Natural-language video retrieval in **Thai & English** powered by `clip-ViT-B-32-multilingual-v1` + 15s segment export. |
| **AI Model Hot-Swap** | Upload and switch between `.keras` / `.pt` models dynamically from the web UI without restarting workers. |
| **Zero-Trust Remote Access** | Built-in **Cloudflare Tunnel** scripts for encrypted HTTPS remote monitoring with **no port forwarding** and **no static public IP**. |
| **Frontend Demo Mode** | Supports `NEXT_PUBLIC_DEMO_MODE=true` for instant standalone UI deployment on **Vercel** with interactive simulated data. |

---

## Repository Structure

```text
fight-detection-dashboard/
├── ai_engine/                  # Edge AI Inference Worker (YOLO11-Pose + BiGRU + Rolling Buffer)
├── backend/                    # FastAPI REST API, WebSocket, Redis Pub/Sub, MongoDB, CLIP Search
├── frontend/                   # Next.js 16 + React 19 + TypeScript + Tailwind CSS Dashboard
├── docs/assets/                # Architecture diagram, sitemap & web UI screenshots
├── docker-compose.yml          # Full-stack containerized deployment (CPU)
├── docker-compose.gpu.yml      # GPU-accelerated NVIDIA Docker override
├── .env.example                # Environment variable template (no real credentials)
├── SITEMAP.md                  # Detailed route & API specifications
├── SYSTEM_IMPROVEMENTS_AND_USER_GUIDE.md
├── EVENT_CLIPPING_AND_EXPORT_GUIDE.md
├── README.md                   # English documentation (this file)
└── README.th.md                # Thai documentation
```

---

## Quick Start

### Option A: Docker Compose (Recommended for Full Stack)

```bash
# 1. Clone the repository
git clone https://github.com/jirachotpi/fight-detection-dashboard.git
cd fight-detection-dashboard

# 2. Configure environment variables
cp .env.example .env

# 3. Launch all services (MongoDB, Redis, FastAPI Backend, Next.js Frontend)
docker compose up -d --build
# Or with NVIDIA GPU acceleration:
# docker compose -f docker-compose.yml -f docker-compose.gpu.yml up -d --build
```

Access the dashboard at **`http://localhost:3000`** and API docs at **`http://localhost:8000/docs`**.

### Option B: Frontend Standalone UI Preview (Vercel / Local Demo Mode)

```bash
cd frontend
npm install
NEXT_PUBLIC_DEMO_MODE=true npm run dev
```

---

## Author & Copyright

**Jirachot Pimpalia**  
- GitHub: [@jirachotpi](https://github.com/jirachotpi)
- Companion ML & Research Repo: [fight-detection-ml-pipeline](https://github.com/jirachotpi/fight-detection-ml-pipeline)

> **Copyright © 2026 Jirachot Pimpalia. All rights reserved.**  
> This repository is publicly shared strictly for **portfolio showcase, technical evaluation, and academic review purposes**. Unauthorized copying, commercial use, or redistribution without explicit permission is prohibited.
