<div align="center">

# ระบบแพลตฟอร์มเฝ้าระวังเหตุการณ์ทะเลาะวิวาทแบบเรียลไทม์ (Full-Stack Dashboard & Edge AI)

**สถาปัตยกรรมไฮบริด Edge-Cloud ผสาน YOLO11-Pose, 2-Layer BiGRU, FastAPI, Redis, MongoDB และ Next.js**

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
![Docker](https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=white)

</div>

---

## ภาพรวมระบบ (Executive Summary)

ระบบเฝ้าระวังและตรวจจับการทะเลาะวิวาทจากกล้องวงจรปิดแบบครบวงจร พร้อมใช้งานจริง ออกแบบด้วย **สถาปัตยกรรมไฮบริด 3 ระดับ (Three-Tier Hybrid Edge-Cloud Architecture)**:

1. **ระดับประมวลผลปลายทาง (Edge AI Layer):** รันโมเดล `YOLO11-Pose + ByteTrack + 9 Physics Features + 2-Layer BiGRU` บน GPU เครื่องปลายทาง (**46–100+ FPS**, **Accuracy 97.35%**, **F1 0.8914**, **AUC 0.9805**) พร้อมหน่วยความจำหมุนเวียน (Rolling Frame Buffer) บันทึกคลิปหลักฐาน **MP4 ความยาว 8–10 วินาทีอัตโนมัติ** โดยไม่ต้องส่งภาพวิดีโอดิบออกนอกเครือข่าย
2. **ระดับบริการหลังบ้านและตัวกลางสื่อสาร (Backend & Broker):** ใช้ **FastAPI** ร่วมกับ **Redis Pub/Sub** กระจายสัญญาณเตือนภัยระดับมิลลิวินาที, ฐานข้อมูล **MongoDB**, ระบบยืนยันตัวตน **JWT RBAC**, แจ้งเตือนอีเมล **SMTP**, และระบบสืบค้นวิดีโอด้วยภาษาธรรมชาติ (**Multilingual CLIP**)
3. **ระดับหน้าจอเฝ้าระวัง (Web Dashboard):** พัฒนาด้วย **Next.js 16 + React 19 + Tailwind CSS** รองรับการดูกล้องหลายมุมมองพร้อมกัน, แจ้งเตือนสดผ่าน WebSocket พร้อมเสียงไซเรน, เครื่องเล่นวิดีโอหลักฐานย้อนหลัง, ห้องทดสอบวิดีโอสด, ระบบสลับโมเดล AI แบบ Hot-Swap และโหมด Dark/Light + ไทย/อังกฤษ

> **ต้องการดูโค้ดวิจัย, การสกัดฟีเจอร์ 9 มิติ และผลการศึกษา 5-Axis Ablation Study?**  
> ดูได้ที่ Repository คู่ขนาน: [**fight-detection-ml-pipeline**](https://github.com/jirachotpi/fight-detection-ml-pipeline)

---

## สถาปัตยกรรมระบบและผังโครงสร้างเว็บ

<div align="center">
  <img src="docs/assets/architecture_diagram.png" alt="End-to-End System Architecture" width="95%" />
  <p><em>แผนภาพสถาปัตยกรรมระบบแบบครบวงจร ตั้งแต่รับสัญญาณกล้อง → ประมวลผล Edge AI → FastAPI & Redis → Next.js Web Dashboard</em></p>
</div>

<div align="center">
  <img src="docs/assets/sitemap_visual.png" alt="Application Sitemap" width="95%" />
  <p><em>ผังโครงสร้างเมนูและเส้นทางการทำงานของเว็บแอปพลิเคชันทั้ง 9 หน้า</em></p>
</div>

---

## ตัวอย่างหน้าจอระบบ (Web Dashboard Showcase)

### 1. ศูนย์เฝ้าระวังแบบเรียลไทม์ (`/dashboard`)
<div align="center">
  <img src="docs/assets/web_dashboard_live.png" alt="Live CCTV Grid Dashboard" width="92%" />
</div>

### 2. ห้องทดสอบและวิเคราะห์วิดีโอสด (`/test`)
<div align="center">
  <img src="docs/assets/web_video_test.png" alt="Interactive Video Test Laboratory" width="92%" />
</div>

### 3. หน้าจอตรวจสอบหลักฐานเหตุการณ์ (`/incidents/[id]`)
<div align="center">
  <img src="docs/assets/web_incident_detail.png" alt="Incident Forensics Detail Page" width="92%" />
</div>

### 4. การจัดการกล้องวงจรปิด และระบบสลับโมเดล AI แบบ Hot-Swap (`/cameras` & `/settings`)
<div align="center">
  <img src="docs/assets/web_camera_management.png" alt="Camera Management System" width="48%" />
  <img src="docs/assets/web_model_settings.png" alt="AI Engine Registry and Hot-Swap" width="48%" />
</div>

---

## วิธีเริ่มต้นใช้งาน (Quick Start)

### วิธีที่ 1: รันครบระบบด้วย Docker Compose (แนะนำ)

```bash
# 1. โคลน Repository
git clone https://github.com/jirachotpi/fight-detection-dashboard.git
cd fight-detection-dashboard

# 2. ตั้งค่าไฟล์สภาพแวดล้อม
cp .env.example .env

# 3. เริ่มต้นบริการทั้งหมด (MongoDB, Redis, FastAPI, Next.js)
docker compose up -d --build
```

เปิดใช้งานหน้าแดชบอร์ดที่ **`http://localhost:3000`** และเอกสาร API ที่ **`http://localhost:8000/docs`**

### วิธีที่ 2: เปิดดูหน้าเว็บแบบ Standalone UI Demo (Vercel / Local)

```bash
cd frontend
npm install
NEXT_PUBLIC_DEMO_MODE=true npm run dev
```

---

## ผู้พัฒนาและลิขสิทธิ์ (Author & Copyright)

**จิรโชติ พิมพาเลีย (Jirachot Pimpalia)**  
- GitHub: [@jirachotpi](https://github.com/jirachotpi)
- Repository วิจัยและเทรนโมเดล: [fight-detection-ml-pipeline](https://github.com/jirachotpi/fight-detection-ml-pipeline)

> **Copyright © 2026 Jirachot Pimpalia. All rights reserved.**  
> Repository นี้เผยแพร่เพื่อใช้ในการ **นำเสนอผลงาน (Portfolio), การประเมินทักษะทางเทคนิค และการตรวจสอบทางวิชาการเท่านั้น** ไม่อนุญาตให้นำไปคัดลอก ใช้ในเชิงพาณิชย์ หรือเผยแพร่ต่อโดยไม่ได้รับอนุญาตเป็นลายลักษณ์อักษร
