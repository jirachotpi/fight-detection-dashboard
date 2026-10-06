FROM python:3.11-slim

WORKDIR /app

# Install system dependencies for OpenCV, FFmpeg, and health checks
RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1 \
    libglib2.0-0 \
    ffmpeg \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Install PyTorch (CPU fallback by default, CUDA auto-activates if GPU passthrough is enabled)
RUN pip install --no-cache-dir torch torchvision --index-url https://download.pytorch.org/whl/cpu

# Install Backend and AI dependencies
COPY backend/requirements.txt /app/backend-requirements.txt
RUN pip install --no-cache-dir -r /app/backend-requirements.txt \
    opencv-python-headless \
    ultralytics

# Copy Backend and AI Engine code
COPY backend /app/backend
COPY ai_engine /app/ai_engine

WORKDIR /app/backend

EXPOSE 8000

CMD ["python", "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
