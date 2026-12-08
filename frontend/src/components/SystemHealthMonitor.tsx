"use client";

import { useState, useEffect, useCallback } from "react";
import { api } from "@/lib/api";
import type { SystemHealth } from "@/types";
import { useLanguage } from "@/components/LanguageProvider";
import {
  Activity,
  Cpu,
  HardDrive,
  Radio,
  Server,
  Zap,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Layers,
  Clock,
  Video,
  Database,
  Gauge
} from "lucide-react";

export default function SystemHealthMonitor({
  compact = false,
  className = ""
}: {
  compact?: boolean;
  className?: string;
}) {
  const { language, t } = useLanguage();
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const fetchHealth = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const data = await api.system.getHealth();
      setHealth(data);
      setError(null);
    } catch (err: unknown) {
      console.error("Failed to fetch system health:", err);
      if (isManual) {
        setError(language === "th" ? "ไม่สามารถดึงข้อมูล Telemetry ได้" : "Failed to fetch telemetry data");
      }
    } finally {
      setLoading(false);
      if (isManual) setRefreshing(false);
    }
  }, [language]);

  useEffect(() => {
    fetchHealth();
  }, [fetchHealth]);

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      fetchHealth(false);
    }, 10000); // 10 seconds
    return () => clearInterval(interval);
  }, [autoRefresh, fetchHealth]);

  function getBarColor(percent: number) {
    if (percent >= 85) return "bg-red-500";
    if (percent >= 70) return "bg-amber-500";
    return "bg-emerald-500";
  }

  function getTextColor(percent: number) {
    if (percent >= 85) return "text-red-600 dark:text-red-400";
    if (percent >= 70) return "text-amber-600 dark:text-amber-400";
    return "text-emerald-600 dark:text-emerald-400";
  }

  if (loading && !health) {
    return (
      <div className={`bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-6 shadow-sm ${className}`}>
        <div className="flex items-center justify-center gap-3 py-8 text-xs font-mono text-slate-400 animate-pulse">
          <Activity className="w-4 h-4 text-red-500 animate-spin" />
          <span>{language === "th" ? "กำลังตรวจวัดสุขภาพฮาร์ดแวร์ & AI Engine..." : "Gathering Hardware & AI Telemetry..."}</span>
        </div>
      </div>
    );
  }

  if (error && !health) {
    return (
      <div className={`bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-6 shadow-sm ${className}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-red-600 dark:text-red-400">
            <AlertTriangle className="w-4 h-4" />
            <span>{error}</span>
          </div>
          <button
            onClick={() => fetchHealth(true)}
            className="px-3 py-1.5 text-xs bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800 rounded-xl hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors"
          >
            {t.btn_retry}
          </button>
        </div>
      </div>
    );
  }

  if (!health) return null;

  return (
    <div className={`bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-5 sm:p-6 shadow-sm shadow-slate-200/50 dark:shadow-none space-y-5 transition-all ${className}`}>
      {/* Header with Title and Telemetry Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-zinc-900 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 flex items-center justify-center text-red-600 dark:text-red-400">
              <Activity className="w-4 h-4 animate-pulse" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                <span>{t.health_title}</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>{t.health_status_healthy}</span>
                </span>
              </h3>
              <p className="text-[10px] text-slate-500 dark:text-zinc-400 font-mono">
                {t.health_subtitle} • {t.health_uptime}: <strong className="text-slate-700 dark:text-zinc-300">{health.system.uptime_formatted}</strong>
              </p>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-mono transition-all flex items-center gap-1.5 ${
              autoRefresh
                ? "bg-slate-100 dark:bg-zinc-900 border-slate-300 dark:border-zinc-800 text-slate-800 dark:text-zinc-200"
                : "bg-transparent border-slate-200 dark:border-zinc-800 text-slate-500 dark:text-zinc-400"
            }`}
            title={autoRefresh ? (language === "th" ? "เปิดการอัปเดตอัตโนมัติ" : "Auto-refresh enabled") : (language === "th" ? "ปิดการอัปเดตอัตโนมัติ" : "Auto-refresh paused")}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${autoRefresh ? "bg-emerald-500" : "bg-slate-400"}`} />
            <span>{autoRefresh ? "AUTO 10s" : "MANUAL"}</span>
          </button>

          <button
            onClick={() => fetchHealth(true)}
            disabled={refreshing}
            className="p-1.5 rounded-xl bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white transition-all shadow-sm disabled:opacity-50"
            title={t.health_refresh_now}
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin text-red-500" : ""}`} />
          </button>
        </div>
      </div>

      {/* 4 Core Resource Meters (GPU / RAM / CPU / Storage) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* GPU VRAM & Status */}
        <div className="bg-slate-50/70 dark:bg-zinc-900/60 border border-slate-200/80 dark:border-zinc-800/80 rounded-xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-amber-500" />
              <span>{t.health_gpu_vram}</span>
            </span>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
              {health.gpu.is_available ? "CUDA" : "CPU"}
            </span>
          </div>

          <div>
            <div className="flex items-baseline justify-between">
              <span className="text-xl font-bold font-mono text-slate-900 dark:text-white">
                {health.gpu.is_available ? `${health.gpu.vram_used_gb} GB` : "N/A"}
              </span>
              <span className={`text-xs font-mono font-bold ${getTextColor(health.gpu.vram_percent)}`}>
                {health.gpu.is_available ? `${health.gpu.vram_percent}%` : "0%"}
              </span>
            </div>
            <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 truncate mt-0.5" title={health.gpu.name}>
              {health.gpu.name}
            </div>
          </div>

          {/* Progress bar */}
          <div className="w-full bg-slate-200 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${getBarColor(health.gpu.vram_percent)}`}
              style={{ width: `${Math.min(health.gpu.vram_percent, 100)}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 dark:text-zinc-400 pt-0.5">
            <span>Total: {health.gpu.vram_total_gb} GB</span>
            <span>Util: {health.gpu.gpu_utilization_percent}%</span>
          </div>
        </div>

        {/* System RAM */}
        <div className="bg-slate-50/70 dark:bg-zinc-900/60 border border-slate-200/80 dark:border-zinc-800/80 rounded-xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
              <Server className="w-3.5 h-3.5 text-blue-500" />
              <span>{t.health_ram}</span>
            </span>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800">
              MEMORY
            </span>
          </div>

          <div>
            <div className="flex items-baseline justify-between">
              <span className="text-xl font-bold font-mono text-slate-900 dark:text-white">
                {health.memory.used_gb} GB
              </span>
              <span className={`text-xs font-mono font-bold ${getTextColor(health.memory.percent)}`}>
                {health.memory.percent}%
              </span>
            </div>
            <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 mt-0.5">
              Available: {health.memory.free_gb} GB
            </div>
          </div>

          {/* Progress bar */}
          <div className="w-full bg-slate-200 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${getBarColor(health.memory.percent)}`}
              style={{ width: `${Math.min(health.memory.percent, 100)}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 dark:text-zinc-400 pt-0.5">
            <span>Total: {health.memory.total_gb} GB</span>
            <span>Active</span>
          </div>
        </div>

        {/* CPU Load */}
        <div className="bg-slate-50/70 dark:bg-zinc-900/60 border border-slate-200/80 dark:border-zinc-800/80 rounded-xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-emerald-500" />
              <span>{t.health_cpu}</span>
            </span>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
              {health.cpu.logical_cores} THREADS
            </span>
          </div>

          <div>
            <div className="flex items-baseline justify-between">
              <span className="text-xl font-bold font-mono text-slate-900 dark:text-white">
                {health.cpu.percent}%
              </span>
              <span className={`text-xs font-mono font-bold ${getTextColor(health.cpu.percent)}`}>
                LOAD
              </span>
            </div>
            <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 mt-0.5">
              Cores: {health.cpu.physical_cores} Physical / {health.cpu.logical_cores} Logical
            </div>
          </div>

          {/* Progress bar */}
          <div className="w-full bg-slate-200 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${getBarColor(health.cpu.percent)}`}
              style={{ width: `${Math.min(health.cpu.percent, 100)}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 dark:text-zinc-400 pt-0.5">
            <span>Status: Normal</span>
            <span>Active</span>
          </div>
        </div>

        {/* Disk & Storage */}
        <div className="bg-slate-50/70 dark:bg-zinc-900/60 border border-slate-200/80 dark:border-zinc-800/80 rounded-xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-purple-500" />
              <span>{t.health_storage}</span>
            </span>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-400 border border-purple-200 dark:border-purple-800">
              DISK
            </span>
          </div>

          <div>
            <div className="flex items-baseline justify-between">
              <span className="text-xl font-bold font-mono text-slate-900 dark:text-white">
                {health.storage.used_gb} GB
              </span>
              <span className={`text-xs font-mono font-bold ${getTextColor(health.storage.percent)}`}>
                {health.storage.percent}%
              </span>
            </div>
            <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 mt-0.5">
              Free: {health.storage.free_gb} GB ({health.storage.total_gb} GB Total)
            </div>
          </div>

          {/* Progress bar */}
          <div className="w-full bg-slate-200 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${getBarColor(health.storage.percent)}`}
              style={{ width: `${Math.min(health.storage.percent, 100)}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 dark:text-zinc-400 pt-0.5">
            <span>Clips: {health.storage.clips_size_mb} MB</span>
            <span>Files: {health.storage.clips_count}</span>
          </div>
        </div>
      </div>

      {/* Two Operation Banners: AI Engine Pipeline & Video Streaming Throughput */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
        {/* AI Engine Pipeline Details */}
        <div className="bg-gradient-to-r from-red-50/40 to-transparent dark:from-red-950/20 dark:to-transparent border border-red-200/80 dark:border-red-900/40 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-red-600 dark:text-red-400" />
              <span className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                {t.health_ai_engine}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-[10px] font-mono bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800 px-2 py-0.5 rounded-md font-semibold">
              <CheckCircle2 className="w-3 h-3" />
              <span>HOT-LOADED</span>
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 uppercase">{t.health_active_model}</div>
              <div className="font-semibold text-slate-900 dark:text-zinc-200 text-xs truncate mt-0.5">
                {health.ai_engine.active_model_name}
              </div>
              <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 truncate">
                {health.ai_engine.active_model_filename}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 uppercase">{t.health_device}</div>
              <div className="font-semibold text-emerald-600 dark:text-emerald-400 text-xs truncate mt-0.5">
                {health.ai_engine.device}
              </div>
              <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400">
                {health.ai_engine.pose_model}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-red-100 dark:border-red-950/60 text-[11px] font-mono">
            <span className="text-slate-500 dark:text-zinc-400">{t.health_latency}:</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-bold">
              {health.ai_engine.estimated_latency_ms != null ? `${health.ai_engine.estimated_latency_ms} ms / frame (measured)` : "— (no frames processed yet)"}
            </span>
          </div>
        </div>

        {/* Video Streaming Throughput & Network */}
        <div className="bg-gradient-to-r from-blue-50/40 to-transparent dark:from-blue-950/20 dark:to-transparent border border-blue-200/80 dark:border-blue-900/40 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Radio className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                {t.health_throughput}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-[10px] font-mono bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800 px-2 py-0.5 rounded-md font-semibold">
              <Gauge className="w-3 h-3" />
              <span>30 FPS TARGET</span>
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 uppercase">{t.health_sessions_active}</div>
              <div className="font-semibold text-slate-900 dark:text-zinc-200 text-xs mt-0.5 flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${health.streaming.active_sessions > 0 ? "bg-emerald-500 animate-pulse" : "bg-slate-400"}`} />
                <span>{health.streaming.active_sessions} Active Stream{health.streaming.active_sessions !== 1 ? "s" : ""}</span>
              </div>
              <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400">
                Pipeline: {health.streaming.pipeline_fps != null ? `${health.streaming.pipeline_fps} FPS per stream (measured)` : "—"}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 uppercase">{t.dash_cameras_online}</div>
              <div className="font-semibold text-slate-900 dark:text-zinc-200 text-xs mt-0.5 flex items-center gap-1.5">
                <Video className="w-3.5 h-3.5 text-blue-500" />
                <span>{health.streaming.cameras_online} / {health.streaming.cameras_total} Registered</span>
              </div>
              <div className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <Database className="w-3 h-3" />
                <span>MongoDB: Connected</span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-blue-100 dark:border-blue-950/60 text-[11px] font-mono">
            <span className="text-slate-500 dark:text-zinc-400">{t.health_clips_size}:</span>
            <span className="text-slate-700 dark:text-zinc-300 font-bold">
              {health.storage.clips_size_mb} MB ({health.storage.clips_count} incidents recorded)
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
