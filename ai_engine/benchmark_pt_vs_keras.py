import os
import sys
import time

os.environ['TF_CPP_MIN_LOG_LEVEL'] = '3'
import tensorflow as tf
try:
    tf.config.set_visible_devices([], 'GPU')
except Exception:
    pass

import torch
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from detector import ExactBiGRU

print("Loading models...", flush=True)
device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')

# 1. Keras model
keras_path = os.path.join(os.path.dirname(__file__), "models", "fight_detection_final_BiGRU_leatest.keras")
km = tf.keras.models.load_model(keras_path, compile=False)

# 2. PyTorch GPU model
pt_path = os.path.join(os.path.dirname(__file__), "models", "fight_detection_final_BiGRU_leatest_gpu.pt")
pt_model = ExactBiGRU(input_dim=9, hidden_dim=64).to(device)
pt_model.load_state_dict(torch.load(pt_path, map_location=device, weights_only=False))
pt_model.eval()

# Dummy input: (1, 64, 9)
x_np = np.random.randn(1, 64, 9).astype(np.float32)
x_torch = torch.from_numpy(x_np).to(device)

# Warmup
print("Warming up...", flush=True)
for _ in range(10):
    _ = km(x_np, training=False)
    with torch.no_grad():
        _ = pt_model(x_torch)
if torch.cuda.is_available():
    torch.cuda.synchronize()

N = 100
print(f"Benchmarking {N} runs...", flush=True)

# PyTorch GPU Benchmark
if torch.cuda.is_available():
    torch.cuda.synchronize()
t0 = time.perf_counter()
with torch.no_grad():
    for _ in range(N):
        _ = pt_model(x_torch)
    if torch.cuda.is_available():
        torch.cuda.synchronize()
t_pytorch = (time.perf_counter() - t0) / N * 1000

# Keras Benchmark
t0 = time.perf_counter()
for _ in range(N):
    _ = km(x_np, training=False)
t_keras = (time.perf_counter() - t0) / N * 1000

print("=" * 45, flush=True)
print(f"Inference Latency Benchmark (Batch size = 1 window)", flush=True)
print(f"Device: {device} ({torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'CPU'})", flush=True)
print(f"PyTorch .pt (GPU) : {t_pytorch:.3f} ms / window ({1000/t_pytorch:.0f} FPS)", flush=True)
print(f"Keras .keras (CPU): {t_keras:.3f} ms / window ({1000/t_keras:.0f} FPS)", flush=True)
print(f"Speedup          : {t_keras / t_pytorch:.1f}x FASTER! 🚀", flush=True)
print("=" * 45, flush=True)
