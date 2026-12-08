<div align="center">

# ระบบแพลตฟอร์มเฝ้าระวังและตรวจจับเหตุการณ์ทะเลาะวิวาทแบบเรียลไทม์ (Hybrid Edge-Cloud Dashboard)

**สถาปัตยกรรมไฮบริด 3 ระดับ ผสาน YOLO11-Pose, 2-Layer BiGRU, FastAPI, Redis, MongoDB และ Next.js 16**

[![English](https://img.shields.io/badge/README-English-blue?style=for-the-badge)](README.md)
[![ภาษาไทย](https://img.shields.io/badge/README-ภาษาไทย-orange?style=for-the-badge)](README.th.md)
[![Live UI Demo](https://img.shields.io/badge/ทดลองเล่นหน้าเว็บ-Live_Demo-ef4444?style=for-the-badge&logo=vercel)](https://fight-detection-dashboard.vercel.app/)
[![ML Pipeline Repo](https://img.shields.io/badge/ไปป์ไลน์วิจัยและเทรนโมเดล-YOLO11_%2B_BiGRU-8b5cf6?style=for-the-badge&logo=github)](https://github.com/jirachotpi/fight-detection-ml-pipeline)

![Next.js](https://img.shields.io/badge/Next.js_16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React_19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?logo=mongodb&logoColor=white)
![Redis](https://img.shields.io/badge/Redis_Pub/Sub-DC382D?logo=redis&logoColor=white)
![Cloudflare](https://img.shields.io/badge/Cloudflare_Zero--Trust-F38020?logo=cloudflare&logoColor=white)

<br />
<br />

<img src="docs/assets/live_demo.gif" alt="ตัวอย่างการทำงานจริงของระบบแดชบอร์ด" width="95%" />
<p><em>ตัวอย่างการตรวจจับสดบน Edge GPU: ติดตามโครงร่าง 17 ข้อต่อแบบเรียลไทม์ → แจ้งเตือนและถ่ายภาพหลักฐานทันที → เปิดเล่นคลิปหลักฐาน MP4 อัตโนมัติ</em></p>

</div>

---

## ภาพรวมระบบ (Executive Summary)

แพลตฟอร์มเฝ้าระวังความปลอดภัยและจัดการพยานหลักฐานวิดีโอแบบเรียลไทม์ ออกแบบตาม **สถาปัตยกรรมระบบแบบไฮบริด 3 ระดับ (Three-Tier Hybrid Edge-Cloud Architecture)**:

1. **ระดับที่ 1 — สถานีประมวลผลปลายทาง (Edge AI Computing Layer):** ประมวลผลสตรีมวิดีโอ RTSP / HTTP / USB Webcam บนเครื่องปลายทาง (**AMD Ryzen 5 5600 + NVIDIA GeForce RTX 5060 8 GB GDDR7**) ด้วย **YOLO11-Pose** (17 ข้อต่อ), **ByteTrack**, **ฟีเจอร์จลนศาสตร์ 9 มิติ** (`0.077 ms/คู่บุคคล`) และ **2-Layer BiGRU + Moving Average ($W=7$)** (ทำนายผล `1.5 ms` บน GPU, ความเร็วรวม **46–100+ FPS**, **Accuracy 96.79%**, **Fight F1 0.8702** บนชุดทดสอบ 86,025 หน้าต่าง โดยเฉลี่ยย้อนหลังภายในคู่บุคคลเดียวกัน, **AUC-ROC 0.9807**) รักษาความเป็นส่วนตัวของข้อมูลด้วยบัฟเฟอร์หมุนเวียนในหน่วยความจำ เพื่อตัดคลิปหลักฐาน **MP4 (H.264) ประมาณ 9 วินาทีอัตโนมัติ** (ก่อนแจ้งเตือน 5 วินาที และหลังแจ้งเตือน 4 วินาที)
2. **ระดับที่ 2 — อุโมงค์สื่อสารความปลอดภัยสูง (Cloudflare Zero-Trust Secure Tunnel):** เชื่อมต่อผ่าน `cloudflared` แบบเข้ารหัส (QUIC / HTTP/2) โดยไม่ต้องเปิดพอร์ตไฟร์วอลล์ (No Port Forwarding) และไม่ต้องใช้ Public Static IP (RTT เฉลี่ย ≤ 45 ms)
3. **ระดับที่ 3 — บริการส่วนกลางและหน้าจอเฝ้าระวัง (Cloud Backend & Dashboard):** ขับเคลื่อนด้วย **FastAPI**, **Redis Pub/Sub** (ส่งแจ้งเตือนผ่าน WebSocket ถึงเบราว์เซอร์ ≤ 25 ms), **MongoDB** (แยกหมวดหมู่เหตุการณ์จริงและข้อมูลทดสอบ), ระบบสืบค้นวิดีโอด้วยภาษาธรรมชาติผ่าน **Multimodal Multilingual CLIP** (`clip-ViT-B-32-multilingual-v1`) และเว็บแอปพลิเคชัน **Next.js 16 + React 19 + Tailwind CSS**

> **ทดลองเล่นหน้าเว็บจริง (Interactive Demo):** [**https://fight-detection-dashboard.vercel.app/**](https://fight-detection-dashboard.vercel.app/)  
> **โค้ดวิจัยและผลการศึกษา 5-Axis Ablation Study:** [**fight-detection-ml-pipeline**](https://github.com/jirachotpi/fight-detection-ml-pipeline)

---

## โครงสร้างเส้นทางและโมดูลการทำงานของเว็บแอปพลิเคชัน (9 Routes)

| เส้นทาง (Route) | โมดูลการทำงาน | รายละเอียดความรับผิดชอบ | ระดับสิทธิ์ |
| :--- | :--- | :--- | :---: |
| `/` | **Landing Page** | แสดงสถานะความพร้อมของระบบ สถิติโมเดลหลัก สลับภาษา (TH/EN) และโหมดสี (Dark/Light) | สาธารณะ |
| `/login` | **Authentication** | ยืนยันตัวตนด้วยโทเคน JWT และตรวจสอบบทบาทผู้ใช้ (Role-Based Access Control) | สาธารณะ |
| `/dashboard` | **Live CCTV Monitoring** | ศูนย์เฝ้าระวังสดหลายมุมมอง (Matrix Grid) วาดโครงร่าง 17 ข้อต่อ และเสียงไซเรนเตือนภัย | เจ้าหน้าที่ / แอดมิน |
| `/cameras` | **Camera Management** | เพิ่ม/แก้ไข/ลบกล้อง RTSP, HTTP Stream, USB Webcam (DirectShow) และตั้งค่าเกณฑ์ความไวรายตัว | แอดมิน |
| `/incidents` | **Incident Archive** | คลังประวัติเหตุการณ์ แยกแท็บเหตุการณ์กล้องจริง (Live CCTV) และห้องทดสอบ (Test Lab) | เจ้าหน้าที่ / แอดมิน |
| `/incidents/[id]` | **Forensic Video Player** | เล่นคลิปหลักฐาน MP4 (H.264) ประมาณ 9 วินาที ภาพถ่าย Snapshot ระบุ Track ID และฟอร์มบันทึกผลตรวจ | เจ้าหน้าที่ / แอดมิน |
| `/search` | **Semantic Video Search** | สืบค้นคลิปวิดีโอด้วยภาษาไทย/อังกฤษผ่านโมเดล `clip-ViT-B-32-multilingual-v1` พร้อมตัดคลิป 15 วินาที | เจ้าหน้าที่ / แอดมิน |
| `/test` | **AI Video Test Lab** | ทดสอบลากวางไฟล์วิดีโอหรือกล้องสดแบบแยกสัญญาณเตือน พร้อมคลังภาพหลักฐานอัตโนมัติ | เจ้าหน้าที่ / แอดมิน |
| `/settings` | **System & AI Registry** | สลับโมเดล AI แบบ Hot-Swap แผงวัดสถานะฮาร์ดแวร์ และตั้งค่าการแจ้งเตือนผ่านอีเมล SMTP | แอดมิน |

---

## ตัวอย่างหน้าจอระบบ (Web Interface Showcase)

### 1. ศูนย์เฝ้าระวังแบบเรียลไทม์ (`/dashboard`)
<div align="center">
  <img src="docs/assets/web_dashboard_live.png" alt="Live CCTV Grid Dashboard" width="92%" />
</div>

### 2. ห้องทดสอบและวิเคราะห์วิดีโอ (`/test`)
<div align="center">
  <img src="docs/assets/web_video_test.png" alt="Interactive Video Test Laboratory" width="92%" />
</div>

### 3. หน้าจอตรวจสอบหลักฐานเหตุการณ์ (`/incidents/[id]`)
<div align="center">
  <img src="docs/assets/web_incident_detail.png" alt="Incident Forensics Detail Page" width="92%" />
</div>

### 4. ระบบสืบค้นวิดีโอด้วยภาษาธรรมชาติ (`/search`)
<div align="center">
  <img src="docs/assets/web_semantic_search.png" alt="ระบบสืบค้นวิดีโอเชิงความหมาย Multilingual CLIP" width="92%" />
</div>

### 5. ระบบจัดการกล้องวงจรปิด (`/cameras`)
<div align="center">
  <img src="docs/assets/web_camera_management.png" alt="Camera Management System" width="92%" />
</div>

---

## วิธีเริ่มต้นใช้งาน (Quick Start)

### วิธีที่ 1: รันครบระบบด้วย Docker Compose

```bash
git clone https://github.com/jirachotpi/fight-detection-dashboard.git
cd fight-detection-dashboard
cp .env.example .env
# แก้ไฟล์ .env ใส่ค่า JWT_SECRET, AI_ENGINE_API_KEY (ค่าเดียวกับ AI_API_KEY) และ ADMIN_PASSWORD
# สร้างค่าสุ่มได้ด้วย: python -c "import secrets; print(secrets.token_urlsafe(48))"
docker compose up -d --build
```

* ล็อกอินด้วยผู้ใช้ **`admin`** และรหัสผ่านตาม `ADMIN_PASSWORD` (ถ้าเว้นว่าง ระบบจะสุ่มรหัสและพิมพ์ใน log ของ backend ครั้งเดียว) เปลี่ยนรหัสภายหลังได้ที่ **Settings → เปลี่ยนรหัสผ่าน**
* ทุก API ต้องล็อกอิน ยกเว้นหน้า login, `/health` และ `/api/public-stats` ส่วนการลบข้อมูล อัปโหลดโมเดล และเปิดกล้องจาก URL โดยตรง ทำได้เฉพาะ admin

### วิธีที่ 2: เปิดหน้าเว็บโหมดสาธิต (`NEXT_PUBLIC_DEMO_MODE`)

```bash
cd frontend
npm install
NEXT_PUBLIC_DEMO_MODE=true npm run dev
```

---

## ผู้พัฒนาและลิขสิทธิ์ (Author & Copyright)

**จิรโชติ พิมพาเลีย (Jirachot Pimpalia)**  
- GitHub: [@jirachotpi](https://github.com/jirachotpi)
- ทดลองใช้งานหน้าเว็บจริง: [fight-detection-dashboard.vercel.app](https://fight-detection-dashboard.vercel.app/)
- Repository วิจัยและเทรนโมเดล: [fight-detection-ml-pipeline](https://github.com/jirachotpi/fight-detection-ml-pipeline)

> **Copyright © 2026 Jirachot Pimpalia** ซอร์สโค้ดเผยแพร่ภายใต้ [MIT License](LICENSE)
>
> MIT License ครอบคลุมเฉพาะโค้ด:
> * **ไฟล์โมเดล** (`ai_engine/models/fight_detection_final_BiGRU_BEST_NOW2_gpu.pt`) เทรนจากชุดข้อมูลวิจัย (UBI-Fights, CCTV-Fights, RWF-2000, Kranok-NV) ซึ่งส่วนใหญ่อนุญาตให้ใช้เพื่อการวิจัยเท่านั้น จึงใช้ไฟล์โมเดลได้เพื่อการวิจัยและการศึกษา และต้องทำตามเงื่อนไขของแต่ละชุดข้อมูล
> * **YOLO11-Pose** มาจาก [Ultralytics](https://github.com/ultralytics/ultralytics) ซึ่งใช้ license AGPL-3.0 ซอฟต์แวร์ที่รัน YOLO ต้องทำตามเงื่อนไข AGPL-3.0 ด้วย (หรือซื้อ Ultralytics Enterprise license)
> * **วิดีโอตัวอย่าง** ใน `frontend/public/videos/demo/` ไม่อยู่ภายใต้ MIT License
