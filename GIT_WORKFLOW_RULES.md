# 🌿 กฎการทำงานร่วมกับ Git (Git Branching & Team Workflow Guidelines)

เอกสารฉบับนี้เป็นข้อตกลงและกฎการทำงานสำหรับ **ทีมพัฒนาและ AI Agent** ในโครงการ **Fight Detection Dashboard**

---

## 📌 กฎเหล็กประจำทีม (Mandatory Rules)

1. **ห้ามทำงานบน Branch `main` โดยตรงเด็ดขาด** 🚫
   - ทุกๆ งาน (Feature, Bug Fix, Refactor, QA Remediation) **ต้องสร้างและแยก Branch ใหม่เสมอ**
   - ตั้งชื่อ Branch ให้สื่อถึงงานที่ทำชัดเจน เช่น `feature/xxx`, `fix/xxx`, `refactor/xxx`

2. **ต้องอัปเดตโค้ดและแจ้งวิธีก่อนเริ่มงาน (Before Work Procedures)** 🔄
   - ดึงโค้ดล่าสุดจาก `main` เสมอ (`git checkout main` และ `git pull origin main`)
   - สร้าง Branch ใหม่แยกออกมา (`git checkout -b <branch-name>`)
   - **ต้องสรุปขั้นตอน Git ชัดเจนแก่ผู้ใช้/เพื่อนในทีมก่อนเริ่มลงมือเขียนโค้ด**

3. **ต้อง Commit, Push และแจ้งวิธีหลังเสร็จงาน (After Work Procedures)** 📤
   - ตรวจสอบความถูกต้องและทดสอบ build ให้ผ่าน 100% (`npm run build`)
   - Stage และ Commit ด้วยข้อความสื่อความหมาย (Conventional Commit Message)
   - Push ขึ้น Remote Repository เพื่อให้เพื่อนร่วมทีมเห็นความเคลื่อนไหวทันที (`git push -u origin <branch-name>`)
   - **ต้องสรุปขั้นตอน Git ที่ได้ทำไป พร้อมแจ้งคำสั่ง Pull/Merge ให้แก่ผู้ใช้/ทีมอย่างชัดเจน**

---

## 🚀 ขั้นตอนปฏิบัติมาตรฐาน (Standard Operating Procedure)

### 1️⃣ ก่อนเริ่มทำงานทุกครั้ง (Before Starting Work)
ก่อนที่จะเริ่มแก้ไฟล์หรือเพิ่มฟีเจอร์ใดๆ จะต้องแจ้งคำสั่ง Git ที่ใช้แก่ผู้ใช้ดังนี้:

```bash
# 1. สลับไปหน้า main และดึงโค้ดล่าสุดจากเซิร์ฟเวอร์
git checkout main
git pull origin main

# 2. แยก Branch ใหม่สำหรับงานนี้
git checkout -b <type>/<task-description>
# ตัวอย่าง: git checkout -b feature/live-camera-stream
# ตัวอย่าง: git checkout -b fix/qa-system-fixes
```

---

### 2️⃣ หลังทำงานเสร็จทุกครั้ง (After Finishing Work)
เมื่อทำงานและทดสอบความถูกต้องเรียบร้อยแล้ว จะต้องแจ้งคำสั่ง Git ที่ดำเนินการไปดังนี้:

```bash
# 1. ตรวจสอบไฟล์ที่เปลี่ยนแปลงและรัน build เพื่อความมั่นใจ
git status
npm run build

# 2. เพิ่มไฟล์ทั้งหมดและ Commit พร้อมระบุคำอธิบายงาน
git add .
git commit -m "<type>(<scope>): <description>"

# 3. Push ขึ้น Remote Repository ให้เพื่อนในทีมเห็นทันที
git push -u origin <branch-name>

# 4. (ผู้ใช้/ทีม) เปิด Pull Request (PR) บน GitHub เพื่อ Merge เข้า main
```

---

## 🏷️ รูปแบบการตั้งชื่อ Branch และ Commit Message

### 🔹 การตั้งชื่อ Branch:
- `feature/<name>` : เพิ่มฟีเจอร์ใหม่ (เช่น `feature/live-camera-stream`)
- `fix/<name>`     : แก้ไขบัคหรือช่องโหว่ (เช่น `fix/qa-system-fixes`)
- `refactor/<name>`: ปรับปรุงโครงสร้างโค้ด
- `docs/<name>`    : แก้ไข/เพิ่มเอกสารคู่มือ

### 🔹 การเขียน Commit Message:
- `feat: ...` : เพิ่มฟีเจอร์ใหม่
- `fix: ...`  : แก้ไขบัค
- `docs: ...` : ปรับปรุงเอกสาร
- `style: ...`: ปรับปรุงหน้าตา UI / Theme
