# Fight Detection Dashboard — README

## ระบบ AI เฝ้าระวังการทะเลาะวิวาทจากกล้อง CCTV

ระบบ Real-time ตรวจจับการทะเลาะวิวาทจากกล้อง CCTV หลายตัว โดยใช้ AI (YOLO + BiGRU) พร้อม Web Dashboard

### คุณสมบัติหลัก (Features)
- รองรับกล้อง RTSP, HTTP Stream, Webcam, Video file
- AI inference: YOLO Pose + BiGRU (Accuracy 97.05%, AUC 0.9923, Recall 97.19%)
- Live Dashboard แบบ Real-time (WebSocket)
- แจ้งเตือนทันที: Email + Banner บนเว็บ
- **Event Video Clipping:** บันทึกคลิปวิดีโอช่วงเกิดเหตุ (8–10 วินาที) เป็นไฟล์ `.mp4` อัตโนมัติจาก Rolling Frame Buffer
- **Video Segment Export:** สไลซ์และดาวน์โหลดคลิป 15 วินาทีตรงจุดเกิดเหตุจากผลการค้นหา Semantic Search หรือหน้ารายละเอียดเหตุการณ์
- **Semantic Video Search:** ค้นหาผู้ต้องสงสัยและเหตุการณ์ในวิดีโอด้วยภาษาไทยธรรมชาติ (Multilingual CLIP)
- **ประวัติเหตุการณ์แยกประเภท:** แยกประวัติการตรวจจับจากกล้องวงจรปิดจริง (Live CCTV) ออกจากการทดสอบ (Test Lab)
- **ระบบจัดการและลบข้อมูล:** ลบเหตุการณ์เดี่ยวพร้อมลบไฟล์สื่อ และล้างประวัติการทดสอบทั้งหมดได้ใน 1 คลิก
- **เชื่อมต่อกล้อง Webcam ทันที:** เชื่อมต่อ Local Webcam (Index 0) อัตโนมัติในคลิกเดียว
- ประวัติเหตุการณ์พร้อม Snapshot + เครื่องเล่นวิดีโอคลิป HTML5 ย้อนหลัง
- ทดสอบกับวิดีโอที่อัปโหลดได้
- ระบบ Login เจ้าหน้าที่ (admin/viewer roles)
- รองรับทั้ง Light Theme และ Dark Theme สมบูรณ์แบบ (ไม่ใช้อิโมจิในระบบ)

> เอกสารคู่มือเพิ่มเติม:
> - [คู่มือการปรับปรุงระบบและการใช้งาน (SYSTEM_IMPROVEMENTS_AND_USER_GUIDE.md)](SYSTEM_IMPROVEMENTS_AND_USER_GUIDE.md)
> - [คู่มือระบบบันทึกและส่งออกคลิปวิดีโอเหตุการณ์ (EVENT_CLIPPING_AND_EXPORT_GUIDE.md)](EVENT_CLIPPING_AND_EXPORT_GUIDE.md)

---

## สถาปัตยกรรม (Architecture)

```
[CCTV/กล้อง] → [AI Engine (Local)] → [Backend API] → [Frontend Dashboard]
    RTSP/HTTP           Python                FastAPI          Next.js
    Webcam/File      YOLO + BiGRU           MongoDB           Vercel
```

---

## Quick Start (Local Development)

### ข้อกำหนด
- Python 3.10+
- Node.js 18+
- MongoDB (local หรือ [Atlas](https://cloud.mongodb.com) ฟรี)
- Git

### 1. Clone repository
```bash
git clone https://github.com/YOUR_ORG/fight-detection-dashboard.git
cd fight-detection-dashboard
```

### 2. Setup Backend
```bash
cd backend
python -m venv venv
venv\Scripts\activate         # Windows
pip install -r requirements.txt

# Copy และแก้ไข .env
copy ..\\.env.example .env
# แก้ MONGODB_URL, JWT_SECRET, SMTP_* ให้ถูกต้อง

# รัน server
uvicorn app.main:app --reload --port 8000
```
เปิด http://localhost:8000/docs เพื่อดู API

**Default admin account:** `admin` / `admin1234` (**เปลี่ยนทันที!**)

### 3. Setup Frontend
```bash
cd frontend
npm install

# Copy .env.local
copy .env.local.example .env.local
# แก้ NEXT_PUBLIC_API_URL ถ้าจำเป็น

npm run dev
```
เปิด http://localhost:3000

### 4. Setup AI Engine
```bash
cd ai_engine
python -m venv venv
venv\Scripts\activate         # Windows
pip install -r requirements.txt

# วางไฟล์โมเดลใน ai_engine/models/ (ดูวิธีดาวน์โหลดที่ ai_engine/MODELS.md)

# Copy .env
copy ..\\.env.example .env

# รัน worker สำหรับกล้อง
python worker.py \
  --camera-id "YOUR_CAMERA_ID" \
  --source-type rtsp \
  --source-url "rtsp://192.168.1.100:554/stream" \
  --model "models/fight_detection_final_BiGRU_leatest.keras"

# หรือทดสอบด้วย webcam
python worker.py \
  --camera-id "test-cam" \
  --source-type webcam \
  --source-url "0"

# หรือทดสอบด้วย video file
python worker.py \
  --camera-id "test-file" \
  --source-type file \
  --source-url "path/to/video.mp4"
```

---

## ดาวน์โหลด AI Model (Models Download)

ดูรายละเอียดที่ [ai_engine/MODELS.md](ai_engine/MODELS.md)

โมเดลที่แนะนำ: **BiGRU Best (Mar 12)** — Accuracy 95.96%, AUC 0.9923

---

## Cloud Deployment

### Frontend → Vercel
1. Push โค้ดขึ้น GitHub
2. เชื่อมต่อ repo ที่ [vercel.com](https://vercel.com)
3. ตั้ง Environment Variables ใน Vercel dashboard
4. Deploy อัตโนมัติ!

### Backend → Render
1. สร้าง Web Service ที่ [render.com](https://render.com)
2. เชื่อมต่อ GitHub repo → เลือกโฟลเดอร์ `backend`
3. Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
4. ตั้ง Environment Variables

### Database → MongoDB Atlas (ฟรี)
1. สร้างบัญชีที่ [cloud.mongodb.com](https://cloud.mongodb.com)
2. สร้าง Free Cluster (M0)
3. Copy connection string ใส่ใน `MONGODB_URL`

---

## การทำงานร่วมกับทีม (Team Workflow)

1. Fork หรือ Clone repo นี้
2. สร้าง branch ใหม่: `git checkout -b feature/your-feature`
3. ทำงาน → commit → push
4. สร้าง Pull Request

**สิ่งที่ไม่ต้อง push (อยู่ใน .gitignore):**
- ไฟล์โมเดล `*.keras`, `*.pt`
- ข้อมูล `data/`, `*.pkl`, `*.npy`
- Environment files `.env`, `.env.local`

---

## โครงสร้างโปรเจกต์ (Project Structure)

```
fight-detection-dashboard/
├── ai_engine/      # AI inference (รัน on-premise ใกล้กล้อง)
├── backend/        # FastAPI REST API + WebSocket
├── frontend/       # Next.js Dashboard
└── .github/        # GitHub Actions CI/CD
```

---

## Tech Stack

| | Technology |
|---|---|
| Frontend | Next.js 14, TypeScript, TailwindCSS |
| Backend | FastAPI, Python 3.10+ |
| AI | TensorFlow/Keras (BiGRU), Ultralytics YOLO |
| Database | MongoDB |
| Cache | Redis |
| Auth | JWT + bcrypt |
| Alert | Email (SMTP) |
