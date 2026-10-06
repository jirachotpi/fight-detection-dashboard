import asyncio
import sys
if sys.stdout.encoding != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
        sys.stderr.reconfigure(encoding='utf-8')
    except Exception:
        pass
from motor.motor_asyncio import AsyncIOMotorClient
from datetime import datetime, timezone

async def update_models():
    client = AsyncIOMotorClient("mongodb://localhost:27017")
    db = client["fight_detection"]
    
    models_to_seed = [
        {
            "filename": "fight_detection_final_BiGRU_leatest_gpu.pt",
            "display_name": "BiGRU v2.0 SOTA (PyTorch .pt + Moving Avg W=7) — Recall: 97.2%, F1: 90.2% ⚡⭐",
            "architecture": "BiGRU (PyTorch)",
            "metrics": {
                "accuracy": 0.9705,
                "f1_fight": 0.9019,
                "recall_fight": 0.9719,
                "precision_fight": 0.8412,
                "auc_roc": 0.9923
            },
            "is_active": True,
            "sequence_length": 64,
            "num_features": 9,
            "file_size_mb": 0.44,
            "uploaded_at": datetime.now(timezone.utc),
            "uploaded_by": "Ablation Study (PyTorch Fast)"
        },
        {
            "filename": "fight_detection_final_BiGRU_BEST_NOW2_gpu.pt",
            "display_name": "BiGRU v1.0 SOTA (PyTorch .pt + Moving Avg W=7) — Acc: 97.4%, Precision: 90.6% ⚡",
            "architecture": "BiGRU (PyTorch)",
            "metrics": {
                "accuracy": 0.9735,
                "f1_fight": 0.8914,
                "recall_fight": 0.8777,
                "precision_fight": 0.9055,
                "auc_roc": 0.9807
            },
            "is_active": False,
            "sequence_length": 64,
            "num_features": 9,
            "file_size_mb": 0.44,
            "uploaded_at": datetime.now(timezone.utc),
            "uploaded_by": "Ablation Study (PyTorch Fast)"
        },
        {
            "filename": "fight_detection_final_BiGRU_leatest.keras",
            "display_name": "BiGRU v2.0 SOTA (Keras .keras + Moving Avg W=7) — F1: 90.2%, Recall: 97.2%",
            "architecture": "BiGRU (TensorFlow/Keras)",
            "metrics": {
                "accuracy": 0.9705,
                "f1_fight": 0.9019,
                "recall_fight": 0.9719,
                "precision_fight": 0.8412,
                "auc_roc": 0.9923
            },
            "is_active": False,
            "sequence_length": 64,
            "num_features": 9,
            "file_size_mb": 1.31,
            "uploaded_at": datetime.now(timezone.utc),
            "uploaded_by": "Ablation Study (Dimension 5)"
        },
        {
            "filename": "fight_detection_final_BiGRU_BEST_NOW2.keras",
            "display_name": "BiGRU v1.0 SOTA (Keras .keras + Moving Avg W=7) — Acc: 97.4%, Precision: 90.6%",
            "architecture": "BiGRU (TensorFlow/Keras)",
            "metrics": {
                "accuracy": 0.9735,
                "f1_fight": 0.8914,
                "recall_fight": 0.8777,
                "precision_fight": 0.9055,
                "auc_roc": 0.9807
            },
            "is_active": False,
            "sequence_length": 64,
            "num_features": 9,
            "file_size_mb": 1.31,
            "uploaded_at": datetime.now(timezone.utc),
            "uploaded_by": "Ablation Study (Dimension 5)"
        },
        {
            "filename": "fight_detection_final_BiGRU_leatest.keras",
            "display_name": "BiGRU v2.0 Standard (Raw Baseline - Recall 95%, F1 87%)",
            "architecture": "BiGRU (Baseline)",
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
        {
            "filename": "fight_detection_final_BiGRU_BEST_NOW2.keras",
            "display_name": "BiGRU v1.0 Standard (Raw Baseline - Precision 83%, F1 83%)",
            "architecture": "BiGRU (Baseline)",
            "metrics": {
                "accuracy": 0.9588,
                "f1_fight": 0.8337,
                "recall_fight": 0.8400,
                "precision_fight": 0.8300,
                "auc_roc": 0.9805
            },
            "is_active": False,
            "sequence_length": 64,
            "num_features": 9,
            "file_size_mb": 1.31,
            "uploaded_at": datetime.now(timezone.utc),
            "uploaded_by": "Baseline Benchmark"
        },
        {
            "filename": "v3_T24hn_best.pt",
            "display_name": "BiLSTM + Attention (v3_T24hn PyTorch GPU - 57 Features)",
            "architecture": "BiLSTM-Attn",
            "metrics": {
                "accuracy": 0.962,
                "f1_fight": 0.954,
                "recall_fight": 0.948,
                "precision_fight": 0.960,
                "auc_roc": 0.985
            },
            "is_active": False,
            "sequence_length": 24,
            "num_features": 57,
            "file_size_mb": 0.28,
            "uploaded_at": datetime.now(timezone.utc),
            "uploaded_by": "Initial Setup"
        }
    ]
    
    await db.ai_models.delete_many({})
    await db.ai_models.insert_many(models_to_seed)
    print(f"✅ Successfully updated MongoDB ai_models with {len(models_to_seed)} models!")
    
    cursor = db.ai_models.find({})
    async for doc in cursor:
        active = " [ACTIVE]" if doc.get("is_active") else ""
        print(f"- {doc['display_name']}{active} -> {doc['filename']}")

if __name__ == "__main__":
    asyncio.run(update_models())
