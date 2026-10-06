# 📥 AI Model Files & Registry

โมเดล AI ในระบบ Fight Detection Dashboard รองรับทั้งรูปแบบ **PyTorch (.pt)** และ **Keras (.keras)**:

---

## ⚡ 1. โมเดลแนะนำสูงสุด: BiGRU v2.0 SOTA (PyTorch .pt + Moving Avg W=7) ⚡⭐
* **ไฟล์:** `ai_engine/models/fight_detection_final_BiGRU_leatest_gpu.pt` (และ `backend/models/`)
* **ชื่อที่แสดงบนเว็บ:** `BiGRU v2.0 SOTA (PyTorch .pt + Moving Avg W=7) — Recall: 97.2%, F1: 90.2% ⚡⭐`
* **สถาปัตยกรรม:** `BiGRU (PyTorch)`
* **ประสิทธิภาพ:**
  - **F1-Score:** **90.19%** (Ablation Study SOTA)
  - **Recall (ตรวจจับเหตุวิวาท):** **97.19%** (ไม่หลุดรอดสายตา)
  - **Accuracy:** **97.05%**
  - **Precision:** **84.12%**
  - **AUC-ROC:** **0.9923**
  - **ขนาดไฟล์:** **444 KB** (เล็กลง 3x เมื่อเทียบกับ Keras)
  - **ความเร็ว:** Latency ต่ำ และทำงานร่วมกับ PyTorch YOLO Pose ได้อย่างลื่นไหล
* **บทบาท:** เหมาะที่สุดสำหรับงานเฝ้าระวังความปลอดภัยแบบ Real-time ต้องการความไวสูงสุดและอัตราการจับเหตุวิวาทสูงสุด

---

## ⚡ 2. โมเดลทางเลือกแม่นยำสูง: BiGRU v1.0 SOTA (PyTorch .pt + Moving Avg W=7) ⚡
* **ไฟล์:** `ai_engine/models/fight_detection_final_BiGRU_BEST_NOW2_gpu.pt` (และ `backend/models/`)
* **ชื่อที่แสดงบนเว็บ:** `BiGRU v1.0 SOTA (PyTorch .pt + Moving Avg W=7) — Acc: 97.4%, Precision: 90.6% ⚡`
* **สถาปัตยกรรม:** `BiGRU (PyTorch)`
* **ประสิทธิภาพ:**
  - **Accuracy:** **97.35%** (ความแม่นยำรวมสูงสุด)
  - **Precision (เตือนตรงจุด ลด False Alarm):** **90.55%**
  - **F1-Score:** **89.14%**
  - **Recall:** **87.77%**
  - **AUC-ROC:** **0.9807**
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
