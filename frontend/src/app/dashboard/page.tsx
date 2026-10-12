"use client";

import { useState, useEffect, useCallback } from "react";
import { api } from "@/lib/api";
import type { Camera, Incident, Stats, WSEvent } from "@/types";
import { useWebSocket } from "@/lib/useWebSocket";
import { useLanguage } from "@/components/LanguageProvider";
import SystemHealthMonitor from "@/components/SystemHealthMonitor";
import Link from "next/link";
import {
  Video,
  AlertOctagon,
  Activity,
  Clock,
  Plus,
  ChevronRight,
  ShieldAlert,
  Radio,
  CheckCircle2,
  Tv,
  Play,
  Pause,
  X,
  ExternalLink,
  Cpu,
  Camera as CameraIcon,
  RotateCcw
} from "lucide-react";

export default function DashboardPage() {
  const { language, t } = useLanguage();
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [recentIncidents, setRecentIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showHealth, setShowHealth] = useState(true);

  // Featured Live Surveillance Monitor States
  const [selectedLiveCamId, setSelectedLiveCamId] = useState<string | null>(null);
  const [isLiveMonitorPlaying, setIsLiveMonitorPlaying] = useState<boolean>(true);
  const [liveMonitorSessionId, setLiveMonitorSessionId] = useState<string>("");
  const [monitorKey, setMonitorKey] = useState<number>(Date.now());

  // Live Stream Modal State
  const [activeStreamCam, setActiveStreamCam] = useState<Camera | null>(null);
  const [modalSessionId, setModalSessionId] = useState<string>("");

  function handleSelectLiveCam(camId: string) {
    if (selectedLiveCamId === camId && isLiveMonitorPlaying) return;
    if (liveMonitorSessionId) {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
      fetch(`${apiUrl}/api/stream/stop?session_id=${encodeURIComponent(liveMonitorSessionId)}&clear_pos=true`, { method: "POST" }).catch(() => {});
    }
    const newSessionId = "dash_live_main_" + Math.random().toString(36).substring(2, 9);
    setLiveMonitorSessionId(newSessionId);
    setSelectedLiveCamId(camId);
    setIsLiveMonitorPlaying(true);
    setMonitorKey(Date.now());
  }

  function handleToggleLiveMonitor() {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
    if (isLiveMonitorPlaying) {
      setIsLiveMonitorPlaying(false);
      if (liveMonitorSessionId) {
        fetch(`${apiUrl}/api/stream/stop?session_id=${encodeURIComponent(liveMonitorSessionId)}&clear_pos=false`, { method: "POST" }).catch(() => {});
      }
    } else {
      const newSessionId = "dash_live_main_" + Math.random().toString(36).substring(2, 9);
      setLiveMonitorSessionId(newSessionId);
      setIsLiveMonitorPlaying(true);
      setMonitorKey(Date.now());
    }
  }

  function handleStartLiveModal(camera: Camera) {
    const sId = "dash_live_" + Math.random().toString(36).substring(2, 9);
    setModalSessionId(sId);
    setActiveStreamCam(camera);
  }

  function handleCloseLiveModal() {
    if (modalSessionId) {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
      fetch(`${apiUrl}/api/stream/stop?session_id=${modalSessionId}`, {
        method: "POST"
      }).catch(() => {});
    }
    setActiveStreamCam(null);
    setModalSessionId("");
  }

  const loadData = useCallback(async (isRetry = false) => {
    try {
      const results = await Promise.allSettled([
        api.cameras.list(),
        api.incidents.stats(),
        api.incidents.list({ limit: 10 }),
      ]);
      
      let hasAnySuccess = false;
      if (results[0].status === "fulfilled") {
        const loadedCams = results[0].value;
        setCameras(loadedCams);
        hasAnySuccess = true;
        setSelectedLiveCamId(prev => {
          if (prev && loadedCams.some(c => c.id === prev)) return prev;
          const webcamCam = loadedCams.find(c => c.source_type === "webcam");
          return webcamCam ? webcamCam.id : (loadedCams[0]?.id || null);
        });
        setLiveMonitorSessionId(prev => prev || ("dash_live_main_" + Math.random().toString(36).substring(2, 9)));
      }
      if (results[1].status === "fulfilled") {
        setStats(results[1].value);
        hasAnySuccess = true;
      }
      if (results[2].status === "fulfilled") {
        setRecentIncidents(results[2].value?.items || []);
        hasAnySuccess = true;
      }

      const rejections = results.filter(r => r.status === "rejected") as PromiseRejectedResult[];

      if (rejections.length === 0) {
        setError(null);
      } else if (!isRetry && !hasAnySuccess) {
        setTimeout(() => loadData(true), 1500);
      } else if (rejections.length === results.length) {
        setError(language === "th" 
          ? "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ Backend ได้ กรุณาตรวจสอบว่าเซิร์ฟเวอร์กำลังทำงานอยู่ที่ Port 8000"
          : "Cannot connect to backend server. Please verify backend is running on Port 8000."
        );
      } else {
        const errorDetails = rejections.map(r => r.reason?.message || "connection error").join(", ");
        setError(`${language === "th" ? "บางข้อมูลไม่สามารถโหลดได้" : "Some data failed to load"}: ${errorDetails}`);
      }
    } catch (err) {
      console.error("Failed to load dashboard data:", err);
      if (!isRetry) {
        setTimeout(() => loadData(true), 1500);
      } else {
        setError(language === "th" ? "เกิดข้อผิดพลาดในการโหลดข้อมูล" : "Failed to load dashboard data");
      }
    } finally {
      setLoading(false);
    }
  }, [language]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Poll every 30s
  useEffect(() => {
    const tInterval = setInterval(loadData, 30000);
    return () => clearInterval(tInterval);
  }, [loadData]);

  const handleWsEvent = useCallback((event: WSEvent) => {
    if (event.type === "fight_detected") {
      setStats(prev => prev ? { ...prev, today_incidents: prev.today_incidents + 1 } : null);
      loadData();
    } else if (event.type === "camera_status") {
      setCameras(prev => prev.map(c =>
        c.id === event.camera_id ? { ...c, status: event.status } : c
      ));
    }
  }, [loadData]);

  useWebSocket(handleWsEvent);

  const selectedCam = cameras.find(c => c.id === selectedLiveCamId) || cameras.find(c => c.source_type === "webcam") || cameras[0] || null;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex items-center gap-3 text-slate-400 text-sm font-mono animate-pulse">
          <Activity className="w-5 h-5 text-red-500 animate-spin" />
          <span>{language === "th" ? "กำลังเชื่อมต่อฐานข้อมูลศูนย์ปฏิบัติการ..." : "Connecting to SOC Database..."}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl flex items-center justify-between text-sm shadow-sm">
          <div className="flex items-center gap-2">
            <AlertOctagon className="w-4 h-4" />
            <span>{error}</span>
          </div>
          <button onClick={() => loadData()} className="bg-white border border-red-200 hover:bg-red-50 text-red-700 px-3 py-1.5 rounded-lg transition-colors font-medium">
            {t.btn_retry}
          </button>
        </div>
      )}

      {/* Title & Telemetry Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Radio className="w-5 h-5 text-red-500 animate-pulse" />
            <span>{t.dash_title}</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono">{t.dash_subtitle}</p>
        </div>

        <button
          onClick={() => setShowHealth(!showHealth)}
          className={`px-3 py-2 rounded-xl border text-xs font-medium transition-all flex items-center gap-2 shadow-sm self-start sm:self-auto ${
            showHealth
              ? "bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 font-semibold"
              : "bg-white dark:bg-zinc-950 border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <Cpu className="w-4 h-4 text-red-500" />
          <span>{showHealth ? t.health_view_toggle_hide : t.health_view_toggle_show}</span>
        </button>
      </div>

      {/* Real-time System Health Monitoring Dashboard (Live GPU, RAM, CPU, Storage, AI Telemetry) */}
      {showHealth && (
        <div className="animate-in fade-in duration-300">
          <SystemHealthMonitor />
        </div>
      )}

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: t.dash_today_incidents, value: stats?.today_incidents ?? 0, icon: AlertOctagon, color: "text-red-700 dark:text-red-400", border: "border-red-200/90 dark:border-red-600/30", bg: "bg-red-50/80 dark:bg-red-950/30" },
          { label: t.dash_pending_review, value: stats?.unreviewed_incidents ?? 0, icon: Clock, color: "text-amber-700 dark:text-amber-400", border: "border-amber-200/90 dark:border-amber-500/30", bg: "bg-amber-50/80 dark:bg-amber-950/30" },
          { label: t.dash_cameras_online, value: `${stats?.cameras_online ?? 0}/${stats?.cameras_total ?? 0}`, icon: Video, color: "text-emerald-700 dark:text-emerald-400", border: "border-emerald-200/90 dark:border-emerald-500/30", bg: "bg-emerald-50/80 dark:bg-emerald-950/30" },
          { label: t.dash_total_incidents, value: stats?.total_incidents ?? 0, icon: ShieldAlert, color: "text-blue-700 dark:text-blue-400", border: "border-blue-200/90 dark:border-blue-500/30", bg: "bg-blue-50/80 dark:bg-blue-950/30" },
        ].map(s => {
          const Icon = s.icon;
          return (
            <div key={s.label} className={`bg-white dark:bg-zinc-950 border ${s.border} rounded-2xl p-4 shadow-sm shadow-slate-200/50 dark:shadow-none flex items-center justify-between`}>
              <div>
                <div className="text-[11px] font-mono text-slate-500 dark:text-zinc-400 uppercase tracking-wider">{s.label}</div>
                <div className={`text-2xl font-bold font-mono mt-1 ${s.color}`}>{s.value}</div>
              </div>
              <div className={`w-11 h-11 rounded-xl ${s.bg} border ${s.border} flex items-center justify-center ${s.color}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Featured Live Surveillance Monitor Section */}
      {cameras.length > 0 && selectedCam && (
        <div className="bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-sm shadow-slate-200/50 dark:shadow-none space-y-0">
          {/* Monitor Header */}
          <div className="p-4 sm:px-6 sm:py-3.5 border-b border-slate-200/90 dark:border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-50/50 dark:bg-zinc-900/40">
            <div className="flex items-center gap-3">
              <div className="relative flex items-center justify-center">
                <span className="w-3 h-3 rounded-full bg-red-500 animate-ping absolute" />
                <span className="w-2.5 h-2.5 rounded-full bg-red-600 relative" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <span>{language === "th" ? "จอมอนิเตอร์ตรวจจับแบบเรียลไทม์ (LIVE MONITOR)" : "LIVE SURVEILLANCE MONITOR"}</span>
                  </h2>
                  <span className="text-[10px] font-mono uppercase bg-red-100 dark:bg-red-950/80 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800 px-2 py-0.5 rounded-md font-semibold">
                    {selectedCam.source_type === "webcam" ? "USB WEBCAM" : "CCTV STREAM"}
                  </span>
                  <span className={`text-[10px] font-mono px-2 py-0.5 rounded-md border ${
                    selectedCam.status === "online" 
                      ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-600/50 text-emerald-700 dark:text-emerald-400 font-medium"
                      : "bg-slate-100 dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 text-slate-500 dark:text-zinc-400"
                  }`}>
                    {selectedCam.name}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-zinc-400 font-mono mt-0.5">
                  {selectedCam.location || (language === "th" ? "ตำแหน่งกล้อง" : "Location")} • Threshold: {(selectedCam.threshold * 100).toFixed(0)}%
                </p>
              </div>
            </div>

            {/* Monitor Controls */}
            <div className="flex items-center gap-2 flex-wrap sm:self-auto self-start">
              {/* Camera Switcher Dropdown */}
              <div className="relative">
                <select
                  value={selectedCam.id}
                  onChange={(e) => handleSelectLiveCam(e.target.value)}
                  className="text-xs bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-slate-800 dark:text-zinc-200 rounded-xl px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-red-500 font-medium cursor-pointer"
                >
                  {cameras.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.source_type === "webcam" ? "[USB] " : "[CCTV] "} {c.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Play / Pause Toggle */}
              <button
                onClick={handleToggleLiveMonitor}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all border shadow-sm ${
                  isLiveMonitorPlaying
                    ? "bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400 hover:bg-amber-100"
                    : "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100"
                }`}
                title={isLiveMonitorPlaying ? "Pause Live Feed" : "Resume Live Feed"}
              >
                {isLiveMonitorPlaying ? (
                  <>
                    <Pause className="w-3.5 h-3.5 fill-current" />
                    <span>{language === "th" ? "พักภาพสด" : "Pause"}</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>{language === "th" ? "เริ่มเล่นภาพสด" : "Play"}</span>
                  </>
                )}
              </button>

              {/* Deep Link to Video Test / AI Lab */}
              <Link
                href={`/test?camera_id=${selectedCam.id}&autostart=1`}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all"
                title="Open in AI Detection Lab for Detailed Keypoints"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{language === "th" ? "ทดสอบในแล็บ AI" : "AI Lab"}</span>
              </Link>
            </div>
          </div>

          {/* Video Player Display */}
          <div className="relative aspect-video max-h-[520px] w-full bg-black flex items-center justify-center overflow-hidden">
            {isLiveMonitorPlaying ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  key={`monitor-${selectedCam.id}-${monitorKey}`}
                  src={`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}/api/stream/video?video_path=${encodeURIComponent(selectedCam.id)}&session_id=${encodeURIComponent(liveMonitorSessionId)}&threshold=${selectedCam.threshold}&_t=${monitorKey}`}
                  alt={`Live Feed - ${selectedCam.name}`}
                  className="w-full h-full object-contain"
                />

                {/* Live Overlays */}
                <div className="absolute top-3 left-3 bg-black/75 backdrop-blur-md px-3 py-1.5 rounded-lg text-xs font-mono text-emerald-400 border border-emerald-500/30 flex items-center gap-2 shadow-md">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="font-semibold">{language === "th" ? "ระบบตรวจจับ AI กำลังทำงานสด" : "LIVE AI INFERENCE ACTIVE"}</span>
                </div>

                <div className="absolute top-3 right-3 bg-black/75 backdrop-blur-md px-3 py-1.5 rounded-lg text-xs font-mono text-slate-300 border border-zinc-700 flex items-center gap-2 shadow-md">
                  <span className="text-red-400 font-bold">{selectedCam.name}</span>
                  <span className="text-zinc-500">|</span>
                  <span>Threshold: {(selectedCam.threshold * 100).toFixed(0)}%</span>
                </div>
              </>
            ) : (
              <div 
                onClick={handleToggleLiveMonitor}
                className="w-full h-full flex flex-col items-center justify-center gap-3 cursor-pointer group bg-zinc-950 p-6"
              >
                <div className="w-16 h-16 rounded-full bg-red-600/90 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                  <Play className="w-8 h-8 fill-current ml-1" />
                </div>
                <div className="text-center space-y-1">
                  <p className="text-sm font-semibold text-slate-200">
                    {language === "th" ? "การแสดงผลสดถูกหยุดชั่วคราว" : "Live Stream Paused"}
                  </p>
                  <p className="text-xs text-slate-400">
                    {language === "th" ? "คลิกเพื่อเริ่มรับชมภาพสดและระบบตรวจจับการต่อสู้แบบเรียลไทม์" : "Click to resume live stream and real-time detection"}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Camera Grid Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">{t.dash_cctv_units}</h2>
            <span className="text-[11px] font-mono text-slate-500 dark:text-zinc-400">({cameras.length} UNITS)</span>
          </div>
          <Link href="/cameras" className="text-xs text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 font-medium flex items-center gap-1 transition-colors">
            <span>{t.dash_manage_cameras}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {cameras.length === 0 ? (
          <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 border-dashed rounded-2xl p-12 text-center space-y-3 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-400 dark:text-zinc-600 mx-auto flex items-center justify-center">
              <Video className="w-6 h-6" />
            </div>
            <p className="text-sm text-slate-600 dark:text-zinc-400">{t.dash_no_cameras}</p>
            <Link href="/cameras" className="inline-flex items-center gap-2 text-xs text-red-700 dark:text-red-400 hover:text-red-800 dark:hover:text-red-300 font-medium border border-red-200 dark:border-red-600/30 bg-red-50 dark:bg-red-950/30 px-4 py-2 rounded-xl">
              <Plus className="w-4 h-4" />
              <span>{t.dash_add_first_cam}</span>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {cameras.map(camera => {
              const isSelected = selectedCam?.id === camera.id;
              return (
                <div
                  key={camera.id}
                  className={`bg-white dark:bg-zinc-950 border rounded-2xl p-4 space-y-3 transition-all flex flex-col justify-between ${
                    isSelected
                      ? "border-red-500 ring-2 ring-red-500/30 shadow-md shadow-red-500/10 dark:shadow-red-950/30 bg-red-50/10 dark:bg-red-950/10"
                      : "border-slate-200/90 dark:border-zinc-800 shadow-sm shadow-slate-200/50 dark:shadow-none hover:border-slate-300 dark:hover:border-zinc-700"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate">{camera.name}</h3>
                          {isSelected && (
                            <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse flex-shrink-0" title="Active on Main Monitor" />
                          )}
                        </div>
                        <p className="text-slate-500 dark:text-zinc-400 text-xs mt-0.5 truncate">{camera.location || (language === "th" ? "ไม่ได้ระบุสถานที่" : "Unspecified location")}</p>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono border whitespace-nowrap ${
                        camera.status === "online" ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-600/50 text-emerald-700 dark:text-emerald-400 font-medium" : "bg-slate-100 dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 text-slate-500 dark:text-zinc-400"
                      }`}>
                        {camera.status}
                      </span>
                    </div>

                    <div 
                      onClick={() => handleSelectLiveCam(camera.id)}
                      className={`aspect-video bg-black rounded-xl overflow-hidden relative border flex items-center justify-center cursor-pointer group mt-3 ${
                        isSelected ? "border-red-500/60" : "border-zinc-800"
                      }`}
                      title={language === "th" ? "คลิกเพื่อสลับภาพสดไปยังจอมอนิเตอร์หลัก" : "Click to show on main live monitor"}
                    >
                      <Tv className="w-8 h-8 text-zinc-700 group-hover:scale-110 transition-transform" />
                      <div className="absolute top-2 left-2 bg-black/80 backdrop-blur-md px-2 py-1 rounded text-[10px] font-mono text-zinc-400 flex items-center gap-1.5">
                        <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? "bg-red-500 animate-ping" : "bg-emerald-400 animate-pulse"}`} />
                        <span>{isSelected ? (language === "th" ? "จอมอนิเตอร์" : "MONITOR") : t.dash_live_badge}</span>
                      </div>
                      <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1.5 text-white">
                        <div className="w-10 h-10 rounded-full bg-red-600/90 flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform">
                          <Play className="w-4 h-4 fill-current ml-0.5" />
                        </div>
                        <span className="text-[11px] font-medium tracking-wide">
                          {isSelected 
                            ? (language === "th" ? "กำลังแสดงผลบนหน้าจอหลัก" : "Active on Main Monitor")
                            : (language === "th" ? "แสดงบนหน้าจอหลัก" : "Show on Main Monitor")
                          }
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-zinc-900">
                    <span className="text-[10px] font-mono text-slate-500 dark:text-zinc-400">
                      Threshold: {(camera.threshold * 100).toFixed(0)}%
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleStartLiveModal(camera)}
                        className="text-xs text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-200 font-medium transition-colors"
                        title={language === "th" ? "เปิดดูแบบหน้าต่างป๊อปอัป" : "Open as modal"}
                      >
                        {language === "th" ? "ป๊อปอัป" : "Modal"}
                      </button>
                      <button
                        onClick={() => handleSelectLiveCam(camera.id)}
                        className={`text-xs font-medium flex items-center gap-1 cursor-pointer transition-colors ${
                          isSelected
                            ? "text-red-600 dark:text-red-400 font-semibold"
                            : "text-slate-700 dark:text-zinc-300 hover:text-red-600 dark:hover:text-red-400"
                        }`}
                      >
                        <span>{isSelected ? (language === "th" ? "กำลังรับชม" : "Active") : (language === "th" ? "เลือกดู" : "Select")}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
            <Link
              href="/cameras"
              className="border border-dashed border-slate-300 dark:border-zinc-800 hover:border-slate-400 dark:hover:border-zinc-700 bg-white/60 dark:bg-zinc-950 hover:bg-white dark:hover:bg-zinc-900 rounded-2xl p-6 flex flex-col items-center justify-center text-slate-500 dark:text-zinc-500 hover:text-slate-800 dark:hover:text-zinc-300 transition-all group min-h-[180px] shadow-sm shadow-slate-200/30 dark:shadow-none"
            >
              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 flex items-center justify-center group-hover:border-slate-300 dark:group-hover:border-zinc-700 transition-colors mb-2">
                <Plus className="w-5 h-5" />
              </div>
              <span className="text-xs font-medium">{t.dash_add_new_cam}</span>
            </Link>
          </div>
        )}
      </div>

      {/* Incidents Table Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">{t.dash_recent_incidents}</h2>
          <Link href="/incidents" className="text-xs text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 font-medium flex items-center gap-1 transition-colors">
            <span>{t.dash_view_all_history}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {recentIncidents.length === 0 ? (
          <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl p-8 text-center text-xs text-slate-500 dark:text-zinc-400 font-mono shadow-sm">
            {t.dash_no_recent_incidents}
          </div>
        ) : (
          <div className="bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-sm shadow-slate-200/50 dark:shadow-none">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100/90 dark:bg-zinc-900 border-b border-slate-200/90 dark:border-zinc-800 text-slate-600 dark:text-zinc-400 font-mono uppercase text-[10px]">
                  <tr>
                    <th className="px-4 py-3">{t.dash_col_datetime}</th>
                    <th className="px-4 py-3">{t.dash_col_camera}</th>
                    <th className="px-4 py-3 text-center">{t.dash_col_confidence}</th>
                    <th className="px-4 py-3 text-center">{t.dash_col_status}</th>
                    <th className="px-4 py-3 text-right">{t.dash_col_actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 dark:divide-zinc-800/80">
                  {recentIncidents.map((inc, i) => (
                    <tr key={inc.id} className={`hover:bg-slate-50/80 dark:hover:bg-zinc-900/60 transition-colors ${i === 0 ? "bg-red-50/60 dark:bg-red-950/20" : ""}`}>
                      <td className="px-4 py-3 text-slate-700 dark:text-zinc-300 font-mono whitespace-nowrap">
                        {new Date(inc.timestamp).toLocaleString(language === "th" ? "th-TH" : "en-US")}
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-slate-900 dark:text-white font-medium">{inc.camera_name}</div>
                        <div className="text-slate-500 dark:text-zinc-400 text-[11px]">{inc.location}</div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`font-mono font-bold ${inc.confidence > 0.8 ? "text-red-700 dark:text-red-400" : "text-amber-700 dark:text-amber-400"}`}>
                          {(inc.confidence * 100).toFixed(1)}%
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-medium ${
                          inc.reviewed
                            ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-600/40 font-medium"
                            : "bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-600/40 font-medium"
                        }`}>
                          {inc.reviewed ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                          <span>{inc.reviewed ? t.dash_status_reviewed : t.dash_status_pending}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono">
                        <Link href={`/incidents/${inc.id}`} className="text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 font-medium">
                          {t.dash_btn_view_details}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Live Stream Preview Modal */}
      {activeStreamCam && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl w-full max-w-4xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-900/50">
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 rounded-full bg-red-500 animate-ping" />
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <span>{activeStreamCam.name}</span>
                    <span className="text-[10px] font-mono uppercase bg-red-100 dark:bg-red-950/80 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800 px-2 py-0.5 rounded-md">
                      {t.dash_modal_live_stream}
                    </span>
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 font-mono mt-0.5">
                    {activeStreamCam.location || (language === "th" ? "ตำแหน่งกล้อง" : "Camera location")} • Threshold: {(activeStreamCam.threshold * 100).toFixed(0)}%
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href={`/test?camera_id=${activeStreamCam.id}&autostart=1`}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 rounded-lg text-xs font-medium transition-all"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{t.dash_modal_goto_test}</span>
                </Link>
                <button
                  onClick={handleCloseLiveModal}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Video Stream Area */}
            <div className="relative aspect-video bg-black flex items-center justify-center overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}/api/stream/video?video_path=${activeStreamCam.id}&session_id=${modalSessionId}&threshold=${activeStreamCam.threshold}`}
                alt={`Live Feed - ${activeStreamCam.name}`}
                className="w-full h-full object-contain"
              />
              <div className="absolute top-3 left-3 bg-black/70 backdrop-blur-md px-2.5 py-1 rounded-md text-[11px] font-mono text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>{t.dash_modal_ai_active}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
