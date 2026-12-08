import sys
if sys.stdout.encoding != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
        sys.stderr.reconfigure(encoding='utf-8')
    except Exception:
        pass
import asyncio
from datetime import datetime, timezone
from motor.motor_asyncio import AsyncIOMotorClient

async def update_ai_models():
    client = AsyncIOMotorClient('mongodb://localhost:27017', serverSelectionTimeoutMS=3000)
    db = client['fight_detection']
    
    print("Connecting to MongoDB fight_detection database...")
    
    models_data = [
        # 1. Best of Model 1 (v2.0 with Moving Average)
        {
            "filename": "fight_detection_final_BiGRU_leatest.keras",
            "display_name": "BiGRU v2.0 SOTA (Ablation Best + Moving Avg W=7) — F1: 89.2%, Recall: 96.4% ⭐",
            "architecture": "BiGRU",
            "metrics": {
                "accuracy": 0.9674,
                "f1_fight": 0.8918,
                "recall_fight": 0.9636,
                "precision_fight": 0.8299,
                "auc_roc": 0.9923
            },
            "is_active": True,
            "sequence_length": 64,
            "num_features": 9,
            "file_size_mb": 1.31,
            "uploaded_at": datetime.now(timezone.utc),
            "uploaded_by": "Ablation Study (Dimension 5)"
        },
        # 2. Best of Model 2 (v1.0 BEST_NOW2 with Moving Average)
        {
            "filename": "fight_detection_final_BiGRU_BEST_NOW2.keras",
            "display_name": "BiGRU v1.0 SOTA (Ablation Best + Moving Avg W=7) — Acc: 96.8%, F1: 87.0%",
            "architecture": "BiGRU",
            "metrics": {
                "accuracy": 0.9679,
                "f1_fight": 0.8702,
                "recall_fight": 0.8691,
                "precision_fight": 0.8714,
                "auc_roc": 0.9807
            },
            "is_active": False,
            "sequence_length": 64,
            "num_features": 9,
            "file_size_mb": 1.31,
            "uploaded_at": datetime.now(timezone.utc),
            "uploaded_by": "Ablation Study (Dimension 5)"
        },
        # 3. Model 1 Standard (Raw Frame Baseline)
        {
            "filename": "fight_detection_final_BiGRU_leatest.keras",
            "display_name": "BiGRU v2.0 Standard (Raw Baseline - Recall 95%, F1 87%)",
            "architecture": "BiGRU",
            "metrics": {
                "accuracy": 0.9596,
                "f1_fight": 0.8675,
                "recall_fight": 0.9484,
                "precision_fight": 0.7993,
                "auc_roc": 0.9923
            },
            "is_active": False,
            "sequence_length": 64,
            "num_features": 9,
            "file_size_mb": 1.31,
            "uploaded_at": datetime.now(timezone.utc),
            "uploaded_by": "Baseline Benchmark"
        },
        # 4. Model 2 Standard (Raw Frame Baseline)
        {
            "filename": "fight_detection_final_BiGRU_BEST_NOW2.keras",
            "display_name": "BiGRU v1.0 Standard (Raw Baseline - Precision 81%, F1 83%)",
            "architecture": "BiGRU",
            "metrics": {
                "accuracy": 0.9567,
                "f1_fight": 0.8285,
                "recall_fight": 0.8450,
                "precision_fight": 0.8126,
                "auc_roc": 0.9807
            },
            "is_active": False,
            "sequence_length": 64,
            "num_features": 9,
            "file_size_mb": 1.31,
            "uploaded_at": datetime.now(timezone.utc),
            "uploaded_by": "Baseline Benchmark"
        }
    ]
    
    # Remove older cluttered documents to maintain clean registry
    await db.ai_models.delete_many({})
    
    # Insert all 4 configured models
    await db.ai_models.insert_many(models_data)
    print("✅ Inserted all Ablation Best and Standard models successfully!")

    print("\n📋 All Models in MongoDB Registry:")
    all_models = await db.ai_models.find({}).to_list(100)
    for m in all_models:
        status = "🟢 [ACTIVE]" if m.get("is_active") else "⚪ [INACTIVE]"
        metrics = m.get("metrics", {})
        acc = f"{metrics.get('accuracy',0)*100:.2f}%"
        f1 = f"{metrics.get('f1_fight',0)*100:.2f}%"
        rec = f"{metrics.get('recall_fight',0)*100:.2f}%"
        prec = f"{metrics.get('precision_fight',0)*100:.2f}%"
        print(f" {status} {m.get('display_name')}")
        print(f"      File: {m.get('filename')} | Acc: {acc} | F1: {f1} | Rec: {rec} | Prec: {prec}")

if __name__ == "__main__":
    asyncio.run(update_ai_models())
