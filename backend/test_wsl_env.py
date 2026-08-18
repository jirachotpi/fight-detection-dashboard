import os
os.environ['TF_CPP_MIN_LOG_LEVEL'] = '3'
import tensorflow as tf
import cv2
import ultralytics
import fastapi
import uvicorn
import motor
import redis

print("==========================================")
print("Environment Test in WSL2:")
print("TensorFlow:", tf.__version__)
print("OpenCV:", cv2.__version__)
print("Ultralytics YOLO:", ultralytics.__version__)
print("FastAPI:", fastapi.__version__)
print("GPUs Available:", tf.config.list_physical_devices('GPU'))
print("==========================================")
