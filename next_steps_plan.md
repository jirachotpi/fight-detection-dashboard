# 📋 แผนขั้นตอนถัดไป (Next Steps Plan)

## 📌 เป้าหมาย

ดำเนินการทดสอบระบบในสภาพแวดล้อมจริงแบบ End-to-End, จัดระเบียบ GitHub Repository เพื่อให้ทีมงานร่วมพัฒนาได้สะดวก และเตรียมการ Deploy ขึ้น Cloud Production (Vercel + Render)

---

## 🛠️ รายละเอียดขั้นตอนถัดไป (3 ขั้นตอนหลัก)

```mermaid
graph TD
    subgraph "Step 1: End-to-End Live Testing"
        TEST1["🎥 รัน AI Worker (Webcam / File / RTSP)"]
        TEST2["🚨 ทดสอบ Real-time WebSocket Alert"]
        TEST3["📧 ทดสอบส่ง Email แจ้งเตือนพร้อม Thumbnail"]
    end

    subgraph "Step 2: GitHub Team Readiness"
        GIT1["📦 รวม Frontend เข้าเป็น Monorepo เดียว"]
        GIT2["🚀 Push ขึ้น GitHub Remote"]
        GIT3["👥 แชร์คู่มือให้เพื่อนในทีม Clone ไปใช้งาน"]
    end

    subgraph "Step 3: Cloud Production Deployment"
        CLOUD1["🌐 Deploy Frontend บน Vercel"]
        CLOUD2["⚡ Deploy Backend API บน Render"]
        CLOUD3["🍃 เชื่อมต่อ MongoDB Atlas & Upstash Redis"]
    end

    TEST1 --> TEST2 --> TEST3
    TEST3 --> GIT1 --> GIT2 --> GIT3
    GIT3 --> CLOUD1 --> CLOUD2 --> CLOUD3
```

---

## User Review Required

> [!IMPORTANT]
> **สิ่งที่ต้องเลือกดำเนินการในขั้นตอนถัดไป:**
> 1. **Option A (แนะนำ): ทดสอบรัน AI Worker Real-time ก่อน** — ลองต่อ Webcam หรือ Video file บนเครื่อง เพื่อทดสอบว่าป๊อปอัพสีแดงเตือนภัยบนเว็บทำงานได้สมบูรณ์แบบ
> 2. **Option B: Push ขึ้น GitHub ทันที** — ปรับแต่ง Git Repo เป็น Monorepo เดียวเพื่อให้เพื่อนในทีม clone ไปพัฒนาต่อได้ทันที
> 3. **Option C: Deploy ขึ้น Cloud (Vercel + Render)** — สมัครบัญชี Vercel / Render / MongoDB Atlas แล้วเริ่มเอาเว็บขึ้น Online

---

## Proposed Changes (รายละเอียดแต่ละขั้นตอน)

### Phase 1: End-to-End Live Testing
- เพิ่มกล้องในหน้า [http://localhost:3000/cameras](http://localhost:3000/cameras)
- รันคำสั่ง `ai_engine/worker.py` ด้วย Webcam หรือไฟล์วิดีโอทดสอบ
- ตรวจสอบการส่งสัญญาณ WebSocket เข้าหน้า Dashboard สด

### Phase 2: Consolidated GitHub Monorepo
- ลบ `.git` ในโฟลเดอร์ `frontend` ออกแล้วรวมเข้ากับ Root Git Repository
- Push โค้ดทั้งหมดขึ้น GitHub
- ให้ทีมงานสามารถรันคำสั่ง `git clone <URL>` เพียงครั้งเดียวได้ทั้ง Frontend, Backend และ AI Engine

### Phase 3: Production Cloud Deployment
- **Frontend:** Deploy Next.js บน Vercel (ฟรี)
- **Backend:** Deploy FastAPI บน Render (ฟรี)
- **Database:** ใช้ MongoDB Atlas Free Tier (512MB)
- **Cache & PubSub:** ใช้ Upstash Redis Free Tier

---

## Verification Plan

### Manual Verification Checklist
1. ✅ **Live Alert Check:** AI Worker ตรวจพบเหตุการณ์ → Banner สีแดงเด้งบนเว็บทันทีพร้อมเสียง
2. ✅ **Git Clone Check:** สามารถ clone repo จาก GitHub บนเครื่องอื่นแล้วรัน `npm run dev` / `uvicorn` ได้สำเร็จ
3. ✅ **Cloud URL Check:** เข้าใช้งานผ่าน URL สาธารณะของ Vercel ได้จากทุกที่
