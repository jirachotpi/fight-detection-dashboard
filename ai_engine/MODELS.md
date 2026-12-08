# 📥 AI Model Files & Registry

โมเดล AI ในระบบ Fight Detection Dashboard รองรับทั้งรูปแบบ **PyTorch (.pt)** และ **Keras (.keras)**:

---

> **หมายเหตุ (ธ.ค. 2026):** ตัวเลขเดิมในไฟล์นี้คำนวณ Moving Average ข้ามทั้งชุดทดสอบ (ปนต่างวิดีโอ/ต่างคู่และใช้ข้อมูลในอนาคต) จึงสูงเกินจริง ตัวเลขด้านล่างคำนวณใหม่แบบเฉลี่ยย้อนหลัง (causal, W=7) ภายในคู่บุคคลเดียวกัน ด้วยสคริปต์ `scripts/pair_smoothing.py` ใน repo fight-detection-ml-pipeline

## ⚡ 1. โมเดลไวต่อเหตุสูงสุด: BiGRU v2.0 (PyTorch .pt + Moving Avg W=7) ⚡⭐
* **ไฟล์:** `ai_engine/models/fight_detection_final_BiGRU_leatest_gpu.pt` (และ `backend/models/`)
* **ชื่อที่แสดงบนเว็บ:** `BiGRU v2.0 SOTA (PyTorch .pt + Moving Avg W=7) — Recall: 96.4%, F1: 89.2% ⚡⭐`
* **สถาปัตยกรรม:** `BiGRU (PyTorch)`
* **ประสิทธิภาพ:**
  - **F1-Score:** **89.18%**
  - **Recall (ตรวจจับเหตุวิวาท):** **96.36%**
  - **Accuracy:** **96.74%**
  - **Precision:** **82.99%**
  - **AUC-ROC:** **0.9923**
  - วัดบนชุดทดสอบ `best_new` (67,820 หน้าต่าง) ซึ่ง **ไม่ใช่ชุดเดียวกับ v1.0** จึงเทียบตัวเลขกันตรง ๆ ไม่ได้
  - **ขนาดไฟล์:** **444 KB** (เล็กลง 3x เมื่อเทียบกับ Keras)
  - **ความเร็ว:** Latency ต่ำ และทำงานร่วมกับ PyTorch YOLO Pose ได้อย่างลื่นไหล
* **บทบาท:** เหมาะที่สุดสำหรับงานเฝ้าระวังความปลอดภัยแบบ Real-time ต้องการความไวสูงสุดและอัตราการจับเหตุวิวาทสูงสุด

---

## ⚡ 2. โมเดลทางเลือก: BiGRU v1.0 (PyTorch .pt + Moving Avg W=7) ⚡
* **ไฟล์:** `ai_engine/models/fight_detection_final_BiGRU_BEST_NOW2_gpu.pt` (และ `backend/models/`)
* **ชื่อที่แสดงบนเว็บ:** `BiGRU v1.0 SOTA (PyTorch .pt + Moving Avg W=7) — Acc: 96.8%, F1: 87.0% ⚡`
* **สถาปัตยกรรม:** `BiGRU (PyTorch)`
* **ประสิทธิภาพ:**
  - **Accuracy:** **96.79%**
  - **Precision (เตือนตรงจุด ลด False Alarm):** **87.14%**
  - **F1-Score:** **87.02%**
  - **Recall:** **86.91%**
  - **AUC-ROC:** **0.9807**
  - วัดบนชุดทดสอบ `FULL_DATA_step4_v2_olddata_NEW` (86,025 หน้าต่าง)
  - **ขนาดไฟล์:** **444 KB**
* **บทบาท:** เหมาะสำหรับสถานที่ที่ต้องการลดการแจ้งเตือนผิดพลาดให้เหลือน้อยที่สุด (เน้นชัวร์)

---

## 3. เวอร์ชัน Keras (.keras) ดั้งเดิม
* `ai_engine/models/fight_detection_final_BiGRU_leatest.keras` (1.31 MB)
* `ai_engine/models/fight_detection_final_BiGRU_BEST_NOW2.keras` (1.31 MB)
* ทำงานบน TensorFlow CPU สำหรับผู้ที่ต้องการรันด้วย Keras runtime

---

## 4. โครงสร้างโฟลเดอร์โมเดล
```
ai_engine/
  models/
    fight_detection_final_BiGRU_leatest_gpu.pt       ✅ (v2.0 PyTorch SOTA)
    fight_detection_final_BiGRU_BEST_NOW2_gpu.pt     ✅ (v1.0 PyTorch SOTA)
    fight_detection_final_BiGRU_gpu.pt               ✅ (Default PyTorch alias)
    fight_detection_final_BiGRU_leatest.keras        ✅ (v2.0 Keras SOTA)
    fight_detection_final_BiGRU_BEST_NOW2.keras      ✅ (v1.0 Keras SOTA)
    yolo11n-pose.pt                                  ✅ (YOLO Pose Tracker)
```
