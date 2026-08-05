# 🚀 Production Readiness & GitHub Team Setup Plan

## 📌 เป้าหมาย

ดำเนินการ 4 ขั้นตอนสำคัญเพื่อเตรียมความพร้อมของระบบสำหรับใช้งานจริงและการทำงานร่วมกันกับทีมงาน:
1. **คัดลอกไฟล์โมเดล AI (`.keras`)** ไปยัง `ai_engine/models/` และ `backend/models/`
2. **ตั้งค่าตัวแปรสภาวะแวดล้อม (`.env`)** สร้าง `JWT_SECRET` และ `AI_ENGINE_API_KEY` ที่ปลอดภัย
3. **จัดระเบียบ Git ให้เป็น Monorepo เดียว** เพื่อให้ทีมงาน clone โค้ดไปใช้งานได้ง่ายด้วยคำสั่งเดียว
4. **ลงทะเบียนกล้องและเปิดใช้งาน AI Worker** ทดสอบสตรีมมิ่งสดและแจ้งเตือน Real-time

---

## User Review Required

> [!IMPORTANT]
> **การตั้งค่าสำหรับ GitHub Remote:**
> เพื่อให้ปุ่ม `git push` ทำงานเรียบร้อย หากผู้ใช้มี URL ของ GitHub Repository (เช่น `https://github.com/username/fight-detection-dashboard.git`) สามารถระบุเพื่อให้ระบบตั้งค่า `git remote add origin <URL>` ได้ทันที

---

## Proposed Changes

### Task 1: Model File Verification & Synchronization
- ยืนยันไฟล์ `fight_detection_final_BiGRU_leatest.keras` อยู่ใน:
  - `D:\fight_detection_dashboard\ai_engine\models\`
  - `D:\fight_detection_dashboard\backend\models\`

### Task 2: Security & Environment Setup (`.env`)
- สุ่มค่าความปลอดภัยสูงสำหรับ `JWT_SECRET` (32+ chars)
- สุ่มค่าความปลอดภัยสูงสำหรับ `AI_ENGINE_API_KEY`
- อัปเดตไฟล์ `backend/.env` และ `frontend/.env.local`

### Task 3: Monorepo Consolidation & Git Commit
- ลบโฟลเดอร์ซ้อน `.git` ใน `frontend/` ออก
- รวมการติดตามโค้ดไว้ที่ Root Git Repository เดียว
- บันทึก Commit พร้อมสำหรับการ Push ขึ้น GitHub

### Task 4: Camera Registration & AI Worker Execution
- สร้างรายการกล้องในฐานข้อมูล MongoDB ผ่าน API
- รัน AI Worker `python worker.py` สำหรับตรวจจับกล้อง Real-time

---

## Verification Plan

### Automated Checks
```powershell
cd D:\fight_detection_dashboard
Test-Path "ai_engine\models\fight_detection_final_BiGRU_leatest.keras"
Test-Path "backend\.env"
git status
```

### Manual Verification Checklist
1. ✅ ตรวจสอบไฟล์ `.env` มีค่า `JWT_SECRET` และ `AI_ENGINE_API_KEY`
2. ✅ ตรวจสอบ `git log` มีโครงสร้าง Monorepo สมบูรณ์
3. ✅ AI Worker สามารถเชื่อมต่อกล้องและส่ง Event เข้า Backend ได้
