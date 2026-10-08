# -*- coding: utf-8 -*-
"""
Multimodal Multilingual CLIP Engine
===================================
Provides deep learning zero-shot text-to-image and image-to-text semantic embedding
using sentence-transformers/clip-ViT-B-32-multilingual-v1.
Supports 50+ languages natively, including Thai (ไทย) and English.
"""

import os
import logging
from typing import List, Union, Optional
import numpy as np
from PIL import Image

logger = logging.getLogger(__name__)

# Singleton instance
_clip_engine_instance = None


class MultimodalClipEngine:
    def __init__(
        self,
        img_model_name: str = "clip-ViT-B-32",
        text_model_name: str = "sentence-transformers/clip-ViT-B-32-multilingual-v1",
        cache_folder: Optional[str] = None,
        device: Optional[str] = None
    ):
        """
        เครื่องยนต์ Multimodal Multilingual CLIP สำหรับงานสืบค้นภาพและวิดีโอเชิงความหมาย
        - Image Model: clip-ViT-B-32 (สกัดภาพเป็น 512-dim vector)
        - Text Model: clip-ViT-B-32-multilingual-v1 (สกัดข้อความไทย/อังกฤษเป็น 512-dim vector ใน space เดียวกัน)
        """
        import torch
        from sentence_transformers import SentenceTransformer

        if device is None:
            self.device = "cuda" if torch.cuda.is_available() else "cpu"
        else:
            self.device = device

        if cache_folder is None:
            base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
            self.cache_folder = os.path.join(base_dir, "ai_engine", "models", "clip_multilingual")
        else:
            self.cache_folder = cache_folder

        os.makedirs(self.cache_folder, exist_ok=True)

        logger.info(f"Loading Image CLIP: {img_model_name}...")
        self.img_model = SentenceTransformer(img_model_name, cache_folder=self.cache_folder, device=self.device)

        logger.info(f"Loading Multilingual Text CLIP: {text_model_name}...")
        self.text_model = SentenceTransformer(text_model_name, cache_folder=self.cache_folder, device=self.device)

        logger.info("[CLIP] Multimodal Multilingual CLIP loaded successfully! (512-dim shared space)")

    def encode_image(self, image: Union[Image.Image, np.ndarray]) -> List[float]:
        """
        แปลงรูปภาพ (PIL Image หรือ OpenCV BGR array) เป็นเวกเตอร์ 512 มิติ (Normalized L2)
        """
        if isinstance(image, np.ndarray):
            import cv2
            if len(image.shape) == 3 and image.shape[2] == 3:
                rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
                image = Image.fromarray(rgb)
            else:
                image = Image.fromarray(image)

        emb = self.img_model.encode(image, convert_to_numpy=True, normalize_embeddings=True)
        return emb.astype(float).tolist()

    def encode_images_batch(self, images: List[Union[Image.Image, np.ndarray]], batch_size: int = 16) -> List[List[float]]:
        """
        แปลงรูปภาพเป็นชุด (Batch) เพื่อเพิ่มความเร็วในการประมวลผล
        """
        pil_images = []
        for img in images:
            if isinstance(img, np.ndarray):
                import cv2
                if len(img.shape) == 3 and img.shape[2] == 3:
                    rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
                    pil_images.append(Image.fromarray(rgb))
                else:
                    pil_images.append(Image.fromarray(img))
            else:
                pil_images.append(img)

        embs = self.img_model.encode(pil_images, batch_size=batch_size, convert_to_numpy=True, normalize_embeddings=True)
        return [e.astype(float).tolist() for e in embs]

    def encode_text(self, text: str) -> List[float]:
        """
        แปลงข้อความค้นหา (ภาษาไทยหรืออังกฤษ) เป็นเวกเตอร์ 512 มิติ (Normalized L2)
        """
        emb = self.text_model.encode(text.strip(), convert_to_numpy=True, normalize_embeddings=True)
        return emb.astype(float).tolist()

    @staticmethod
    def compute_similarity(
        query_emb: Union[List[float], np.ndarray],
        doc_embs: Union[List[List[float]], np.ndarray]
    ) -> np.ndarray:
        """
        คำนวณ Cosine Similarity ระหว่าง Query 1 เวกเตอร์ กับ Segment เวกเตอร์ N รายการ
        คืนค่าอาร์เรย์ของคะแนนความเหมือน [-1.0, 1.0]
        """
        q = np.array(query_emb, dtype=np.float32)
        docs = np.array(doc_embs, dtype=np.float32)

        if docs.ndim == 1:
            docs = docs.reshape(1, -1)

        # เนื่องจากเวกเตอร์ถูก L2 Normalized มาแล้ว Dot product = Cosine Similarity ทันที
        scores = np.dot(docs, q)
        return scores


def get_clip_engine() -> MultimodalClipEngine:
    """
    รับอินสแตนซ์ของ MultimodalClipEngine แบบ Singleton
    """
    global _clip_engine_instance
    if _clip_engine_instance is None:
        _clip_engine_instance = MultimodalClipEngine()
    return _clip_engine_instance
