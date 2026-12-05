"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { api, getApiBaseUrl } from "@/lib/api";
import { useWebSocket } from "@/lib/useWebSocket";
import type { AIModel, WSEvent, Camera as CameraType } from "@/types";
import {
  FlaskConical,
  UploadCloud,
  FileVideo,
  Play,
  Pause,
  Square,
  CheckCircle2,
  AlertOctagon,
  AlertTriangle,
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
  Minimize2,
  Camera,
  Video,
  Laptop,
  ExternalLink,
  X
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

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
    __GLOBAL_TEST_SESSION?: {
      sessionId: string | null;
      streamUrl: string | null;
      fileName: string | null;
      mode: "stream" | "report";
      selectedModelId: string;
      threshold: number;
      isPaused: boolean;
      capturedSnapshots: Array<{
        id: string;
        url: string;
        confidence: number;
        time: string;
        trackIds: number[];
        incidentId?: string;
      }>;
      playStartTime: number;
      accumulatedSec: number;
      result?: any;
    };
  }
}

export default function TestPage() {
  const { language, t } = useLanguage();
  const [file, setFile] = useState<File | null>(null);
  const [fileName, setFileName] = useState<string>("");
  const [sourceType, setSourceType] = useState<"notebook" | "file" | "camera" | "webcam">("notebook");
  const [webcamIndex, setWebcamIndex] = useState<number>(0);
  const [cameras, setCameras] = useState<CameraType[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>("");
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

  // Playback position tracking & Tab Isolation Session ID
  const sessionIdRef = useRef<string | null>(null);
  const playStartTimeRef = useRef<number>(0);
  const accumulatedSecRef = useRef<number>(0);
  const isPausedRef = useRef<boolean>(false);
  const isStoppedRef = useRef<boolean>(true);

  // Notebook Built-in Camera (Direct Browser Access - No USB required)
  const notebookVideoRef = useRef<HTMLVideoElement>(null);
  const notebookCanvasRef = useRef<HTMLCanvasElement>(null);
  const notebookStreamRef = useRef<MediaStream | null>(null);
  const notebookIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const isStreamingNotebookRef = useRef<boolean>(false);
  const [isNotebookLive, setIsNotebookLive] = useState(false);
  const [notebookAnnotatedFrame, setNotebookAnnotatedFrame] = useState<string | null>(null);
  const [notebookFps, setNotebookFps] = useState<number>(0);
  const [notebookLatency, setNotebookLatency] = useState<number>(0);
  const [notebookConfidence, setNotebookConfidence] = useState<number>(0);
  const [notebookFightDetected, setNotebookFightDetected] = useState<boolean>(false);
  const [notebookError, setNotebookError] = useState<string>("");
  const [showAiOverlay, setShowAiOverlay] = useState<boolean>(true);

  // Live Incident Snapshots & Real-Time Alert State
  const [capturedSnapshots, setCapturedSnapshots] = useState<Array<{
    id: string;
    url: string;
    confidence: number;
    time: string;
    trackIds: number[];
    incidentId?: string;
  }>>([]);
  const [activeAlert, setActiveAlert] = useState<{
    confidence: number;
    time: string;
    incidentId: string;
  } | null>(null);
  const [previewSnapshot, setPreviewSnapshot] = useState<{
    url: string;
    confidence: number;
    time: string;
    trackIds: number[];
    incidentId?: string;
  } | null>(null);

  const stopNotebookCamera = useCallback(() => {
    isStreamingNotebookRef.current = false;
    if (notebookIntervalRef.current) {
      clearInterval(notebookIntervalRef.current);
      notebookIntervalRef.current = null;
    }
    if (notebookStreamRef.current) {
      notebookStreamRef.current.getTracks().forEach(track => {
        try { track.stop(); } catch {}
      });
      notebookStreamRef.current = null;
    }
    if (notebookVideoRef.current) {
      notebookVideoRef.current.srcObject = null;
    }
    setIsNotebookLive(false);
    setNotebookAnnotatedFrame(null);
    setNotebookFightDetected(false);
    setNotebookConfidence(0);
    setStreamReady(false);
  }, []);

  const startNotebookCamera = useCallback(async () => {
    setNotebookError("");
    setLoading(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: "user"
        },
        audio: false
      });
      notebookStreamRef.current = stream;
      if (notebookVideoRef.current) {
        notebookVideoRef.current.srcObject = stream;
        await notebookVideoRef.current.play();
      }
      setIsNotebookLive(true);
      isStreamingNotebookRef.current = true;
      isStoppedRef.current = false;
      isPausedRef.current = false;
      setStreamReady(true);
      setFileName("กล้องในตัวเครื่อง (Built-in Camera)");
      const sId = `notebook_cam_${Date.now()}`;
      sessionIdRef.current = sId;

      let lastTime = Date.now();
      let frameCount = 0;
      let isBusy = false;

      notebookIntervalRef.current = setInterval(() => {
        if (!isStreamingNotebookRef.current || isBusy) return;
        const video = notebookVideoRef.current;
        const canvas = notebookCanvasRef.current;
        if (!video || !canvas || video.readyState < 2) return;

        isBusy = true;
        try {
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            isBusy = false;
            return;
          }

          const scale = Math.min(1, 640 / (video.videoWidth || 640));
          canvas.width = Math.round((video.videoWidth || 640) * scale);
          canvas.height = Math.round((video.videoHeight || 480) * scale);
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

          canvas.toBlob(async (blob) => {
            if (!blob || !isStreamingNotebookRef.current) {
              isBusy = false;
              return;
            }
            try {
              const formData = new FormData();
              formData.append("file", blob, "frame.jpg");
              formData.append("threshold", String(threshold));
              if (selectedModelId) formData.append("model_id", selectedModelId);
              formData.append("camera_name", "กล้องในตัวเครื่อง (Built-in Camera)");
              formData.append("session_id", sessionIdRef.current || sId);

              const apiUrl = getApiBaseUrl();
              const res = await fetch(`${apiUrl}/api/stream/process_frame`, {
                method: "POST",
                body: formData
              });
              if (res.ok) {
                const data = await res.json();
                if (data.ok) {
                  setNotebookAnnotatedFrame(data.annotated_frame);
                  setNotebookConfidence(data.confidence);
                  setNotebookFightDetected(data.fight_detected);
                  setNotebookLatency(data.latency_ms);

                  frameCount++;
                  const now = Date.now();
                  if (now - lastTime >= 1000) {
                    setNotebookFps(Math.round((frameCount * 1000) / (now - lastTime)));
                    frameCount = 0;
                    lastTime = now;
                  }

                  if (data.fight_detected) {
                    const snapId = `snap_${Date.now()}`;
                    setActiveAlert({
                      confidence: data.confidence,
                      time: new Date().toLocaleTimeString("th-TH", { hour12: false }),
                      incidentId: data.incident_id || snapId
                    });
                    if (data.annotated_frame) {
                      setCapturedSnapshots(prev => [{
                        id: snapId,
                        url: data.annotated_frame,
                        confidence: data.confidence,
                        time: new Date().toLocaleTimeString("th-TH", { hour12: false }),
                        trackIds: data.track_ids || [],
                        incidentId: data.incident_id
                      }, ...prev].slice(0, 20));
                    }
                  }
                }
              }
            } catch {
              // Ignore temporary frame fetch drops
            } finally {
              isBusy = false;
            }
          }, "image/jpeg", 0.75);
        } catch {
          isBusy = false;
        }
      }, 70); // ~14 FPS to GPU
    } catch (err: any) {
      console.error("Camera access error:", err);
      setNotebookError(
        err.name === "NotAllowedError" || err.name === "PermissionDeniedError"
          ? "กรุณากด 'อนุญาต (Allow)' สิทธิ์การเข้าถึงกล้องในเบราว์เซอร์ เพื่อใช้งานกล้องในตัวเครื่อง"
          : `ไม่สามารถเปิดกล้องในตัวเครื่องได้: ${err.message || err.name}`
      );
      setIsNotebookLive(false);
    } finally {
      setLoading(false);
    }
  }, [threshold, selectedModelId]);

  useEffect(() => {
    return () => {
      stopNotebookCamera();
    };
  }, [stopNotebookCamera]);

  // WebSocket Live Alert Listener for Test Stream
  const handleWsEvent = useCallback((event: WSEvent) => {
    // หากไม่ได้เปิดสตรีม หรืออยู่ในสถานะหยุดชั่วคราว (Pause) หรือสั่งหยุด (Stop) ไม่รับการแจ้งเตือนเด็ดขาด
    if (!streamUrl || isPausedRef.current || isStoppedRef.current) return;

    if (event.type === "fight_detected") {
      const timeLabel = new Date(event.timestamp).toLocaleTimeString("th-TH", { hour12: false });
      const incidentId = event.incident_id || `inc_${Date.now()}`;
      const rawUrl = (event as any).thumbnail_url;
      const thumbUrl = rawUrl 
        ? (rawUrl.startsWith("http") ? rawUrl : `${getApiBaseUrl()}${rawUrl}`)
        : "";

      const newSnap = {
        id: incidentId,
        url: thumbUrl,
        confidence: event.confidence,
        time: timeLabel,
        trackIds: (event as any).track_ids || [],
        incidentId: event.incident_id
      };

      if (thumbUrl) {
        setCapturedSnapshots(prev => {
          if (prev.some(s => s.id === incidentId || s.url === thumbUrl)) return prev;
          return [newSnap, ...prev.slice(0, 19)]; // Keep latest 20 snapshots
        });
      }

      setActiveAlert({
        confidence: event.confidence,
        time: timeLabel,
        incidentId: event.incident_id
      });

      // Auto-dismiss the pulsing red alert card after 8 seconds (เฉพาะถ้ายังไม่ได้หยุดเล่น)
      setTimeout(() => {
        if (!isPausedRef.current && !isStoppedRef.current) {
          setActiveAlert(curr => (curr?.incidentId === event.incident_id ? null : curr));
        }
      }, 8000);
    }
  }, [streamUrl]);

  useWebSocket(handleWsEvent);

  // Fallback Polling for Test Snapshots (การันตีขึ้นการ์ดเหตุการณ์ 100% แม้เปิดดูผ่าน Tunnel หรือมือถือ 4G/5G)
  useEffect(() => {
    if (!streamUrl) return;

    const checkLatestTestIncidents = async () => {
      if (isStoppedRef.current) return;
      try {
        const res = await api.incidents.list({ limit: 10, source_type: "test" });
        if (res && res.items && res.items.length > 0) {
          const newSnaps: Array<{
            id: string;
            url: string;
            confidence: number;
            time: string;
            trackIds: number[];
            incidentId?: string;
          }> = [];

          for (const item of res.items) {
            // แก้ไขปัญหา Timezone: เติม Z ให้ timestamp ของ UTC
            const itemIso = item.timestamp.includes("Z") 
              ? item.timestamp 
              : item.timestamp.replace(" ", "T") + "Z";
            const itemTime = new Date(itemIso).getTime();

            // ดึงเหตุการณ์ที่เกิดขึ้นภายใน 10 นาทีล่าสุด
            if (Date.now() - itemTime < 600000) {
              const timeLabel = new Date(itemIso).toLocaleTimeString("th-TH", { hour12: false });
              let thumbUrl = item.thumbnail_path || "";
              if (thumbUrl && !thumbUrl.startsWith("http")) {
                thumbUrl = `${getApiBaseUrl()}/${thumbUrl.replace(/^\/+/, "")}`;
              }

              newSnaps.push({
                id: item.id,
                url: thumbUrl,
                confidence: item.confidence,
                time: timeLabel,
                trackIds: item.track_ids || [],
                incidentId: item.id,
              });
            }
          }

          if (newSnaps.length > 0) {
            setCapturedSnapshots(prev => {
              const existingIds = new Set(prev.map(s => s.id));
              const toAdd = newSnaps.filter(s => !existingIds.has(s.id));
              if (toAdd.length === 0) return prev;
              return [...toAdd, ...prev].slice(0, 20);
            });

            const topAlert = newSnaps[0];
            setActiveAlert({
              confidence: topAlert.confidence,
              time: topAlert.time,
              incidentId: topAlert.id,
            });

            setTimeout(() => {
              if (!isStoppedRef.current) {
                setActiveAlert(curr => (curr?.incidentId === topAlert.id ? null : curr));
              }
            }, 8000);
          }
        }
      } catch {}
    };

    // ตรวจสอบทันทีรอบแรก
    checkLatestTestIncidents();

    const pollInterval = setInterval(checkLatestTestIncidents, 2000);
    return () => clearInterval(pollInterval);
  }, [streamUrl]);

  useEffect(() => {
    Promise.allSettled([
      api.models.list(),
      api.models.active(),
      api.cameras.list()
    ]).then(([modelsRes, activeRes, camerasRes]) => {
      if (modelsRes.status === "fulfilled") {
        setModels(modelsRes.value);
      }
      if (activeRes.status === "fulfilled") {
        setActiveModel(activeRes.value);
        setSelectedModelId(prev => prev || activeRes.value.id);
      }
      if (camerasRes.status === "fulfilled" && camerasRes.value.length > 0) {
        setCameras(camerasRes.value);
        let targetCamId = camerasRes.value[0].id;
        let shouldAutoStart = false;

        if (typeof window !== "undefined") {
          const params = new URLSearchParams(window.location.search);
          const urlCamId = params.get("camera_id") || params.get("cam_id");
          if (urlCamId) {
            const found = camerasRes.value.find(c => c.id === urlCamId);
            if (found) {
              targetCamId = found.id;
              setSourceType("camera");
              if (params.get("autostart") === "1" || params.get("autostart") === "true") {
                shouldAutoStart = true;
              }
            }
          }
        }
        setSelectedCameraId(targetCamId);

        if (shouldAutoStart) {
          setTimeout(() => {
            const formElem = document.getElementById("test-config-form") as HTMLFormElement;
            if (formElem) {
              formElem.requestSubmit();
            }
          }, 400);
        }
      }
    });
  }, []);

  // ตัดการเชื่อมต่อและหยุด AI เฉพาะเมื่อผู้ใช้กด Refresh (F5) หรือปิดแท็บ/เบราว์เซอร์ของเซสชันนี้เท่านั้น
  useEffect(() => {
    const handleBeforeUnload = () => {
      const activeSessionId = sessionIdRef.current || window.__GLOBAL_TEST_SESSION?.sessionId;
      delete window.__GLOBAL_TEST_SESSION;
      if (activeSessionId) {
        const apiUrl = getApiBaseUrl();
        navigator.sendBeacon(`${apiUrl}/api/stream/stop?session_id=${encodeURIComponent(activeSessionId)}&clear_pos=true`);
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, []);

  // Restore session state on mount (คงสถานะวิดีโอเมื่อสลับหน้าไปมาในเมนู SPA หรือกดย้อนกลับมาจากหน้ารายละเอียด)
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const newSessionId = `test_stream_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

      // 1. กู้คืนจาก Window Memory ก่อน
      if (window.__GLOBAL_TEST_SESSION) {
        const sess = window.__GLOBAL_TEST_SESSION;
        sessionIdRef.current = newSessionId;
        if (sess.fileName) setFileName(sess.fileName);
        if (sess.mode) setMode(sess.mode);
        if (sess.selectedModelId) setSelectedModelId(sess.selectedModelId);
        if (sess.threshold !== undefined) setThreshold(sess.threshold);
        if (sess.isPaused !== undefined) {
          setIsPaused(sess.isPaused);
          isPausedRef.current = sess.isPaused;
          isStoppedRef.current = false;
        }
        if (sess.capturedSnapshots && sess.capturedSnapshots.length > 0) {
          setCapturedSnapshots(sess.capturedSnapshots);
        }
        if (sess.result) setResult(sess.result);
        if (sess.playStartTime) playStartTimeRef.current = sess.playStartTime;
        if (sess.accumulatedSec) accumulatedSecRef.current = sess.accumulatedSec;
        if (sess.streamUrl) {
          const base = sess.streamUrl.split("&session_id=")[0].split("&t=")[0];
          const restoredUrl = `${base}&session_id=${newSessionId}&t=${Date.now()}`;
          setStreamUrl(restoredUrl);
        }
        return;
      }

      // 2. กู้คืนจาก sessionStorage หากสลับหน้าหรือย้อนกลับมา
      const savedStreamUrl = sessionStorage.getItem("test_stream_url");
      const savedFileName = sessionStorage.getItem("test_file_name");
      const savedMode = sessionStorage.getItem("test_mode") as "stream" | "report" | null;
      const savedModelId = sessionStorage.getItem("test_model_id");
      const savedThreshold = sessionStorage.getItem("test_threshold");
      const savedIsPaused = sessionStorage.getItem("test_is_paused");
      const savedSnapshots = sessionStorage.getItem("test_snapshots");
      const savedStartTime = sessionStorage.getItem("test_play_start_time");
      const savedAccumulated = sessionStorage.getItem("test_accumulated_sec");
      const savedResult = sessionStorage.getItem("test_result");

      sessionIdRef.current = newSessionId;
      if (savedFileName) setFileName(savedFileName);
      if (savedMode) setMode(savedMode);
      if (savedModelId) setSelectedModelId(savedModelId);
      if (savedThreshold) setThreshold(parseFloat(savedThreshold));
      if (savedIsPaused) {
        const p = savedIsPaused === "true";
        setIsPaused(p);
        isPausedRef.current = p;
        isStoppedRef.current = false;
      }
      if (savedStartTime) playStartTimeRef.current = parseInt(savedStartTime, 10);
      if (savedAccumulated) accumulatedSecRef.current = parseFloat(savedAccumulated);
      if (savedSnapshots) {
        try {
          setCapturedSnapshots(JSON.parse(savedSnapshots));
        } catch {}
      }
      if (savedResult) {
        try {
          setResult(JSON.parse(savedResult));
        } catch {}
      }
      if (savedStreamUrl) {
        const base = savedStreamUrl.split("&session_id=")[0].split("&t=")[0];
        const restoredUrl = `${base}&session_id=${newSessionId}&t=${Date.now()}`;
        setStreamUrl(restoredUrl);
      }
    } catch {}
  }, []);

  // บันทึก Session ลงใน Window Memory และ SessionStorage แบบ Real-time ตลอดเวลา
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (streamUrl || fileName || result) {
      window.__GLOBAL_TEST_SESSION = {
        sessionId: sessionIdRef.current,
        streamUrl,
        fileName,
        mode,
        selectedModelId,
        threshold,
        isPaused,
        capturedSnapshots,
        playStartTime: playStartTimeRef.current,
        accumulatedSec: accumulatedSecRef.current,
        result
      };

      if (streamUrl) sessionStorage.setItem("test_stream_url", streamUrl);
      if (sessionIdRef.current) sessionStorage.setItem("test_session_id", sessionIdRef.current);
      if (fileName) sessionStorage.setItem("test_file_name", fileName);
      sessionStorage.setItem("test_mode", mode);
      if (selectedModelId) sessionStorage.setItem("test_model_id", selectedModelId);
      sessionStorage.setItem("test_threshold", String(threshold));
      sessionStorage.setItem("test_is_paused", String(isPaused));
      sessionStorage.setItem("test_snapshots", JSON.stringify(capturedSnapshots));
      sessionStorage.setItem("test_play_start_time", String(playStartTimeRef.current));
      sessionStorage.setItem("test_accumulated_sec", String(accumulatedSecRef.current));
      if (result) sessionStorage.setItem("test_result", JSON.stringify(result));
    }
  }, [streamUrl, fileName, mode, selectedModelId, threshold, isPaused, capturedSnapshots, result]);

  function clearSession() {
    const activeSessionId = sessionIdRef.current || window.__GLOBAL_TEST_SESSION?.sessionId;
    delete window.__GLOBAL_TEST_SESSION;
    delete window.__ACTIVE_TEST_TASK;
    sessionStorage.removeItem("test_stream_url");
    sessionStorage.removeItem("test_session_id");
    sessionStorage.removeItem("test_result");
    sessionStorage.removeItem("test_mode");
    sessionStorage.removeItem("test_file_name");
    sessionStorage.removeItem("test_loading");
    sessionStorage.removeItem("test_model_id");
    sessionStorage.removeItem("test_threshold");
    sessionStorage.removeItem("test_is_paused");
    sessionStorage.removeItem("test_snapshots");
    sessionStorage.removeItem("test_play_start_time");
    sessionStorage.removeItem("test_accumulated_sec");
    setStreamUrl(null);
    setResult(null);
    setFile(null);
    setActiveAlert(null);
    setCapturedSnapshots([]);
    setPreviewSnapshot(null);
    setIsPaused(false);
    setStreamReady(false);
    playStartTimeRef.current = 0;
    accumulatedSecRef.current = 0;
    sessionIdRef.current = null;
    
    // สั่ง Backend ให้ยกเลิกเฉพาะ session นี้เท่านั้น
    if (activeSessionId) {
      const apiUrl = getApiBaseUrl();
      fetch(`${apiUrl}/api/stream/stop?session_id=${encodeURIComponent(activeSessionId)}&clear_pos=true`, { method: "POST" }).catch(() => {});
    }
  }

  function handleStopStream() {
    isStoppedRef.current = true;
    isPausedRef.current = false;
    const activeSessionId = sessionIdRef.current || window.__GLOBAL_TEST_SESSION?.sessionId;
    delete window.__GLOBAL_TEST_SESSION;
    sessionStorage.removeItem("test_stream_url");
    sessionStorage.removeItem("test_session_id");
    sessionStorage.removeItem("test_result");
    sessionStorage.removeItem("test_mode");
    sessionStorage.removeItem("test_file_name");
    sessionStorage.removeItem("test_loading");
    sessionStorage.removeItem("test_model_id");
    sessionStorage.removeItem("test_threshold");
    sessionStorage.removeItem("test_is_paused");
    sessionStorage.removeItem("test_snapshots");
    sessionStorage.removeItem("test_play_start_time");
    sessionStorage.removeItem("test_accumulated_sec");
    setStreamUrl(null);
    setIsPaused(false);
    setStreamReady(false);
    setActiveAlert(null);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("clear_test_alerts"));
    }
    setCapturedSnapshots([]);
    setPreviewSnapshot(null);
    playStartTimeRef.current = 0;
    accumulatedSecRef.current = 0;
    sessionIdRef.current = null;
    
    // สั่ง Backend ให้ยกเลิกเฉพาะ session นี้เท่านั้น
    if (activeSessionId) {
      const apiUrl = getApiBaseUrl();
      fetch(`${apiUrl}/api/stream/stop?session_id=${encodeURIComponent(activeSessionId)}&clear_pos=true`, { method: "POST" }).catch(() => {});
    }
  }

  function handleTogglePause() {
    const apiUrl = getApiBaseUrl();
    if (isPaused) {
      // Resume: เริ่มเล่นต่อจากเฟรมและวินาทีเดิมทันที (Exact zero-skip frame resume)
      isPausedRef.current = false;
      isStoppedRef.current = false;
      setIsPaused(false);
      const newSessionId = `test_stream_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      sessionIdRef.current = newSessionId;
      setStreamUrl(prev => {
        if (!prev) return null;
        const base = prev.split("&session_id=")[0].split("&start_sec=")[0].split("&t=")[0];
        return `${base}&session_id=${newSessionId}&t=${Date.now()}`;
      });
    } else {
      // Pause: บันทึกสถานะหยุด และสั่ง Backend หยุดสตรีม session นี้โดยยังจำตำแหน่งเฟรมล่าสุดไว้
      isPausedRef.current = true;
      setIsPaused(true);
      setActiveAlert(null);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("clear_test_alerts"));
      }
      const activeSessionId = sessionIdRef.current || window.__GLOBAL_TEST_SESSION?.sessionId;
      if (activeSessionId) {
        fetch(`${apiUrl}/api/stream/stop?session_id=${encodeURIComponent(activeSessionId)}&clear_pos=false`, { method: "POST" }).catch(() => {});
      }
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (sourceType === "notebook") {
      if (isNotebookLive) {
        stopNotebookCamera();
      } else {
        startNotebookCamera();
      }
      return;
    }
    if (sourceType === "file" && !file) return;
    if (sourceType === "camera" && !selectedCameraId) return;

    if (isNotebookLive) {
      stopNotebookCamera();
    }

    isStoppedRef.current = false;
    isPausedRef.current = false;
    setLoading(true);
    setError("");
    const displayName = sourceType === "webcam"
      ? `กล้องในตัวเครื่อง/เว็บแคมฮาร์ดแวร์ (Port Index ${webcamIndex})`
      : sourceType === "camera"
      ? (cameras.find(c => c.id === selectedCameraId)?.name || selectedCameraId)
      : (file?.name || "");
    setFileName(displayName);
    setIsPaused(false);
    setStreamReady(false);
    setCapturedSnapshots([]);
    setPreviewSnapshot(null);
    setActiveAlert(null);
    accumulatedSecRef.current = 0;
    playStartTimeRef.current = Date.now();

    sessionStorage.setItem("test_file_name", displayName);
    sessionStorage.setItem("test_mode", sourceType === "camera" || sourceType === "webcam" ? "stream" : mode);
    sessionStorage.setItem("test_model_id", selectedModelId);

    if (sourceType === "camera" || sourceType === "webcam" || mode === "stream") {
      const taskPromise = (async () => {
        const apiUrl = getApiBaseUrl();
        let targetVideoPath = "";

        if (sourceType === "webcam") {
          targetVideoPath = String(webcamIndex);
        } else if (sourceType === "camera") {
          targetVideoPath = selectedCameraId;
        } else {
          const formData = new FormData();
          formData.append("file", file!);
          const res = await fetch(`${apiUrl}/api/stream/upload`, {
            method: "POST",
            body: formData
          });
          if (!res.ok) throw new Error("ไม่สามารถอัปโหลดวิดีโอเพื่อเล่นสดได้");
          const data = await res.json();
          targetVideoPath = data.video_path;
        }

        const sessionId = `test_stream_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        sessionIdRef.current = sessionId;
        let url = `${apiUrl}/api/stream/video?video_path=${encodeURIComponent(targetVideoPath)}&threshold=${threshold}&session_id=${sessionId}`;
        if (selectedModelId) {
          url += `&model_id=${encodeURIComponent(selectedModelId)}`;
        }
        sessionStorage.removeItem("test_loading");
        return url;
      })();

      window.__ACTIVE_TEST_TASK = {
        promise: taskPromise,
        fileName: displayName,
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
      if (!file) {
        setError("โหมดสรุปรายงานย้อนหลังรองรับเฉพาะไฟล์วิดีโอ กรุณาเลือกไฟล์วิดีโอ");
        setLoading(false);
        return;
      }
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
    playerSize === "compact" ? "max-w-2xl mx-auto" :
    playerSize === "medium" ? "max-w-5xl mx-auto" : "w-full";

  return (
    <div className="w-full space-y-6">
      {/* Title */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FlaskConical className="w-5 h-5 text-red-500" />
            <span>{language === "th" ? "ห้องทดสอบวิเคราะห์วิดีโอ (Video Test Laboratory)" : "Video AI Inference Laboratory"}</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 font-mono">REAL-TIME VIDEO STREAMING & AI INFERENCE</p>
        </div>

        {(streamUrl || result) && (
          <button
            type="button"
            onClick={clearSession}
            className="px-3.5 py-2 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 hover:border-red-500/50 text-slate-600 dark:text-zinc-400 hover:text-red-500 dark:hover:text-red-400 rounded-xl text-xs font-medium transition-all flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{language === "th" ? "เริ่มทดสอบใหม่" : "New Test Session"}</span>
          </button>
        )}
      </div>

      <form id="test-config-form" onSubmit={handleSubmit} className="space-y-5">
        {/* Source Type Selector */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300 flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Tv className="w-4 h-4 text-red-500" />
              <span>แหล่งสัญญาณวิดีโอ (Video Source):</span>
            </span>
            <span className="text-[11px] text-slate-500 dark:text-zinc-400 font-mono">
              {sourceType === "file" ? "FILE UPLOAD" : sourceType === "webcam" ? "USB WEBCAM DIRECT" : "LIVE CCTV RTSP/HTTP"}
            </span>
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 bg-slate-100 dark:bg-zinc-950 p-1.5 rounded-2xl border border-slate-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => {
                setSourceType("notebook");
                setMode("stream");
              }}
              className={`py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                sourceType === "notebook"
                  ? "bg-gradient-to-r from-red-600 to-red-700 text-white shadow-md shadow-red-500/20"
                  : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Laptop className="w-4 h-4 text-emerald-400" />
              <span>กล้องในตัวเครื่อง (Direct)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (isNotebookLive) stopNotebookCamera();
                setSourceType("file");
              }}
              className={`py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                sourceType === "file"
                  ? "bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-sm border border-slate-200/80 dark:border-zinc-700"
                  : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <FileVideo className="w-4 h-4 text-emerald-500" />
              <span>ไฟล์วิดีโอ (File)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (isNotebookLive) stopNotebookCamera();
                setSourceType("webcam");
                setMode("stream");
              }}
              className={`py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                sourceType === "webcam"
                  ? "bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-sm border border-slate-200/80 dark:border-zinc-700"
                  : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Video className="w-4 h-4 text-blue-500" />
              <span>Device Port (0/1)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (isNotebookLive) stopNotebookCamera();
                setSourceType("camera");
                setMode("stream");
              }}
              className={`py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                sourceType === "camera"
                  ? "bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-sm border border-slate-200/80 dark:border-zinc-700"
                  : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Camera className="w-4 h-4 text-red-500" />
              <span>กล้อง CCTV ในระบบ</span>
              {cameras.length > 0 && (
                <span className="ml-1 text-[10px] bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400 px-1.5 py-0.5 rounded-full font-mono font-bold">
                  {cameras.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Mode Selector */}
        {sourceType === "notebook" ? (
          <div className="bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-900/40 rounded-2xl p-3 px-4 flex items-center justify-between text-xs">
            <span className="flex items-center gap-2 text-slate-700 dark:text-zinc-300 font-medium">
              <Laptop className="w-4 h-4 text-emerald-500 animate-pulse" />
              <span>โหมดการทำงาน: <strong className="text-emerald-600 dark:text-emerald-400">กล้องในตัวเครื่อง (Built-in Web Camera)</strong></span>
            </span>
            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-mono font-bold">
              NO USB CABLE NEEDED
            </span>
          </div>
        ) : sourceType === "camera" || sourceType === "webcam" ? (
          <div className="bg-red-50/50 dark:bg-red-950/20 border border-red-200/60 dark:border-red-900/40 rounded-2xl p-3 px-4 flex items-center justify-between text-xs">
            <span className="flex items-center gap-2 text-slate-700 dark:text-zinc-300 font-medium">
              <Radio className="w-4 h-4 text-red-500 animate-pulse" />
              <span>โหมดการทำงาน: <strong className="text-red-600 dark:text-red-400">เล่นวิดีโอสดแบบ Real-Time (Live Detection)</strong></span>
            </span>
            <span className="text-[10px] text-slate-500 dark:text-zinc-400 font-mono">
              {sourceType === "webcam" ? "HARDWARE PORT STREAM" : "CCTV STREAMING MODE"}
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3 bg-slate-100 dark:bg-zinc-950 p-1.5 rounded-2xl border border-slate-200 dark:border-zinc-800">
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
        )}

        {/* Source Input Area (Built-in Camera, File Dropzone, Webcam Selector, or Camera Selector) */}
        {sourceType === "notebook" ? (
          <div className="bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-5 space-y-4 shadow-sm">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300 flex items-center gap-2">
                <Laptop className="w-4 h-4 text-emerald-500" />
                <span>เชื่อมต่อกล้องในตัวเครื่อง (Built-in Camera):</span>
              </label>
              <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${
                isNotebookLive 
                  ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800"
                  : "bg-slate-100 dark:bg-zinc-900 text-slate-500 dark:text-zinc-400 border-slate-200 dark:border-zinc-800"
              }`}>
                {isNotebookLive ? "CAMERA LIVE STREAMING" : "STANDBY READY"}
              </span>
            </div>

            <div className="p-3.5 bg-slate-50 dark:bg-zinc-900/70 border border-slate-200/80 dark:border-zinc-800 rounded-xl space-y-2">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
                <div className="text-xs text-slate-600 dark:text-zinc-300 space-y-0.5">
                  <p className="font-semibold text-slate-800 dark:text-zinc-200">
                    เปิดใช้งานกล้องหน้าหรือกล้องในตัวเครื่องได้ทันที โดยไม่ต้องใช้สาย USB
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                    ระบบดึงภาพจากกล้องในตัวเครื่องผ่านเบราว์เซอร์ แล้วส่งไปประมวลผลโมเดล AI (BiGRU BEST_NOW2) บนการ์ดจอ GPU แบบ Sub-Millisecond
                  </p>
                </div>
              </div>
            </div>

            {notebookError && (
              <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-xs text-red-600 dark:text-red-400 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{notebookError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  if (isNotebookLive) {
                    stopNotebookCamera();
                  } else {
                    startNotebookCamera();
                  }
                }}
                disabled={loading}
                className={`px-5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all shadow-md cursor-pointer ${
                  isNotebookLive
                    ? "bg-zinc-800 hover:bg-zinc-700 text-white border border-zinc-700"
                    : "bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-emerald-600/30"
                }`}
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : isNotebookLive ? (
                  <Square className="w-4 h-4 fill-current text-red-400" />
                ) : (
                  <Play className="w-4 h-4 fill-current" />
                )}
                <span>
                  {loading
                    ? "กำลังเปิดกล้องในตัวเครื่อง..."
                    : isNotebookLive
                    ? "หยุดการทำงานกล้อง (Stop Camera)"
                    : "เปิดใช้งานกล้องในตัวเครื่อง (Start Built-in Camera)"}
                </span>
              </button>

              {isNotebookLive && (
                <div className="flex items-center gap-3 text-xs font-mono">
                  <span className="flex items-center gap-1.5 text-slate-600 dark:text-zinc-400">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span>{notebookFps} FPS</span>
                  </span>
                  <span className="text-slate-400 dark:text-zinc-600">•</span>
                  <span className="text-slate-600 dark:text-zinc-400">{notebookLatency} ms</span>
                  <button
                    type="button"
                    onClick={() => setShowAiOverlay(prev => !prev)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border transition-all cursor-pointer ${
                      showAiOverlay
                        ? "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/30"
                        : "bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400 border-slate-200 dark:border-zinc-700"
                    }`}
                  >
                    {showAiOverlay ? "ซ่อน AI Skeleton" : "แสดง AI Skeleton"}
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : sourceType === "webcam" ? (
          <div className="bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-5 space-y-4 shadow-sm">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-700 dark:text-zinc-300 flex items-center gap-2">
                <Video className="w-4 h-4 text-blue-500" />
                <span>เลือกพอร์ตกล้องฮาร์ดแวร์ในเครื่อง (Device Port Index):</span>
              </label>
              <span className="text-[11px] text-blue-600 dark:text-blue-400 font-mono font-bold bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded border border-blue-200 dark:border-blue-800">
                DIRECTSHOW / MSMF
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {[0, 1, 2].map((idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setWebcamIndex(idx);
                    setStreamUrl(null);
                    setResult(null);
                  }}
                  className={`py-3 px-4 rounded-xl text-xs font-semibold flex flex-col items-center justify-center gap-1 border transition-all cursor-pointer ${
                    webcamIndex === idx
                      ? "bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 border-blue-500 shadow-sm"
                      : "bg-slate-50 dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border-slate-200 dark:border-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-800"
                  }`}
                >
                  <span className="font-bold flex items-center gap-1.5">
                    <Video className="w-3.5 h-3.5" />
                    <span>Device Index {idx}</span>
                  </span>
                  <span className="text-[10px] font-normal text-slate-500 dark:text-zinc-400">
                    {idx === 0 ? "(กล้องหลักในเครื่อง / Port 0)" : `(กล้องภายนอก ${idx + 1})`}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-zinc-400 bg-slate-50 dark:bg-zinc-900 p-2.5 rounded-xl border border-slate-200/60 dark:border-zinc-800">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span>เปิดกล้องฮาร์ดแวร์โดยตรงผ่าน OpenCV DirectShow / MSMF (Index 0 = กล้องหลักในเครื่อง)</span>
            </div>
          </div>
        ) : sourceType === "camera" ? (
          <div className="bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-5 space-y-3 shadow-sm">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-700 dark:text-zinc-300 flex items-center gap-2">
                <Camera className="w-4 h-4 text-red-500" />
                <span>เลือกกล้อง CCTV ที่ลงทะเบียนในระบบ:</span>
              </label>
              <Link
                href="/cameras"
                className="text-[11px] text-red-600 dark:text-red-400 hover:underline flex items-center gap-1 font-medium"
              >
                <span>จัดการกล้อง</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            </div>

            {cameras.length === 0 ? (
              <div className="text-center py-6 border border-dashed border-slate-200 dark:border-zinc-800 rounded-xl space-y-2">
                <Camera className="w-8 h-8 text-slate-500 dark:text-zinc-400 mx-auto" />
                <p className="text-xs text-slate-600 dark:text-zinc-400">ยังไม่มีกล้องวงจรปิดในระบบ</p>
                <Link
                  href="/cameras"
                  className="inline-block text-xs font-semibold text-red-600 dark:text-red-400 hover:underline"
                >
                  คลิกที่นี่เพื่อไปเพิ่มกล้องวงจรปิด
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                <select
                  value={selectedCameraId}
                  onChange={e => {
                    setSelectedCameraId(e.target.value);
                    setStreamUrl(null);
                    setResult(null);
                  }}
                  className="w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-white rounded-xl px-3.5 py-3 text-xs focus:outline-none focus:border-red-500/50 font-medium"
                >
                  {cameras.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.location ? `— ${c.location}` : ""} [{c.source_type.toUpperCase()}] ({c.status})
                    </option>
                  ))}
                </select>

                {(() => {
                  const currentCam = cameras.find(c => c.id === selectedCameraId);
                  if (!currentCam) return null;
                  return (
                    <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-500 dark:text-zinc-400 font-mono bg-slate-50 dark:bg-zinc-900/50 p-2.5 rounded-xl border border-slate-200/60 dark:border-zinc-800">
                      <span className="flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full ${
                          currentCam.status === "online" ? "bg-emerald-500 animate-pulse" : "bg-slate-400"
                        }`} />
                        <span>สถานะ: {currentCam.status.toUpperCase()}</span>
                      </span>
                      <span>•</span>
                      <span>ประเภท: {currentCam.source_type.toUpperCase()}</span>
                      {currentCam.location && (
                        <>
                          <span>•</span>
                          <span>ตำแหน่ง: {currentCam.location}</span>
                        </>
                      )}
                      <span className="truncate max-w-xs text-slate-400 dark:text-zinc-500">
                        {currentCam.source_url}
                      </span>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        ) : (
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
              {(file || fileName) ? (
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
            ) : fileName ? (
              <div className="space-y-1">
                <p className="text-emerald-600 dark:text-emerald-400 font-medium text-sm">{fileName}</p>
                <p className="text-emerald-600 dark:text-emerald-400 text-xs font-mono">กำลังเล่นวิดีโอจากเซสชันเดิม (คลิกหากต้องการเปลี่ยนไฟล์)</p>
              </div>
            ) : (
              <div className="space-y-1">
                <p className="text-slate-800 dark:text-zinc-200 font-medium text-sm">ลากไฟล์วิดีโอมาวางที่นี่เพื่อเริ่มต้น</p>
                <p className="text-slate-500 dark:text-zinc-400 text-xs">หรือคลิกเพื่อเลือกไฟล์วิดีโอจากเครื่อง</p>
                <p className="text-slate-500 dark:text-zinc-400 text-[10px] font-mono pt-1">SUPPORTED FORMATS: .MP4, .AVI, .MOV, .MKV</p>
              </div>
            )}
          </div>
        )}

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

        <video ref={notebookVideoRef} playsInline muted autoPlay className="hidden" />
        <canvas ref={notebookCanvasRef} className="hidden" />

        {sourceType === "notebook" ? (
          <button
            type="button"
            onClick={isNotebookLive ? stopNotebookCamera : startNotebookCamera}
            disabled={loading}
            className={`w-full py-3.5 font-semibold text-xs rounded-xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer ${
              loading
                ? "bg-slate-700 text-white cursor-wait"
                : isNotebookLive
                ? "bg-gradient-to-r from-zinc-800 to-zinc-900 hover:from-zinc-700 hover:to-zinc-800 text-white border border-zinc-700 shadow-zinc-900/30"
                : "bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 text-white shadow-emerald-500/20"
            }`}
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>กำลังเชื่อมต่อกล้องในตัวเครื่องและเริ่มประมวลผล AI...</span>
              </>
            ) : isNotebookLive ? (
              <>
                <Square className="w-4 h-4 fill-current text-red-400" />
                <span>หยุดการทำงานกล้อง (Stop Camera)</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" />
                <span>เปิดใช้งานกล้องในตัวเครื่อง (Start Built-in Camera)</span>
              </>
            )}
          </button>
        ) : (
          <button
            type="submit"
            disabled={(sourceType === "file" && !file) || (sourceType === "camera" && !selectedCameraId) || loading}
            className={`w-full py-3.5 font-semibold text-xs rounded-xl transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-md flex items-center justify-center gap-2 cursor-pointer ${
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
                <span>
                  {sourceType === "webcam"
                    ? "กำลังเชื่อมต่อกล้องฮาร์ดแวร์ Index และเริ่มประมวลผล AI..."
                    : sourceType === "camera"
                    ? "กำลังเชื่อมต่อสัญญาณกล้อง CCTV และเริ่มประมวลผล AI..."
                    : "กำลังอัปโหลดวิดีโอและเริ่มประมวลผล AI..."}
                </span>
              </>
            ) : (streamUrl && mode === "stream") ? (
              <>
                <Radio className="w-4 h-4 animate-pulse text-emerald-200" />
                <span>กำลังเล่นสัญญาณสด Real-Time (กดอีกครั้งเพื่อเชื่อมต่อใหม่)</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" />
                <span>
                  {sourceType === "webcam"
                    ? "เริ่มสตรีมและวิเคราะห์สดจาก Device Index"
                    : sourceType === "camera"
                    ? "เริ่มดึงสัญญาณสดและตรวจจับแบบ Real-Time"
                    : mode === "stream"
                    ? "เริ่มเล่นวิดีโอและตรวจจับแบบ Real-Time"
                    : "เริ่มวิเคราะห์สรุปผลทั้งวิดีโอ"}
                </span>
              </>
            )}
          </button>
        )}
      </form>

      {/* Notebook Live Player Viewport */}
      {sourceType === "notebook" && isNotebookLive && (
        <div className={`transition-all duration-300 ${playerWidthClass}`}>
          <div className="bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-5 space-y-4 shadow-xl">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-zinc-800 pb-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <Laptop className="w-4 h-4 text-emerald-500 animate-pulse" />
                <span>ภาพสดจากกล้องในตัวเครื่อง (Live Built-in Camera)</span>
              </div>

              {/* Player Size Selector */}
              <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-zinc-900 p-1 rounded-xl border border-slate-200 dark:border-zinc-800">
                <span className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 px-1.5">ขนาดจอ:</span>
                <button
                  type="button"
                  onClick={() => setPlayerSize("compact")}
                  className={`px-2 py-1 rounded-lg text-[11px] font-mono transition-all cursor-pointer ${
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
                  className={`px-2 py-1 rounded-lg text-[11px] font-mono transition-all cursor-pointer ${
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
                  className={`px-2 py-1 rounded-lg text-[11px] font-mono transition-all cursor-pointer ${
                    playerSize === "large"
                      ? "bg-white dark:bg-zinc-800 text-slate-900 dark:text-white font-bold shadow-sm"
                      : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  กว้างสุด
                </button>
              </div>
            </div>

            {/* Viewport */}
            <div className="relative aspect-video bg-black rounded-xl overflow-hidden border border-zinc-800 shadow-2xl flex items-center justify-center group">
              {showAiOverlay && notebookAnnotatedFrame ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={notebookAnnotatedFrame}
                  alt="Real-Time Pose & Fight Detection"
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-zinc-500 font-mono text-xs">
                  <span>กำลังรอเฟรมประมวลผล AI...</span>
                </div>
              )}

              {/* HUD Status */}
              <div className="absolute top-3 left-3 bg-black/80 backdrop-blur-md px-3 py-1.5 rounded-lg border border-emerald-500/40 text-[11px] font-mono text-emerald-400 flex items-center gap-2 z-10">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
                <span>LIVE BUILT-IN CAM • BiGRU BEST_NOW2 (GPU)</span>
              </div>

              {/* Fight Detected Alert Overlay */}
              {notebookFightDetected && (
                <div className="absolute top-3 right-3 bg-red-600/90 backdrop-blur-md px-3 py-1.5 rounded-lg border border-red-400 text-white text-xs font-bold font-mono animate-bounce flex items-center gap-1.5 shadow-lg shadow-red-600/50 z-10">
                  <AlertTriangle className="w-4 h-4" />
                  <span>FIGHT DETECTED: {(notebookConfidence * 100).toFixed(0)}%</span>
                </div>
              )}
            </div>

            {/* Action Bar */}
            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={stopNotebookCamera}
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>หยุดกล้อง (Stop)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowAiOverlay(prev => !prev)}
                  className="px-3.5 py-2 bg-slate-100 dark:bg-zinc-900 hover:bg-slate-200 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-300 rounded-xl text-xs font-medium border border-slate-200 dark:border-zinc-800 transition-colors cursor-pointer"
                >
                  {showAiOverlay ? "ซ่อน Skeleton" : "แสดง Skeleton"}
                </button>
              </div>

              <div className="flex items-center gap-3 text-xs font-mono text-slate-500 dark:text-zinc-400">
                <span>FPS: {notebookFps}</span>
                <span>Latency: {notebookLatency}ms</span>
              </div>
            </div>
          </div>
        </div>
      )}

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
              {/* Live MJPEG Stream Element (แสดงภาพเฟรมล่าสุดค้างไว้เมื่อกด Pause ไม่จอดำ) */}
              {streamUrl && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={streamUrl}
                  alt="Real-Time Detection Stream"
                  className="w-full h-full object-contain"
                  onError={() => {
                    if (!isPaused) {
                      setError("เกิดข้อผิดพลาดในการโหลด Live Stream กรุณากดทดสอบใหม่อีกครั้ง");
                    }
                  }}
                />
              )}

              {/* Transparent Glass Paused Overlay (แผ่นโปร่งใสแสดงสถานะหยุด สามารถมองทะลุเห็นภาพวิดีโอข้างหลังได้ชัดเจน) */}
              {isPaused && (
                <div className="absolute inset-0 bg-black/40 backdrop-blur-[1.5px] flex flex-col items-center justify-center z-10 transition-all">
                  <div className="bg-black/80 backdrop-blur-xl border border-white/15 px-6 py-4 rounded-2xl flex flex-col items-center gap-3 shadow-2xl animate-in zoom-in-95 duration-150">
                    <div className="w-10 h-10 rounded-full bg-red-600/20 border border-red-500 flex items-center justify-center text-red-500 animate-pulse">
                      <Pause className="w-5 h-5" />
                    </div>
                    <div className="text-center">
                      <p className="text-xs font-mono text-white font-bold tracking-wider">PAUSED (หยุดชั่วคราว)</p>
                      <p className="text-[10px] text-zinc-400 font-mono mt-0.5">วิดีโอหยุดอยู่ที่เฟรมปัจจุบัน</p>
                    </div>
                    <button
                      type="button"
                      onClick={handleTogglePause}
                      className="px-5 py-2 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-lg shadow-red-600/30 transition-all hover:scale-105 cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>เล่นต่อ (Resume)</span>
                    </button>
                  </div>
                </div>
              )}

              {/* HUD Status Badge */}
              <div className="absolute top-3 left-3 bg-black/80 backdrop-blur-md px-3 py-1.5 rounded-lg border border-red-500/40 text-[11px] font-mono text-red-400 flex items-center gap-2 z-10">
                <span className={`h-2 w-2 rounded-full ${isPaused ? "bg-amber-500" : "bg-red-500 animate-ping"}`} />
                <span>
                  {isPaused
                    ? "STREAM PAUSED (หยุดชั่วคราว)"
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
                  onClick={handleTogglePause}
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

            {/* Live Fight Alert Banner (เด้งเตือนทันทีเมื่อ AI ตรวจพบการต่อสู้) */}
            {activeAlert && (
              <div className="bg-red-600/15 border-2 border-red-500/80 rounded-2xl p-4 flex items-center justify-between animate-pulse shadow-lg shadow-red-500/20">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-red-600 text-white flex items-center justify-center font-bold shadow-md shadow-red-600/40">
                    <AlertTriangle className="w-6 h-6 animate-bounce" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-red-600 dark:text-red-400 flex items-center gap-2">
                      <span>ตรวจพบการทะเลาะวิวาท (FIGHT DETECTED)!</span>
                      <span className="px-2 py-0.5 rounded-md bg-red-600 text-white text-[10px] font-mono">
                        {(activeAlert.confidence * 100).toFixed(1)}% CONFIDENCE
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-zinc-400 font-mono mt-0.5">
                      เวลาที่ตรวจพบ: {activeAlert.time} | บันทึกภาพ Snapshot และสร้างประวัติเหตุการณ์เรียบร้อย
                    </div>
                  </div>
                </div>
                <Link
                  href={`/incidents/${activeAlert.incidentId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-md shrink-0"
                >
                  <span>ดูเหตุการณ์</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}

            {/* Captured Fight Snapshots Gallery (ภาพหลักฐานที่บันทึกได้อัตโนมัติ) */}
            <div className="bg-slate-50 dark:bg-zinc-900/60 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-zinc-800 pb-2.5">
                <div className="flex items-center gap-2">
                  <Camera className="w-4 h-4 text-red-500" />
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    ภาพหลักฐานที่ตรวจพบอัตโนมัติ (Live Snapshots Gallery)
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-red-500/10 text-red-600 dark:text-red-400 text-[10px] font-mono font-bold">
                    {capturedSnapshots.length} รูป
                  </span>
                </div>
                {capturedSnapshots.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCapturedSnapshots([])}
                    className="text-[11px] font-mono text-slate-500 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                  >
                    ล้างประวัติในเซสชันนี้
                  </button>
                )}
              </div>

              {capturedSnapshots.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500 dark:text-zinc-400 font-mono">
                  ยังไม่พบเหตุการณ์ทะเลาะวิวาท — เมื่อ AI ตรวจพบจะบันทึกภาพหลักฐานและแสดงที่นี่อัตโนมัติ
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {capturedSnapshots.map((snap) => (
                    <div
                      key={snap.id}
                      onClick={() => setPreviewSnapshot(snap)}
                      className="group relative bg-black rounded-xl overflow-hidden border border-slate-200 dark:border-zinc-800 hover:border-red-500 cursor-pointer transition-all shadow-md hover:shadow-red-500/10"
                    >
                      <div className="aspect-video w-full overflow-hidden">
                        <img
                          src={snap.url}
                          alt="Fight snapshot"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        />
                      </div>
                      <div className="p-2 bg-white/95 dark:bg-zinc-950 flex items-center justify-between text-[10px] font-mono">
                        <span className="text-red-600 dark:text-red-400 font-bold">
                          {(snap.confidence * 100).toFixed(1)}%
                        </span>
                        <span className="text-slate-500 dark:text-zinc-400">
                          {snap.time}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Snapshot Preview Modal */}
      {previewSnapshot && (
        <div 
          className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setPreviewSnapshot(null)}
        >
          <div 
            className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl max-w-2xl w-full p-5 space-y-4 shadow-2xl animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-zinc-800 pb-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <Camera className="w-4 h-4 text-red-500" />
                <span>ภาพหลักฐานเหตุการณ์ (Fight Snapshot Evidence)</span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewSnapshot(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-900 transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative aspect-video bg-black rounded-xl overflow-hidden border border-zinc-800">
              <img
                src={previewSnapshot.url}
                alt="Enlarged snapshot"
                className="w-full h-full object-contain"
              />
            </div>

            <div className="flex items-center justify-between text-xs font-mono">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-md bg-red-500/10 text-red-600 dark:text-red-400 font-bold">
                  ความมั่นใจ: {(previewSnapshot.confidence * 100).toFixed(1)}%
                </span>
                <span className="text-slate-500 dark:text-zinc-400">
                  เวลา: {previewSnapshot.time}
                </span>
              </div>
              {previewSnapshot.incidentId && (
                <Link
                  href={`/incidents/${previewSnapshot.incidentId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 bg-red-600 hover:bg-red-500 text-white rounded-xl font-sans text-xs font-semibold flex items-center gap-1.5 transition-all shadow-md"
                >
                  <span>เปิดดูหน้าประวัติเหตุการณ์</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              )}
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

