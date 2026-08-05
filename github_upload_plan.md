# 🚀 GitHub Upload & Team Collaboration Plan

## 📌 เป้าหมาย

การนำโค้ดโปรเจค **Fight Detection Dashboard** ขึ้น GitHub เพื่อให้เพื่อนในทีมสามารถ Clone โค้ดไปใช้งานและร่วมพัฒนาต่อได้อย่างเป็นระบบ

---

## 🛠️ ขั้นตอนการเอาขึ้น GitHub (4 ขั้นตอนง่ายๆ)

```mermaid
graph TD
    A["1. จัดโครงสร้าง Monorepo<br>(รวม frontend เข้าเป็น repo เดียว)"] --> B["2. ตรวจสอบ .gitignore<br>(ไม่ push ไฟล์ใหญ่ & .env)"]
    B --> C["3. สร้าง Repo บน GitHub Web<br>(github.com/new)"]
    C --> D["4. สั่ง Git Remote & Push<br>(git push -u origin main)"]
```

---

## 1. วิธีสร้าง Repository บน GitHub (ทำครั้งแรก)

1. ไปที่เว็บไซต์ **[github.com/new](https://github.com/new)**
2. กรอกข้อมูล:
   - **Repository name:** `fight-detection-dashboard`
   - **Description:** `Real-time CCTV Fight Detection System (FastAPI + Next.js + YOLO + BiGRU)`
   - **Public / Private:** ตามต้องการ
   - **ไม่ต้องติ๊ก** Add a README file, .gitignore, หรือ license (เพราะเรามีในเครื่องแล้ว)
3. กดปุ่ม **"Create repository"**
4. คัดลอก **HTTPS URL** ของ Repository (เช่น `https://github.com/YOUR_USERNAME/fight-detection-dashboard.git`)

---

## 2. คำสั่งใน Terminal สำหรับ Push ขึ้น GitHub

เมื่อได้ URL บน GitHub แล้ว สามารถรันคำสั่งเหล่านี้ใน Terminal ของคุณ:

```powershell
cd D:\fight_detection_dashboard

# 1. ลบ submodule ของ frontend ให้กลายเป็น Monorepo เดียว
git rm --cached frontend -f 2>$null
Remove-Item -Path "frontend\.git" -Recurse -Force -ErrorAction SilentlyContinue

# 2. Add และ Commit โค้ดทั้งหมด
git add .
git commit -m "feat: complete Fight Detection Dashboard Monorepo (FastAPI + Next.js 14 + AI Engine)"

# 3. ตั้งชื่อ branch เป็น main
git branch -M main

# 4. เชื่อมต่อกับ GitHub Remote (แทนที่ URL ด้วยของคุณ)
git remote add origin https://github.com/YOUR_USERNAME/fight-detection-dashboard.git

# 5. Push โค้ดขึ้น GitHub
git push -u origin main
```

---

## 🔒 สิ่งที่ถูกป้องกันไม่ให้ขึ้น GitHub (.gitignore)

ไม่ต้องกังวลเรื่องไฟล์ขนาดใหญ่หรือรหัสผ่านรั่วไหล เพราะระบบตั้งค่า `.gitignore` ไว้แล้ว:
- ❌ **ไม่ push ไฟล์โมเดลขนาดใหญ่** (`*.keras`, `*.pt`, `*.pkl`) → เพื่อนในทีมดาวน์โหลดตามคู่มือ `ai_engine/MODELS.md`
- ❌ **ไม่ push ไฟล์รหัสผ่าน** (`.env`, `.env.local`)
- ❌ **ไม่ push โฟลเดอร์ดาวน์โหลด** (`node_modules/`, `venv/`, `.next/`)

---

## 👥 วิธีที่เพื่อนในทีมจะนำไปใช้ต่อ (สำหรับแชร์ให้ทีม)

เพื่อนในทีมเพียงรันคำสั่ง:
```bash
git clone https://github.com/YOUR_USERNAME/fight-detection-dashboard.git
cd fight-detection-dashboard
```
จากนั้นทำตามคู่มือ [README.md](file:///D:/fight_detection_dashboard/README.md) เพื่อรันระบบใน 3 นาที!

---

## User Review Required

> [!IMPORTANT]
> **หากส่ง URL บน GitHub ของคุณมาให้ผม:**
> ผมสามารถรันคำสั่งเชื่อมต่อและ Push ขึ้น GitHub ให้คุณได้ทันทีครับ!
