# 📹 คู่มือระบบบันทึกคลิปสั้นช่วงเกิดเหตุ (Event Video Clipping) และส่งออกหลักฐาน (Video Export)

> **Fight Detection Dashboard — Technical & Operational Documentation**  
> *เอกสารบันทึกรายละเอียดการพัฒนา กลไกการทำงาน และคู่มือการใช้งานระบบคลิปวิดีโอหลักฐาน*

---

## 📌 สารบัญ (Table of Contents)
1. [บทนำและที่มาของฟังก์ชัน (Overview)](#1-บทนำและที่มาของฟังก์ชัน-overview)
2. [สถาปัตยกรรมและแผนภาพการทำงาน (System Architecture)](#2-สถาปัตยกรรมและแผนภาพการทำงาน-system-architecture)
3. [รายการไฟล์ที่มีการพัฒนาและปรับปรุง (Files Modified)](#3-รายการไฟล์ที่มีการพัฒนาและปรับปรุง-files-modified)
4. [กลไกการทำงานเบื้องหลัง (Under the Hood)](#4-กลไกการทำงานเบื้องหลัง-under-the-hood)
   - [4.1 กลไกการตัดคลิปจากกล้องสด (Live Stream Rolling Buffer)](#41-กลไกการตัดคลิปจากกล้องสด-live-stream-rolling-buffer)
   - [4.2 กลไกการตัดคลิปจาก Semantic Video Slicer](#42-กลไกการตัดคลิปจาก-semantic-video-slicer)
   - [4.3 ความปลอดภัยและการป้องกัน Path Traversal](#43-ความปลอดภัยและการป้องกัน-path-traversal)
5. [คู่มือการใช้งานสำหรับเจ้าหน้าที่ (User Guide)](#5-คู่มือการใช้งานสำหรับเจ้าหน้าที่-user-guide)
   - [กรณีที่ 1: ตรวจพบเหตุการณ์ทะเลาะวิวาทจากกล้องสด](#กรณีที่-1-ตรวจพบเหตุการณ์ทะเลาะวิวาทจากกล้องสด)
   - [กรณีที่ 2: ค้นหาผู้ต้องสงสัยจากลักษณะบุคคล (Semantic Search) และส่งออกคลิป](#กรณีที่-2-ค้นหาผู้ต้องสงสัยจากลักษณะบุคคล-semantic-search-และส่งออกคลิป)
6. [API Reference & ตัวอย่างการเชื่อมต่อ](#6-api-reference--ตัวอย่างการเชื่อมต่อ)
7. [การบริหารจัดการพื้นที่จัดเก็บ (Storage & Maintenance)](#7-การบริหารจัดการพื้นที่จัดเก็บ-storage--maintenance)

---

## 1. บทนำและที่มาของฟังก์ชัน (Overview)

ในระบบเฝ้าระวังความปลอดภัยและตรวจจับการทะเลาะวิวาท (Fight Detection System) เดิมทีระบบจะบันทึกเพียง **ภาพนิ่ง Snapshot** ลงฐานข้อมูล ซึ่งมักมีข้อจำกัด:
- เจ้าหน้าที่ไม่เห็นการเคลื่อนไหวต่อเนื่องก่อนและหลังเกิดเหตุ
- หากต้องการดูคลิปเต็ม เจ้าหน้าที่ต้องไปเปิดตู้บันทึก NVR/DVR ภายนอก แล้วนั่งกรอเวลาหาเหตุการณ์เอง ซึ่งเสียเวลามาก
- เมื่อยืนยันเหตุการณ์แล้ว การส่งต่อหลักฐานให้เจ้าหน้าที่ตำรวจจำเป็นต้องมี **ไฟล์วิดีโอ .mp4 สั้นขนาดเล็ก** ที่เปิดดูได้ทันทีทุกอุปกรณ์

ฟังก์ชันนี้จึงถูกออกแบบมาเพื่อแก้ไขปัญหาดังกล่าว โดยแบ่งเป็น 2 รูปแบบการทำงานหลัก:
1. **Event Video Clipping (กล้องสด Real-time):** บันทึกคลิปวิดีโอช่วงสั้น (~9 วินาที: ก่อนแจ้งเตือน 5 วินาที + หลังแจ้งเตือน 4 วินาที) อัตโนมัติจาก Rolling Frame Buffer เมื่อ AI ตรวจพบเหตุการณ์ทะเลาะวิวาท
2. **Video Segment Export (การสืบค้นเชิงความหมาย):** สไลซ์วิดีโอความยาว 15 วินาทีตรงจุดที่ AI ตรวจพบลักษณะเสื้อผ้า/พฤติกรรมเป้าหมาย ออกมาเป็นไฟล์ `.mp4` ขนาดไม่กี่ร้อย KB ถึง 1-2 MB ให้ดาวน์โหลดได้ทันทีในคลิกเดียว

---

## 2. สถาปัตยกรรมและแผนภาพการทำงาน (System Architecture)

```mermaid
flowchart TD
    subgraph Live Stream [1. กล้องสด Real-time Camera]
        Cam[กล้อง CCTV / RTSP / Stream] --> Buffer[Rolling Frame Buffer\n5 s before the alert]
        Buffer --> AI[BiGRU AI Detector]
        AI -- ตรวจพบทะเลาะวิวาท --> Trigger[Trigger Incident Record]
        Trigger --> Writer[ClipCollector + 4 s after\nwrite_clip: H.264]
        Writer --> Disk1[(backend/clips/\nincident_xxx.mp4)]
        Trigger --> DB[(MongoDB: incidents\nclip_path)]
        Trigger --> WS[WebSocket Event\nclip_url]
    end

    subgraph Semantic Search [2. ค้นหาเชิงความหมาย Semantic Search]
        Query[ผู้ใช้ค้นหา: 'เสื้อดำ กางเกงยีนส์'] --> VLM[CLIP Search Engine]
        VLM --> Result[พบช่วงเวลา 00:45 - 01:00]
        Result --> ExportBtn[กดปุ่ม 'ดาวน์โหลดคลิปช่วงนี้']
        ExportBtn --> SlicerAPI[API: /api/semantic/export-clip]
        SlicerAPI --> CacheCheck{มีคลิปใน Cache?}
        CacheCheck -- ใช่ --> SendCache[ส่งไฟล์ Cache ทันที]
        CacheCheck -- ไม่ --> SliceFrame[OpenCV VideoWriter ตัด 15s]
        SliceFrame --> SaveCache[(backend/clips/\ncache)]
        SaveCache --> SendCache
    end

    subgraph Frontend Web [3. Frontend Dashboard]
        WS --> UI_Live[Live Alert Banner]
        DB --> UI_Detail[หน้ารายละเอียดเหตุการณ์\n/incidents/:id]
        SendCache --> Download1[📥 ดาวน์โหลด .mp4]
        UI_Detail --> Player[HTML5 Video Player\nแท็บสลับ วิดีโอ/ภาพนิ่ง]
        UI_Detail --> Download2[📥 ดาวน์โหลดคลิปหลักฐาน]
    end
```

---

## 3. รายการไฟล์ที่มีการพัฒนาและปรับปรุง (Files Modified)

| ส่วนของระบบ | ไฟล์ที่พัฒนา | บทบาทและสิ่งที่เพิ่มเข้าไป |
| :--- | :--- | :--- |
| **Backend API** | [`backend/app/api/stream.py`](file:///D:/fight_detection_dashboard/backend/app/api/stream.py) | ปรับปรุง `_record_stream_incident` ให้รับเฟรมจาก Rolling Frame Buffer และบันทึกไฟล์ `.mp4` ลง `backend/clips/` ผ่าน Background Thread |
| **Backend API** | [`backend/app/api/semantic.py`](file:///D:/fight_detection_dashboard/backend/app/api/semantic.py) | เพิ่ม Endpoint `GET /api/semantic/export-clip` สำหรับสไลซ์วิดีโอ 15 วินาที พร้อมระบบแคชในตัว |
| **Backend API** | [`backend/app/api/incidents.py`](file:///D:/fight_detection_dashboard/backend/app/api/incidents.py) | เพิ่ม Endpoint `GET /api/incidents/clip/{filename}` เพื่อให้บริการสตรีมมิ่งและดาวน์โหลดไฟล์ `.mp4` พร้อมระบบป้องกัน Path Traversal |
| **Frontend API** | [`frontend/src/lib/api.ts`](file:///D:/fight_detection_dashboard/frontend/src/lib/api.ts) | เพิ่ม `API_BASE_URL`, เมธอด `api.incidents.getClipUrl()`, และ `api.semantic.getExportClipUrl()` |
| **Frontend UI** | [`frontend/src/app/search/page.tsx`](file:///D:/fight_detection_dashboard/frontend/src/app/search/page.tsx) | เพิ่มปุ่มดาวน์โหลดคลิป `.mp4` บนการ์ดผลลัพธ์การค้นหา และบนการ์ด Active Segment Insight |
| **Frontend UI** | [`frontend/src/app/incidents/[id]/page.tsx`](file:///D:/fight_detection_dashboard/frontend/src/app/incidents/[id]/page.tsx) | เพิ่มเครื่องเล่นวิดีโอ HTML5, แท็บสลับมุมมองวิดีโอ/ภาพนิ่ง, ปุ่มดาวน์โหลดคลิปเหตุการณ์ และข้อมูลคลิปในตาราง Metadata |

---

## 4. กลไกการทำงานเบื้องหลัง (Under the Hood)

### 4.1 กลไกการตัดคลิปจากกล้องสด (Live Stream Rolling Buffer)
1. ในระหว่างที่กล้องทำการสตรีม ระบบจะเก็บเฟรมล่าสุด 5 วินาทีไว้ใน `collections.deque` (ปรับได้ด้วย `CLIP_PRE_SECONDS`)
2. เมื่อตัวประมวลผล **BiGRU AI** ตรวจพบความน่าจะเป็นของเหตุทะเลาะวิวาทเกินค่าเกณฑ์ (Threshold):
   - สร้าง `ClipCollector` (`backend/app/core/clips.py`) ที่เริ่มจากเฟรมก่อนแจ้งเตือน แล้วรับเฟรมต่ออีก 4 วินาที (`CLIP_POST_SECONDS`) หรือจนสตรีมหยุด
   - เมื่อครบ จึงเขียนไฟล์ใน Background Thread ด้วย `write_clip(...)`
   - เข้ารหัสเป็น **H.264** ให้เบราว์เซอร์เล่นได้ (OpenCV `avc1` บน Windows หรือ ffmpeg จากแพ็กเกจ `imageio-ffmpeg` บน Linux/WSL) ถ้าไม่มีตัวเข้ารหัส H.264 จะบันทึกเป็น `mp4v` ซึ่งเบราว์เซอร์ส่วนใหญ่เล่นไม่ได้
   - บันทึกชื่อไฟล์รูปแบบ `incident_{uuid12}.mp4` ลงในโฟลเดอร์ `backend/clips/`
   - จัดเก็บข้อมูล `clip_path = "/clips/incident_{uuid12}.mp4"` และ `duration_seconds` ลงในเอกสารเหตุการณ์ของ MongoDB

### 4.2 กลไกการตัดคลิปจาก Semantic Video Slicer
เมื่อมีการเรียกใช้งาน `GET /api/semantic/export-clip`:
1. ตรวจสอบพาธของไฟล์วิดีโอต้นทางจาก `video_id`
2. ตรวจสอบว่าเคยตัดคลิปช่วงนี้ไว้แล้วหรือไม่ (Cache Hit) ในโฟลเดอร์ `backend/clips/` หากมีอยู่แล้วจะส่งไฟล์เดิมกลับทันที
3. หากยังไม่มี (Cache Miss):
   - เปิดวิดีโอด้วย `cv2.VideoCapture` และกระโดดไปยังเฟรมเริ่มต้นด้วย `cv2.CAP_PROP_POS_MSEC`
   - วนลูปอ่านและเขียนเฉพาะช่วงวินาทีที่ระบุ (ค่าเริ่มต้น 15 วินาที)
   - ปล่อย VideoWriter และส่งไฟล์กลับในรูปแบบ `FileResponse(media_type="video/mp4")` พร้อม Header `Content-Disposition: attachment; filename="clip_..."`

### 4.3 ความปลอดภัยและการป้องกัน Path Traversal
ทั้ง Endpoint `/api/incidents/clip/{filename:path}` และ `/api/semantic/export-clip` ได้รับการป้องกันความปลอดภัย:
- ฟอกพาธไฟล์ด้วย `os.path.normpath(filename).lstrip("\\/").replace("..", "")`
- ตรวจสอบว่าพาธสัมบูรณ์ (Absolute Path) ของไฟล์เป้าหมายต้องขึ้นต้นด้วยโฟลเดอร์ `settings.CLIPS_DIR` เท่านั้น
- หากพบความพยายามแทรกพาธ เช่น `../../etc/passwd` หรือ `..\windows` ระบบจะตอบกลับด้วย `HTTP 403 Forbidden` ทันที

---

## 5. คู่มือการใช้งานสำหรับเจ้าหน้าที่ (User Guide)

### กรณีที่ 1: ตรวจพบเหตุการณ์ทะเลาะวิวาทจากกล้องสด
1. เมื่อเกิดเหตุทะเลาะวิวาท จะมีแถบแจ้งเตือนสีแดงกะพริบขึ้นบนหน้าจอ Dashboard
2. ให้เจ้าหน้าที่คลิกเข้าไปที่ **"ดูรายละเอียดเหตุการณ์"** (หรือเข้าผ่านเมนู **"ประวัติเหตุการณ์ (Incidents)"**)
3. ในหน้ารายละเอียด จะพบเครื่องเล่นวิดีโอทางฝั่งซ้าย:
   - มีปุ่มสลับมุมมองระหว่าง **`[ ▶ วิดีโอคลิป (.mp4) ]`** และ **`[ 📷 ภาพนิ่ง Snapshot ]`**
   - เจ้าหน้าที่สามารถกดเล่นวิดีโอ กรอเวลา หรือเปิดเต็มจอเพื่อดูพฤติกรรมก่อน-หลังเกิดเหตุได้ทันที
4. หากต้องการนำไฟล์ไปใช้ภายนอก:
   - คลิกปุ่มสีแดง **`[ 📥 ดาวน์โหลดคลิป (.mp4) ]`** ที่อยู่ใต้เครื่องเล่นวิดีโอ
   - เบราว์เซอร์จะดาวน์โหลดไฟล์คลิปเหตุการณ์ขนาดเล็ก (เช่น `incident_6705...mp4`) ลงในเครื่องทันที
   - สามารถคัดลอกไฟล์ลง Flash Drive หรือส่งมอบให้เจ้าหน้าที่ตำรวจได้โดยไม่ต้องแปลงไฟล์

---

### กรณีที่ 2: ค้นหาผู้ต้องสงสัยจากลักษณะบุคคล (Semantic Search) และส่งออกคลิป
1. ไปที่เมนู **"ค้นหาเชิงความหมาย (Semantic Search)"**
2. พิมพ์คำอธิบายลักษณะบุคคลที่ต้องการหาในช่องค้นหา เช่น:
   - `"เสื้อแดง"`
   - `"เสื้อดำ กางเกงยีนส์ 2 คน"`
   - `"คนล้ม นอนลงกับพื้น"`
3. เมื่อระบบแสดงผลลัพธ์ช่วงเวลาที่ตรงกับการค้นหา:
   - **ดาวน์โหลดจากการ์ดผลลัพธ์:** คลิกปุ่ม **`[ 📥 โหลดคลิป ]`** บนการ์ดที่ต้องการ
   - **ดาวน์โหลดจากการ์ดไฮไลต์:** เมื่อกดคลิกที่การ์ดเพื่อเปิดเล่นวิดีโอ ในกล่อง *ข้อมูลที่ตรวจพบในช่วงเวลานี้* จะมีปุ่ม **`[ 📥 ดาวน์โหลดคลิปช่วงนี้ (.mp4) ]`**
4. ระบบจะตัดวิดีโอความยาว 15 วินาทีรอบช่วงเวลานั้นออกมาเป็นไฟล์ `.mp4` ให้ทันที

---

## 6. API Reference & ตัวอย่างการเชื่อมต่อ

### 1. สไลซ์และดาวน์โหลดคลิปจากผลค้นหา Semantic Search
```http
GET /api/semantic/export-clip?video_id={video_id}&start_sec={start_sec}&duration={duration}
```
**Parameters:**
- `video_id` (string, required): รหัสของวิดีโอในระบบ
- `start_sec` (float, required): วินาทีเริ่มต้นของช่วงคลิป
- `duration` (float, optional, default: 15.0): ความยาวคลิปที่ต้องการตัด (วินาที)

**Response:**
- `200 OK`: Binary Stream ของไฟล์ `.mp4`
- Headers:
  - `Content-Type: video/mp4`
  - `Content-Disposition: attachment; filename="clip_{video_id}_{start_sec}s_{duration}s.mp4"`

**ตัวอย่างคำสั่ง curl:**
```bash
curl -O -J "http://localhost:8000/api/semantic/export-clip?video_id=test_2eb1de185473434ab7f754c8c01b0660&start_sec=10&duration=15"
```

---

### 2. ดาวน์โหลดคลิปวิดีโอเหตุการณ์ย้อนหลัง (Incident Clip)
```http
GET /api/incidents/clip/{filename}?download={true|false}
```
**Parameters:**
- `filename` (string, required): ชื่อไฟล์คลิป เช่น `incident_a1b2c3d4e5f6.mp4`
- `download` (boolean, optional, default: false): หากเป็น `true` จะส่ง Header ให้เบราว์เซอร์บังคับดาวน์โหลดเป็นไฟล์แนบ

**ตัวอย่างคำสั่ง curl:**
```bash
curl -O -J "http://localhost:8000/api/incidents/clip/incident_a1b2c3d4e5f6.mp4?download=true"
```

---

## 7. การบริหารจัดการพื้นที่จัดเก็บ (Storage & Maintenance)

- **โฟลเดอร์จัดเก็บคลิป:** `backend/clips/`
- **อัตราการใช้พื้นที่ (Disk Usage):**
  - คลิปเหตุการณ์ความยาวประมาณ 9 วินาที (ภาพกว้าง 640–800 px) ขนาดขึ้นกับตัวเข้ารหัส: วัดได้ประมาณ **7–8 MB** ต่อคลิปเมื่อใช้ตัวเข้ารหัส H.264 ของ OpenCV บน Windows ส่วน ffmpeg/libx264 (`imageio-ffmpeg`) จะได้ไฟล์เล็กกว่านี้มาก
  - 1,000 เหตุการณ์ จะใช้พื้นที่ดิสก์ประมาณ **7–8 GB** เมื่อใช้ตัวเข้ารหัสของ OpenCV (น้อยกว่านี้มากเมื่อใช้ ffmpeg) ยังน้อยกว่าการเก็บวิดีโอสตรีมทั้งวันมาก
- **การล้างไฟล์เก่า (Data Retention):**
  - สามารถตั้ง cron job หรือสคริปต์ล้างคลิปที่มีอายุเกิน 30–90 วันตามนโยบาย PDPA และการรักษาความปลอดภัยของหน่วยงาน
