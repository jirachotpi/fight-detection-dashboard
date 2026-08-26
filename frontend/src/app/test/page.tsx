"use client";

import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import type { AIModel } from "@/types";
import {
  FlaskConical,
  UploadCloud,
  FileVideo,
  Play,
  Pause,
  Square,
  CheckCircle2,
  AlertOctagon,
  Activity,
  Clock,
  Loader2,
  Sliders,
  Tv,
  Radio,
  RefreshCw,
  Eye,
  Cpu,
  Maximize2,
  Minimize2
} from "lucide-react";

interface Detection {
  frame: number;
  time_seconds: number;
  time_label: string;
  track_ids: number[];
  confidence: number;
  model_used: string;
}

interface TestResult {
  total_fights: number;
  detections: Detection[];
  duration_seconds: number;
  total_frames: number;
  error?: string;
}

declare global {
  interface Window {
    __ACTIVE_TEST_TASK?: {
      promise: Promise<any>;
      fileName: string;
      mode: "stream" | "report";
      threshold: number;
      modelId?: string;
    };
  }
}

export default function TestPage() {
  const [file, setFile] = useState<File | null>(null);
  const [fileName, setFileName] = useState<string>("");
  const [threshold, setThreshold] = useState(0.5);
  const [mode, setMode] = useState<"stream" | "report">("stream");
  const [streamUrl, setStreamUrl] = useState<string | null>(null);
  const [result, setResult] = useState<TestResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [dragOver, setDragOver] = useState(false);
  
  // Model state
  const [models, setModels] = useState<AIModel[]>([]);
  const [activeModel, setActiveModel] = useState<AIModel | null>(null);
  const [selectedModelId, setSelectedModelId] = useState<string>("");

  // Video Player Controls & Sizing
  const [isPaused, setIsPaused] = useState(false);
  const [streamReady, setStreamReady] = useState(false);
  const [playerSize, setPlayerSize] = useState<"compact" | "medium" | "large">("medium");

  useEffect(() => {
    Promise.allSettled([
      api.models.list(),
      api.models.active()
    ]).then(([modelsRes, activeRes]) => {
      if (modelsRes.status === "fulfilled") {
        setModels(modelsRes.value);
      }
      if (activeRes.status === "fulfilled") {
        setActiveModel(activeRes.value);
        setSelectedModelId(prev => prev || activeRes.value.id);
      }
    });
  }, []);

  // Restore session & attach to background task on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const savedUrl = sessionStorage.getItem("test_stream_url");
      const savedResult = sessionStorage.getItem("test_result");
      const savedMode = sessionStorage.getItem("test_mode") as "stream" | "report" | null;
      const savedFileName = sessionStorage.getItem("test_file_name");
      const savedModelId = sessionStorage.getItem("test_model_id");
      const isStillLoading = sessionStorage.getItem("test_loading") === "true";

      if (savedUrl) setStreamUrl(savedUrl);
      if (savedResult) setResult(JSON.parse(savedResult));
      if (savedMode) setMode(savedMode);
      if (savedFileName) setFileName(savedFileName);
      if (savedModelId) setSelectedModelId(savedModelId);

      // Re-attach to background task if still running
      if (window.__ACTIVE_TEST_TASK) {
        setLoading(true);
        setFileName(window.__ACTIVE_TEST_TASK.fileName);
        setMode(window.__ACTIVE_TEST_TASK.mode);
        if (window.__ACTIVE_TEST_TASK.modelId) {
          setSelectedModelId(window.__ACTIVE_TEST_TASK.modelId);
        }
        window.__ACTIVE_TEST_TASK.promise
          .then((res) => {
            if (window.__ACTIVE_TEST_TASK?.mode === "stream") {
              setStreamUrl(res);
            } else {
              setResult(res);
            }
          })
          .catch((err) => {
            setError(err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการประมวลผลเบื้องหลัง");
          })
          .finally(() => {
            setLoading(false);
            sessionStorage.removeItem("test_loading");
          });
      } else if (isStillLoading) {
        sessionStorage.removeItem("test_loading");
        setLoading(false);
      }
    } catch {}
  }, []);

  function clearSession() {
    delete window.__ACTIVE_TEST_TASK;
    sessionStorage.removeItem("test_stream_url");
    sessionStorage.removeItem("test_result");
    sessionStorage.removeItem("test_mode");
    sessionStorage.removeItem("test_file_name");
    sessionStorage.removeItem("test_loading");
    sessionStorage.removeItem("test_model_id");
    setStreamUrl(null);
    setResult(null);
    setFile(null);
    setFileName("");
    setError("");
    setLoading(false);
    setIsPaused(false);
    setStreamReady(false);
  }

  function handleStopStream() {
    setStreamUrl(null);
    setIsPaused(false);
    setStreamReady(false);
    sessionStorage.removeItem("test_stream_url");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setLoading(true);
    setError("");
    setFileName(file.name);
    setIsPaused(false);
    setStreamReady(false);

    sessionStorage.setItem("test_file_name", file.name);
    sessionStorage.setItem("test_mode", mode);
    sessionStorage.setItem("test_model_id", selectedModelId);
    sessionStorage.setItem("test_loading", "true");

    if (mode === "stream") {
      const taskPromise = (async () => {
        const formData = new FormData();
        formData.append("file", file);
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
        const res = await fetch(`${apiUrl}/api/stream/upload`, {
          method: "POST",
          body: formData
        });
        if (!res.ok) throw new Error("ไม่สามารถอัปโหลดวิดีโอเพื่อเล่นสดได้");
        const data = await res.json();
        
        let url = `${apiUrl}/api/stream/video?video_path=${encodeURIComponent(data.video_path)}&threshold=${threshold}`;
        if (selectedModelId) {
          url += `&model_id=${encodeURIComponent(selectedModelId)}`;
        }
        url += `&t=${Date.now()}`;

        sessionStorage.setItem("test_stream_url", url);
        sessionStorage.removeItem("test_loading");
        return url;
      })();

      window.__ACTIVE_TEST_TASK = {
        promise: taskPromise,
        fileName: file.name,
        mode: "stream",
        threshold,
        modelId: selectedModelId
      };

      try {
        const url = await taskPromise;
        setStreamUrl(url);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการโหลดวิดีโอสด");
      } finally {
        setLoading(false);
        sessionStorage.removeItem("test_loading");
      }
    } else {
      const taskPromise = (async () => {
        const res = await api.incidents.testVideo(file, selectedModelId || undefined, threshold);
        sessionStorage.setItem("test_result", JSON.stringify(res));
        sessionStorage.removeItem("test_loading");
        return res as TestResult;
      })();

      window.__ACTIVE_TEST_TASK = {
        promise: taskPromise,
        fileName: file.name,
        mode: "report",
        threshold,
        modelId: selectedModelId
      };

      try {
        const res = await taskPromise;
        setResult(res);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการประมวลผล");
      } finally {
        setLoading(false);
        sessionStorage.removeItem("test_loading");
      }
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const dropped = e.dataTransfer.files[0];
    if (dropped && dropped.type.startsWith("video/")) {
      setFile(dropped);
      setStreamUrl(null);
      setResult(null);
    }
  }

  // Player container width class
  const playerWidthClass =
    playerSize === "compact" ? "max-w-xl mx-auto" :
    playerSize === "medium" ? "max-w-3xl mx-auto" : "w-full";

  return (
    <div className="w-full space-y-6">
      {/* Title */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FlaskConical className="w-5 h-5 text-red-500" />
            <span>ห้องทดสอบวิเคราะห์วิดีโอ (Video Test Laboratory)</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 font-mono">REAL-TIME VIDEO STREAMING & AI INFERENCE</p>
        </div>

        {(streamUrl || result) && (
          <button
            type="button"
            onClick={clearSession}
            className="px-3.5 py-2 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 hover:border-red-500/50 text-slate-600 dark:text-zinc-400 hover:text-red-500 dark:hover:text-red-400 rounded-xl text-xs font-medium transition-all flex items-center gap-1.5 shadow-sm"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>เริ่มทดสอบใหม่</span>
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Mode Selector */}
        <div className="grid grid-cols-2 gap-3 bg-slate-100 dark:bg-zinc-950 p-1.5 rounded-2xl border border-slate-200 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => setMode("stream")}
            className={`py-3 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
              mode === "stream"
                ? "bg-gradient-to-r from-red-600 to-red-700 text-white shadow-md shadow-red-500/20"
                : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-zinc-900"
            }`}
          >
            <Radio className={`w-4 h-4 ${mode === "stream" ? "animate-pulse text-white" : ""}`} />
            <span>เล่นวิดีโอสดแบบ Real-Time (Live Detection)</span>
          </button>

          <button
            type="button"
            onClick={() => setMode("report")}
            className={`py-3 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
              mode === "report"
                ? "bg-gradient-to-r from-red-600 to-red-700 text-white shadow-md shadow-red-500/20"
                : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-zinc-900"
            }`}
          >
            <Activity className="w-4 h-4" />
            <span>สรุปรายงานย้อนหลังทั้งไฟล์ (Full Summary)</span>
          </button>
        </div>

        {/* Drop Zone */}
        <div
          onDragOver={e => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => document.getElementById("video-upload")?.click()}
          className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all ${
            dragOver ? "border-red-500 bg-red-50 dark:bg-red-950/20 shadow-xl" :
            file ? "border-emerald-500/60 bg-emerald-50 dark:bg-emerald-950/20" :
            "border-slate-300 dark:border-zinc-800 hover:border-slate-400 dark:hover:border-zinc-700 bg-white dark:bg-zinc-950 hover:bg-slate-50 dark:hover:bg-zinc-900 shadow-sm"
          }`}
        >
          <input
            id="video-upload"
            type="file"
            accept="video/*"
            className="hidden"
            onChange={e => { setFile(e.target.files?.[0] || null); setStreamUrl(null); setResult(null); }}
          />

          <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 flex items-center justify-center mx-auto mb-3">
            {file ? (
              <FileVideo className="w-7 h-7 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <UploadCloud className="w-7 h-7 text-slate-400 dark:text-zinc-500" />
            )}
          </div>

          {file ? (
            <div className="space-y-1">
              <p className="text-emerald-600 dark:text-emerald-400 font-medium text-sm">{file.name}</p>
              <p className="text-slate-500 dark:text-zinc-400 text-xs font-mono">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
            </div>
          ) : (
            <div className="space-y-1">
              <p className="text-slate-800 dark:text-zinc-200 font-medium text-sm">ลากไฟล์วิดีโอมาวางที่นี่เพื่อเริ่มต้น</p>
              <p className="text-slate-500 dark:text-zinc-400 text-xs">หรือคลิกเพื่อเลือกไฟล์วิดีโอจากเครื่อง</p>
              <p className="text-slate-400 dark:text-zinc-600 text-[10px] font-mono pt-1">SUPPORTED FORMATS: .MP4, .AVI, .MOV, .MKV</p>
            </div>
          )}
        </div>

        {/* Options (Model Selection & Threshold) */}
        <div className="bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-5 space-y-4 shadow-sm">
          {/* Model Selection Dropdown */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-zinc-300 flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-red-500" />
                <span>เลือก AI Model สำหรับทดสอบ (จากหน้าตั้งค่าระบบ):</span>
              </span>
              {activeModel && (
                <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-mono">
                  [Active] {activeModel.display_name}
                </span>
              )}
            </label>
            <select
              value={selectedModelId}
              onChange={e => setSelectedModelId(e.target.value)}
              className="w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-white rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-red-500/50 font-medium"
            >
              <option value="yolo_only">
                [Benchmark] เฉพาะ YOLO11 Pose (ไม่ใช้โมเดลตรวจจับการต่อสู้ — โหมดความเร็วสูงสุด)
              </option>
              {models.map(m => (
                <option key={m.id} value={m.id}>
                  {m.display_name} — {m.architecture} {m.is_active ? "[Active ในระบบ]" : ""} ({m.filename})
                </option>
              ))}
            </select>
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-zinc-900 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-700 dark:text-zinc-300 flex items-center gap-2">
                <Sliders className="w-4 h-4 text-slate-500 dark:text-zinc-400" />
                <span>กำหนดเกณฑ์ตัดสิน (Confidence Threshold):</span>
              </label>
              <span className="font-mono text-red-600 dark:text-red-400 font-bold text-sm">{(threshold * 100).toFixed(0)}%</span>
            </div>

            <input
              type="range"
              min={0.1}
              max={0.95}
              step={0.05}
              value={threshold}
              onChange={e => setThreshold(parseFloat(e.target.value))}
              className="w-full accent-red-500"
            />

            <div className="flex justify-between text-[10px] font-mono text-slate-500 dark:text-zinc-400">
              <span>10% (ความไวสูง)</span>
              <span>95% (ความเข้มงวดสูง)</span>
            </div>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/50 text-red-600 dark:text-red-400 px-4 py-3 rounded-2xl text-xs">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={!file || loading}
          className={`w-full py-3.5 font-semibold text-xs rounded-xl transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-md flex items-center justify-center gap-2 ${
            loading
              ? "bg-slate-700 text-white cursor-wait"
              : (streamUrl && mode === "stream")
              ? "bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 text-white shadow-emerald-500/20 ring-2 ring-emerald-500/30"
              : "bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 text-white shadow-red-500/20"
          }`}
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>กำลังอัปโหลดวิดีโอและเริ่มประมวลผล AI...</span>
            </>
          ) : (streamUrl && mode === "stream") ? (
            <>
              <Radio className="w-4 h-4 animate-pulse text-emerald-200" />
              <span>กำลังเล่นวิดีโอสด Real-Time (กดอีกครั้งเพื่อเริ่มเล่นใหม่)</span>
            </>
          ) : (
            <>
              <Play className="w-4 h-4 fill-current" />
              <span>{mode === "stream" ? "เริ่มเล่นวิดีโอและตรวจจับแบบ Real-Time" : "เริ่มวิเคราะห์สรุปผลทั้งวิดีโอ"}</span>
            </>
          )}
        </button>
      </form>

      {/* Real-time Stream Video Player */}
      {mode === "stream" && streamUrl && (
        <div className={`transition-all duration-300 ${playerWidthClass}`}>
          <div className="bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-5 space-y-4 shadow-xl">
            {/* Player Header & Resizer Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-zinc-800 pb-3">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Radio className="w-4 h-4 text-red-500 animate-pulse" />
                <span>เครื่องเล่นวิดีโอสด Real-time</span>
              </h2>

              {/* Player Size Selector */}
              <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-zinc-900 p-1 rounded-xl border border-slate-200 dark:border-zinc-800">
                <span className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 px-1.5">ขนาดจอ:</span>
                <button
                  type="button"
                  onClick={() => setPlayerSize("compact")}
                  className={`px-2 py-1 rounded-lg text-[11px] font-mono transition-all ${
                    playerSize === "compact"
                      ? "bg-white dark:bg-zinc-800 text-slate-900 dark:text-white font-bold shadow-sm"
                      : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  กะทัดรัด
                </button>
                <button
                  type="button"
                  onClick={() => setPlayerSize("medium")}
                  className={`px-2 py-1 rounded-lg text-[11px] font-mono transition-all ${
                    playerSize === "medium"
                      ? "bg-white dark:bg-zinc-800 text-slate-900 dark:text-white font-bold shadow-sm"
                      : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  มาตรฐาน
                </button>
                <button
                  type="button"
                  onClick={() => setPlayerSize("large")}
                  className={`px-2 py-1 rounded-lg text-[11px] font-mono transition-all ${
                    playerSize === "large"
                      ? "bg-white dark:bg-zinc-800 text-slate-900 dark:text-white font-bold shadow-sm"
                      : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  กว้างสุด
                </button>
              </div>
            </div>

            {/* Video Viewport Container */}
            <div className="relative aspect-video bg-black rounded-xl overflow-hidden border border-zinc-800 shadow-2xl flex items-center justify-center group">
              {/* Stream Buffering/Loading Indicator */}
              {/* Live MJPEG Stream Element */}
              {!isPaused ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={streamUrl}
                  alt="Real-Time Detection Stream"
                  className="w-full h-full object-contain"
                  onError={() => {
                    setError("เกิดข้อผิดพลาดในการโหลด Live Stream กรุณากดทดสอบใหม่อีกครั้ง");
                  }}
                />
              ) : (
                <div className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center space-y-3 z-10">
                  <div className="w-12 h-12 rounded-full bg-red-600/20 border border-red-500 flex items-center justify-center text-red-500 animate-pulse">
                    <Pause className="w-6 h-6" />
                  </div>
                  <p className="text-xs font-mono text-zinc-300 font-bold tracking-wider">PAUSED (หยุดชั่วคราว)</p>
                  <button
                    type="button"
                    onClick={() => setIsPaused(false)}
                    className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-medium flex items-center gap-1.5 shadow-lg transition-all"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>เล่นต่อ (Resume)</span>
                  </button>
                </div>
              )}

              {/* HUD Status Badge */}
              <div className="absolute top-3 left-3 bg-black/80 backdrop-blur-md px-3 py-1.5 rounded-lg border border-red-500/40 text-[11px] font-mono text-red-400 flex items-center gap-2 z-10">
                <span className={`h-2 w-2 rounded-full ${isPaused ? "bg-amber-500" : "bg-red-500 animate-ping"}`} />
                <span>
                  {isPaused
                    ? "STREAM PAUSED"
                    : selectedModelId === "yolo_only"
                      ? "LIVE BENCHMARK: YOLO11 POSE ONLY"
                      : `LIVE INFERENCE: ${models.find(m => m.id === selectedModelId)?.architecture || "BiGRU"}`}
                </span>
              </div>
            </div>

            {/* Video Action Control Bar */}
            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPaused(!isPaused)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all shadow-sm ${
                    isPaused
                      ? "bg-emerald-600 hover:bg-emerald-500 text-white"
                      : "bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold"
                  }`}
                >
                  {isPaused ? (
                    <>
                      <Play className="w-4 h-4 fill-current" />
                      <span>เล่นต่อ (Resume)</span>
                    </>
                  ) : (
                    <>
                      <Pause className="w-4 h-4 fill-current" />
                      <span>หยุดชั่วคราว (Pause)</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleStopStream}
                  className="px-4 py-2 bg-slate-200 dark:bg-zinc-900 hover:bg-red-600 hover:text-white text-slate-700 dark:text-zinc-300 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>หยุดการเล่น (Stop)</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setStreamUrl(`${streamUrl.split("&t=")[0]}&t=${Date.now()}`)}
                className="px-3.5 py-2 bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white rounded-xl text-xs font-mono flex items-center gap-1.5 transition-all"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>รีโหลดสตรีมใหม่</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Offline Report Section */}
      {mode === "report" && result && (
        <div className="bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-6 space-y-5 shadow-sm shadow-slate-200/50 dark:shadow-none">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2 border-b border-slate-200 dark:border-zinc-800 pb-3">
            <Activity className="w-4 h-4 text-red-500" />
            <span>รายงานผลการวิเคราะห์ (Inference Summary)</span>
          </h2>

          {result.error ? (
            <div className="text-red-500 dark:text-red-400 text-xs">{result.error}</div>
          ) : (
            <>
              {/* Summary Cards */}
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl p-3 text-center shadow-sm">
                  <div className={`text-xl font-bold font-mono ${result.total_fights > 0 ? "text-red-700 dark:text-red-400" : "text-emerald-700 dark:text-emerald-400"}`}>
                    {result.total_fights}
                  </div>
                  <div className="text-[10px] font-mono text-slate-600 dark:text-zinc-400 mt-1">จำนวนการพบเหตุ</div>
                </div>

                <div className="bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl p-3 text-center shadow-sm">
                  <div className="text-xl font-bold font-mono text-slate-900 dark:text-white">
                    {result.duration_seconds?.toFixed(1)}s
                  </div>
                  <div className="text-[10px] font-mono text-slate-600 dark:text-zinc-400 mt-1">ความยาววิดีโอ</div>
                </div>

                <div className="bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl p-3 text-center shadow-sm">
                  <div className="text-xl font-bold font-mono text-slate-900 dark:text-white">
                    {result.total_frames}
                  </div>
                  <div className="text-[10px] font-mono text-slate-600 dark:text-zinc-400 mt-1">จำนวนเฟรมทั้งหมด</div>
                </div>
              </div>

              {/* Status Box */}
              <div className={`rounded-xl p-4 text-center border ${
                result.total_fights > 0
                  ? "bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-600/40 text-red-700 dark:text-red-400"
                  : "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-600/40 text-emerald-700 dark:text-emerald-400"
              }`}>
                <div className="flex items-center justify-center gap-2 font-bold text-sm">
                  {result.total_fights > 0 ? <AlertOctagon className="w-5 h-5 text-red-600 dark:text-red-500" /> : <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />}
                  <span>
                    {result.total_fights > 0
                      ? `ตรวจพบพฤติกรรมทะเลาะวิวาท ${result.total_fights} ครั้ง`
                      : "ไม่พบพฤติกรรมทะเลาะวิวาทในวิดีโอนี้"}
                  </span>
                </div>
              </div>

              {/* Timeline List */}
              {result.detections && result.detections.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-mono uppercase text-slate-600 dark:text-zinc-400 font-medium">ลำดับช่วงเวลาที่พบการทะเลาะ:</h3>
                  <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                    {result.detections.map((d, i) => (
                      <div key={i} className="bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl px-4 py-2.5 flex items-center justify-between text-xs shadow-sm">
                        <div className="flex items-center gap-2">
                          <Clock className="w-3.5 h-3.5 text-red-600 dark:text-red-500" />
                          <span className="font-mono text-slate-900 dark:text-white font-bold">{d.time_label}</span>
                          <span className="text-slate-600 dark:text-zinc-400 text-[11px] font-mono">(Frame {d.frame})</span>
                        </div>
                        <div className="font-mono font-bold text-red-700 dark:text-red-400">
                          {(d.confidence * 100).toFixed(1)}%
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

