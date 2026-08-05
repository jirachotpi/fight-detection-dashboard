# 📥 AI Model Files

โมเดล AI ไม่ได้อยู่ใน GitHub (ไฟล์ใหญ่เกินไป)

## วิธีดาวน์โหลด

### โมเดลที่แนะนำ: BiGRU Best (Mar 12) ⭐
| | ค่า |
|---|---|
| Accuracy | 95.96% |
| AUC-ROC | 0.9923 |
| Fight Recall | 95% |
| ขนาดไฟล์ | ~1.37 MB |

**ดาวน์โหลด:**
> [ลิงก์ดาวน์โหลด — อัปเดต link จาก Google Drive/Hugging Face]

วางไฟล์ที่ดาวน์โหลดมาไว้ที่:
```
ai_engine/models/fight_detection_final_BiGRU_leatest.keras
```

## YOLO Model
```bash
# ดาวน์โหลดอัตโนมัติเมื่อรัน worker ครั้งแรก
# หรือดาวน์โหลดล่วงหน้า:
python -c "from ultralytics import YOLO; YOLO('yolo11n-pose.pt')"
```
วางไว้ที่: `ai_engine/models/yolo11n-pose.pt`

## หลังดาวน์โหลด
โครงสร้างควรเป็น:
```
ai_engine/
  models/
    fight_detection_final_BiGRU_leatest.keras  ✅
    yolo11n-pose.pt                             ✅
```
