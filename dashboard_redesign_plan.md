# 🎨 Fight Detection Dashboard — Modern SOC Redesign Plan

## 📌 เป้าหมาย

ยกระดับ UI/UX ของ **Web Dashboard เฝ้าระวังการทะเลาะวิวาท** ให้สวยงามระดับพรีเมียม สไตล์ **Modern Security Operations Center (SOC)**
- **ลบ Emoji ทั้งหมด 100%** แล้วแทนที่ด้วย SVG Vector Icons จาก `lucide-react`
- **ใช้ระบบ Glassmorphism + Dark Mode สีสากล** (Slate 950 / Red 600 glow accents / Emerald status dots)
- **ปรับTypography** ใช้ Google Font **Prompt** สำหรับภาษาไทยและตัวเลขสถิติ อ่านง่าย สบายตา
- **เพิ่ม Micro-animations & Interactive Elements** เพิ่มความมีชีวิตชีวาและการตอบสนองของระบบ

---

## 🛠️ รายละเอียดสถาปัตยกรรม UI ใหม่

```mermaid
graph TD
    subgraph "Design System & Tokens"
        FONT["𝄠 Google Font: Prompt"]
        ICONS["🎨 Lucide React SVG Icons"]
        COLOR["🌈 Palette: Dark Slate + Crimson Glow + Emerald Online"]
    end

    subgraph "Shared Layout Components"
        SIDE["Sidebar Layout\n(Lucide Icons + Active Indicator)"]
        NAV["Top Navigation Bar\n(Live Clock + Notification Bell + User Avatar)"]
        BANNER["Real-time Alert Banner\n(Animated Crimson Slide-in + Audio)"]
    end

    subgraph "Core Dashboard Pages"
        HOME["📊 Live Dashboard\n(SOC Camera Wall + Metrics Cards + Live Stream)"]
        INC["📋 Incident History\n(SOC Table + Status Filter + Review Action)"]
        CAM["📷 Camera Management\n(Stream Protocol Badge + Ping Status + Add Modal)"]
        TEST["🎬 Video Test Room\n(Drag & Drop Zone + Confidence Gauge + Timeline)"]
        SET["⚙️ Model & System Settings\n(Hot-Swap Model Cards + Upload + SMTP Config)"]
    end

    FONT --> SIDE
    ICONS --> SIDE
    COLOR --> SIDE
    SIDE --> HOME
    SIDE --> INC
    SIDE --> CAM
    SIDE --> TEST
    SIDE --> SET
```

---

## User Review Required

> [!IMPORTANT]
> **การเปลี่ยนแปลงหลักที่ต้องยืนยัน:**
> 1. **ติดตั้ง package เพิ่มเติม:** `lucide-react` สำหรับเรียกใช้ SVG Icons สากลระดับโปร
> 2. **ลบ Emoji ทั้งหมด 100%:** จากทุกไฟล์หน้าจอ (`/`, `/incidents`, `/cameras`, `/test`, `/settings`, `/login`)
> 3. **นำ Google Font "Prompt" มาใช้:** โดยโหลดผ่าน Next.js `next/font/google` ใน `src/app/layout.tsx`

---

## Proposed Changes

### Component 1: Dependencies & Font Setup

#### [MODIFY] `frontend/package.json`
- ติดตั้ง `lucide-react`

#### [MODIFY] `frontend/src/app/layout.tsx`
- โหลด Google Font **Prompt** และนำมาใช้เป็น font หลักของแอปพลิเคชัน

---

### Component 2: Layout & Navigation System

#### [MODIFY] `frontend/src/app/(dashboard)/layout.tsx`
- ใช้ `ShieldAlert`, `LayoutDashboard`, `ClipboardList`, `Video`, `FlaskConical`, `Sliders`, `LogOut`, `Bell`, `UserCheck` จาก `lucide-react`
- ปรับดีไซน์ Sidebar ให้เป็น Dark Slate Glassmorphism พร้อม Red Active Line
- ปรับ Notification Alert Banner ให้เป็น Crimson Glass Card พร้อมไอคอนแจ้งเตือนเต้นแบบ Pulse

#### [MODIFY] `frontend/src/app/(auth)/login/page.tsx`
- ออกแบบหน้า Login ใหม่สไตล์ SOC Command Center
- ใช้ไอคอน `ShieldAlert`, `User`, `Lock`, `ArrowRight`
- ลบ Emoji ทั้งหมด

---

### Component 3: Core Dashboard Pages Redesign

#### [MODIFY] `frontend/src/app/(dashboard)/page.tsx` (Live Dashboard)
- ปรับการแสดงผลกล้อง CCTV ให้เป็น **SOC Video Wall** มีจุด Pulse สีเขียวบอกสถานะ Live
- ปรับการ์ดสถิติ (Stats Cards) ให้มีไอคอน SVG, ตัวเลขตัวโตอ่านง่าย, และเส้นกราฟ/แถบสีเน้นจุดสนใจ
- ตารางเหตุการณ์ล่าสุดปรับเป็น Dark Glass Table พร้อมไอคอนสถานะ

#### [MODIFY] `frontend/src/app/(dashboard)/incidents/page.tsx` (Incidents History)
- ใช้ไอคอน `Filter`, `Calendar`, `Camera`, `CheckCircle2`, `Clock`, `AlertOctagon`
- ออกแบบ Table Filter และ Pagination ให้สมูท เรียบหรู

#### [MODIFY] `frontend/src/app/(dashboard)/cameras/page.tsx` (Camera Management)
- การ์ดกล้องใช้ Badges สำหรับบอกโปรโตคอล (RTSP, HTTP, WEBCAM, FILE)
- ไอคอน `Plus`, `Trash2`, `Signal`, `MapPin`, `Sliders` สำหรับปุ่มกดและข้อมูล

#### [MODIFY] `frontend/src/app/(dashboard)/test/page.tsx` (Video Test Room)
- ปรับ Drag & Drop Upload Zone ให้มีวงรอบเคลื่อนไหวเมื่อลากไฟล์มาวาง
- ใช้ไอคอน `UploadCloud`, `FileVideo`, `Play`, `AlertCircle`, `CheckCircle2`
- แสดงผลลัพธ์ Timeline ในรูปแบบ Gauge & Progress Bar สวยงาม

#### [MODIFY] `frontend/src/app/(dashboard)/settings/page.tsx` (Model & Settings)
- การ์ดโมเดล AI แสดงผลพร้อมเหรียญตรา (Badge) "กำลังใช้งาน (Active)"
- ปรับฟอร์มอัปโหลด `.keras` พร้อมไอคอน `Upload`, `Cpu`, `Layers`, `Mail`

---

## Verification Plan

### Automated Tests & Type Check
```powershell
cd D:\fight_detection_dashboard\frontend
npx tsc --noEmit
```

### Manual Verification Checklist
1. ✅ เปิดหน้า `http://localhost:3000/login` — ตรวจสอบว่าไม่มี Emoji และเป็นฟอนต์ Prompt + SVG Icons
2. ✅ ล็อกอินเข้าไปหน้า Dashboard — ตรวจสอบ SOC Video Wall, Stats Cards และ Sidebar Navigation
3. ✅ ตรวจสอบทุกหน้า (`/incidents`, `/cameras`, `/test`, `/settings`) ว่า Emoji ทั้งหมดถูกแทนที่ด้วย SVG Icons เรียบร้อย
4. ✅ ทดสอบการตอบสนองของ Hover Effects, Modal, และ Real-time Alert Banner
