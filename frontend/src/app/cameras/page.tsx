"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { api, getApiBaseUrl, IS_DEMO_MODE, withAuthToken } from "@/lib/api";
import { getDemoCameraFeed } from "@/lib/demoData";
import { localizeEntityText } from "@/lib/i18nUtils";
import type { Camera, WSEvent } from "@/types";
import {
  Video,
  Plus,
  Trash2,
  Signal,
  MapPin,
  Sliders,
  Info,
  X,
  Radio,
  Server,
  Terminal,
  Pencil,
  Play,
  ExternalLink,
  Camera as CameraIcon,
  Sparkles,
  ShieldCheck,
  Activity,
  CheckCircle2,
  Loader2
} from "lucide-react";
import { useWebSocket } from "@/lib/useWebSocket";
import { useCallback } from "react";
import { useLanguage } from "@/components/LanguageProvider";

export default function CamerasPage() {
  const { language } = useLanguage();
  const sourceTypes = [
    {
      value: "rtsp",
      label: "RTSP (IP Camera)",
      placeholder: "rtsp://192.168.1.100:554/stream",
    },
    {
      value: "http",
      label: "HTTP Stream (MJPEG)",
      placeholder: "http://192.168.1.100:8080/video",
    },
    {
      value: "webcam",
      label: language === "th" ? "กล้องในตัวเครื่อง / เว็บแคม (Built-in / Local)" : "Built-in / Local Webcam",
      placeholder: language === "th" ? "0 (หมายเลข 0 = กล้องหลักในเครื่อง, 1 = กล้องสำรอง)" : "0 (Index 0 = Primary Camera, 1 = Secondary Camera)",
    },
    {
      value: "file",
      label: "Video File (Stream)",
      placeholder: language === "th" ? "C:\\videos\\test.mp4 หรือ /data/test.mp4" : "C:\\videos\\test.mp4 or /data/test.mp4",
    },
  ];
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState<{
    name: string;
    source_type: "rtsp" | "http" | "webcam" | "file";
    source_url: string;
    location: string;
    threshold: number;
  }>({
    name: "",
    source_type: "rtsp",
    source_url: "",
    location: "",
    threshold: 0.5,
  });
  const [editingCamera, setEditingCamera] = useState<Camera | null>(null);
  const isEditing = !!editingCamera;

  // Live Stream Preview Modal & Quick Webcam States
  const [addingWebcam, setAddingWebcam] = useState(false);
  const [activeStreamCam, setActiveStreamCam] = useState<Camera | null>(null);
  const [modalSessionId, setModalSessionId] = useState<string>("");

  function handleStartLiveModal(camera: Camera) {
    const sId = "cam_live_" + Math.random().toString(36).substring(2, 9);
    setModalSessionId(sId);
    setActiveStreamCam(camera);
  }

  function handleCloseLiveModal() {
    if (modalSessionId && !IS_DEMO_MODE) {
      const apiUrl = getApiBaseUrl();
      fetch(withAuthToken(`${apiUrl}/api/stream/stop?session_id=${modalSessionId}`), {
        method: "POST"
      }).catch(() => {});
    }
    setActiveStreamCam(null);
    setModalSessionId("");
  }

  async function handleQuickAddWebcam() {
    const existingWebcam = cameras.find(c => c.source_type === "webcam" && (c.source_url === "0" || c.source_url === "webcam"));
    if (existingWebcam) {
      handleStartLiveModal(existingWebcam);
      return;
    }

    setAddingWebcam(true);
    try {
      const created = await api.cameras.create({
        name: language === "th" ? "กล้องในตัวเครื่อง (Built-in Camera 0)" : "Built-in Camera 0",
        source_type: "webcam",
        source_url: "0",
        location: language === "th" ? "จุดตรวจหลักในตัวเครื่อง (Built-in / Local)" : "Local Workstation (Built-in / Local)",
        threshold: 0.5
      });
      await loadCameras();
      handleStartLiveModal(created);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : (language === "th" ? "ไม่สามารถเชื่อมต่อกล้องเว็บแคมได้" : "Failed to connect to local webcam"));
    } finally {
      setAddingWebcam(false);
    }
  }

  const handleWsEvent = useCallback((event: WSEvent) => {
    if (event.type === "camera_status") {
      setCameras((prev) =>
        prev.map((c) =>
          c.id === event.camera_id ? { ...c, status: event.status } : c
        )
      );
    }
  }, []);

  useWebSocket(handleWsEvent);

  async function loadCameras() {
    try {
      const cams = await api.cameras.list();
      setCameras(cams);
    } catch (err) {
      console.error("Failed to load cameras:", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCameras();
  }, []);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      if (editingCamera) {
        await api.cameras.update(editingCamera.id, form);
      } else {
        await api.cameras.create(form);
      }
      setShowAdd(false);
      setEditingCamera(null);
      setForm({ name: "", source_type: "rtsp", source_url: "", location: "", threshold: 0.5 });
      await loadCameras();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : (language === "th" ? "เกิดข้อผิดพลาดในการบันทึกข้อมูล" : "Failed to save camera configuration"));
    } finally {
      setSaving(false);
    }
  }

  function handleEditClick(camera: Camera) {
    setEditingCamera(camera);
    setForm({
      name: camera.name,
      source_type: camera.source_type,
      source_url: camera.source_url,
      location: camera.location || "",
      threshold: camera.threshold,
    });
    setShowAdd(true);
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(language === "th" ? `ต้องการลบการลงทะเบียนกล้อง "${name}" ใช่หรือไม่?` : `Are you sure you want to unregister camera "${name}"?`)) return;
    try {
      await api.cameras.delete(id);
      await loadCameras();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : (language === "th" ? "ลบไม่สำเร็จ" : "Failed to delete camera"));
    }
  }

  const selectedType = sourceTypes.find(item => item.value === form.source_type);

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Video className="w-5 h-5 text-red-500" />
            <span>{language === "th" ? "จัดการการลงทะเบียนกล้อง CCTV" : "CCTV Camera Node Management"}</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono">CCTV NODES & STREAM MANAGEMENT</p>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <button
            onClick={handleQuickAddWebcam}
            disabled={addingWebcam}
            className="flex items-center justify-center gap-1.5 px-3.5 py-2 bg-slate-100 dark:bg-zinc-900 hover:bg-slate-200 dark:hover:bg-zinc-800 text-slate-800 dark:text-zinc-100 border border-slate-300 dark:border-zinc-700 rounded-xl text-xs font-semibold transition-all shadow-sm disabled:opacity-50 cursor-pointer"
            title={language === "th" ? "เพิ่มและเปิดดูกล้องเว็บแคมของเครื่องนี้ทันที" : "Quickly connect and preview local webcam"}
          >
            {addingWebcam ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600 dark:text-emerald-400" />
            ) : (
              <CameraIcon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            )}
            <span>{language === "th" ? "เชื่อมต่อกล้องในตัวเครื่อง (Index 0)" : "1-Click Connect Built-in Camera (Index 0)"}</span>
          </button>
          <button
            onClick={() => setShowAdd(true)}
            className="flex items-center justify-center gap-2 px-4 py-2 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 text-white rounded-xl text-xs font-semibold transition-all shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{language === "th" ? "เพิ่มกล้องใหม่" : "Register Camera"}</span>
          </button>
        </div>
      </div>

      {/* Protocol Options Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {sourceTypes.map(item => (
          <div key={item.value} className="bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-3.5 space-y-1 shadow-sm shadow-slate-200/50 dark:shadow-none">
            <div className="flex items-center justify-between text-[11px] font-mono font-bold text-slate-700 dark:text-zinc-300">
              <span>{item.label}</span>
              <Radio className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500" />
            </div>
            <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 truncate">{item.placeholder}</div>
          </div>
        ))}
      </div>

      {/* Add Camera Modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/60 dark:bg-black/90 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl p-6 w-full max-w-lg shadow-2xl space-y-5 text-slate-900 dark:text-white">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-zinc-800 pb-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Video className="w-4 h-4 text-red-500" />
                <span>{isEditing ? (language === "th" ? "แก้ไขข้อมูลกล้อง" : "Edit Camera Node") : (language === "th" ? "ลงทะเบียนกล้อง CCTV ใหม่" : "Register New CCTV Camera")}</span>
              </h2>
              <button onClick={() => { setShowAdd(false); setError(""); setEditingCamera(null); setForm({ name: "", source_type: "rtsp", source_url: "", location: "", threshold: 0.5 }); }} className="text-slate-400 hover:text-slate-600 dark:hover:text-zinc-300">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAdd} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
                  {language === "th" ? "ชื่อกล้อง (Camera Label) *" : "Camera Label *"}
                </label>
                <input
                  required
                  value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  placeholder={language === "th" ? "เช่น ทางเข้าอาคาร A (Gate 1)" : "e.g. Building A Entrance (Gate 1)"}
                  className="w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-500/50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
                  {language === "th" ? "โปรโตคอลการเชื่อมต่อ (Protocol) *" : "Stream Protocol *"}
                </label>
                <select
                  value={form.source_type}
                  onChange={e => {
                    const st = e.target.value as "rtsp" | "http" | "webcam" | "file";
                    setForm(f => ({
                      ...f,
                      source_type: st,
                      source_url: st === "webcam" ? "0" : (f.source_url === "0" ? "" : f.source_url),
                      name: (!f.name && st === "webcam") ? (language === "th" ? "กล้องเว็บแคม (Local Webcam 0)" : "Local Webcam 0") : f.name
                    }));
                  }}
                  className="w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-500/50"
                >
                  {sourceTypes.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
                  {form.source_type === "webcam" ? (language === "th" ? "หมายเลข Index *" : "Device Index *") :
                   form.source_type === "file" ? (language === "th" ? "Path ไฟล์วิดีโอ *" : "Video File Path *") : "Stream URL *"}
                </label>
                <input
                  required
                  value={form.source_url}
                  onChange={e => setForm(f => ({ ...f, source_url: e.target.value }))}
                  placeholder={selectedType?.placeholder}
                  className="w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 rounded-xl px-3 py-2 text-xs font-mono focus:outline-none focus:border-red-500/50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
                  {language === "th" ? "สถานที่ติดตั้ง (Location)" : "Deployment Location"}
                </label>
                <input
                  value={form.location}
                  onChange={e => setForm(f => ({ ...f, location: e.target.value }))}
                  placeholder={language === "th" ? "เช่น ชั้น 1 โซน A" : "e.g. Floor 1, Zone A"}
                  className="w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-500/50"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
                  <span>{language === "th" ? "เกณฑ์การตรวจจับ (Threshold)" : "Detection Threshold"}</span>
                  <span className="font-mono text-red-600 dark:text-red-400 font-bold">{(form.threshold * 100).toFixed(0)}%</span>
                </div>
                <input
                  type="range" min={0.1} max={0.95} step={0.05}
                  value={form.threshold}
                  onChange={e => setForm(f => ({ ...f, threshold: parseFloat(e.target.value) }))}
                  className="w-full accent-red-500"
                />
              </div>

              {error && <div className="text-red-600 dark:text-red-400 text-xs bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/50 p-3 rounded-xl">{error}</div>}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => { setShowAdd(false); setError(""); setEditingCamera(null); setForm({ name: "", source_type: "rtsp", source_url: "", location: "", threshold: 0.5 }); }}
                  className="flex-1 py-2 bg-slate-100 dark:bg-zinc-900 hover:bg-slate-200 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-300 rounded-xl text-xs font-medium transition-all border border-slate-200 dark:border-zinc-800"
                >
                  {language === "th" ? "ยกเลิก" : "Cancel"}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-semibold transition-all disabled:opacity-50"
                >
                  {saving ? (language === "th" ? "กำลังบันทึก..." : "Saving...") : isEditing ? (language === "th" ? "บันทึกการแก้ไข" : "Save Changes") : (language === "th" ? "บันทึกข้อมูลกล้อง" : "Register Camera")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Camera List */}
      {loading ? (
        <div className="text-center text-xs text-slate-500 dark:text-zinc-400 font-mono py-12 animate-pulse">
          {language === "th" ? "กำลังโหลดข้อมูลกล้องในระบบ..." : "Loading registered camera nodes..."}
        </div>
      ) : cameras.length === 0 ? (
        <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 border-dashed rounded-2xl p-12 text-center space-y-3 shadow-sm">
          <Server className="w-10 h-10 text-slate-500 dark:text-zinc-400 mx-auto" />
          <p className="text-sm text-slate-600 dark:text-zinc-400">
            {language === "th" ? "ยังไม่มีการลงทะเบียนกล้อง CCTV ในระบบ" : "No CCTV camera nodes registered in the system"}
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              onClick={handleQuickAddWebcam}
              disabled={addingWebcam}
              className="text-xs px-4 py-2 bg-slate-100 dark:bg-zinc-900 text-emerald-700 dark:text-emerald-400 hover:bg-slate-200 dark:hover:bg-zinc-800 rounded-xl border border-slate-300 dark:border-zinc-700 transition-all font-medium flex items-center gap-1.5"
            >
              <CameraIcon className="w-3.5 h-3.5" />
              <span>{language === "th" ? "เชื่อมต่อ Webcam เครื่องนี้ทันที" : "Connect Local Webcam Now"}</span>
            </button>
            <button onClick={() => setShowAdd(true)} className="text-xs text-red-600 dark:text-red-400 hover:text-red-500 font-medium">
              {language === "th" ? "+ ลงทะเบียนกล้องใหม่" : "+ Register New Camera"}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {cameras.map(camera => (
            <div key={camera.id} className="bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-4 space-y-3 shadow-sm shadow-slate-200/50 dark:shadow-none hover:border-slate-300 dark:hover:border-zinc-700 transition-all flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-start justify-between">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${
                        camera.status === "online" ? "bg-emerald-500 shadow-sm shadow-emerald-500" :
                        camera.status === "error" ? "bg-red-500 animate-pulse shadow-sm shadow-red-500" :
                        "bg-slate-400 dark:bg-zinc-600"
                      }`} />
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">{localizeEntityText(camera.name, language)}</h3>
                      <span className="text-[10px] font-mono uppercase bg-slate-100 dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border border-slate-200 dark:border-zinc-800 px-2 py-0.5 rounded-md">
                        {camera.source_type}
                      </span>
                    </div>

                    {camera.location && (
                      <div className="flex items-center gap-1 text-slate-500 dark:text-zinc-400 text-xs">
                        <MapPin className="w-3 h-3 text-slate-400 dark:text-zinc-500" />
                        <span>{localizeEntityText(camera.location, language)}</span>
                      </div>
                    )}

                    <div className="text-[11px] font-mono text-slate-500 dark:text-zinc-400 truncate pt-1">
                      SOURCE: {camera.source_url}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => handleEditClick(camera)}
                      className="p-1.5 rounded-lg text-slate-400 dark:text-zinc-500 hover:text-blue-500 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-zinc-900 transition-all"
                      title={language === "th" ? "แก้ไขข้อมูลกล้อง" : "Edit camera configuration"}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(camera.id, camera.name)}
                      className="p-1.5 rounded-lg text-slate-400 dark:text-zinc-500 hover:text-red-500 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-zinc-900 transition-all"
                      title={language === "th" ? "ลบการลงทะเบียนกล้อง" : "Unregister camera"}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200 dark:border-zinc-800/80 flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-zinc-400">
                  <div className="flex items-center gap-2">
                    <Sliders className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500" />
                    <span>THRESHOLD: <strong className="text-slate-800 dark:text-zinc-200">{(camera.threshold * 100).toFixed(0)}%</strong></span>
                  </div>
                  <div>
                    ID: <span className="text-slate-700 dark:text-zinc-300 font-mono">{camera.id.slice(-6)}</span>
                  </div>
                </div>
              </div>

              {/* Action Buttons: Live AI Stream & Deep Test Studio */}
              <div className="pt-2 border-t border-slate-200/60 dark:border-zinc-800/60 flex items-center gap-2">
                <button
                  onClick={() => handleStartLiveModal(camera)}
                  className="flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 text-white font-medium text-xs shadow-sm shadow-red-500/20 transition-all group"
                >
                  <Play className="w-3.5 h-3.5 fill-current transition-transform group-hover:scale-110" />
                  <span>{language === "th" ? "ดูภาพสด & ตรวจจับ AI" : "Live Feed & AI Detection"}</span>
                </button>
                <Link
                  href={`/test?camera_id=${camera.id}&autostart=1`}
                  className="flex items-center justify-center p-2 rounded-xl bg-slate-100 dark:bg-zinc-900 hover:bg-slate-200 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-300 border border-slate-200 dark:border-zinc-800 transition-colors"
                  title={language === "th" ? "เปิดในห้องทดสอบระบบตรวจจับเชิงลึก (Advanced Test Studio)" : "Open in Advanced Detection Test Studio"}
                >
                  <ExternalLink className="w-4 h-4" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Zero-Code Operations Guide */}
      <div className="bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-5 space-y-3 shadow-sm shadow-slate-200/50 dark:shadow-none">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white uppercase font-mono">
          <Sparkles className="w-4 h-4 text-emerald-500" />
          <span>{language === "th" ? "ศูนย์ควบคุมกล้อง & การเฝ้าระวังแบบไร้โค้ด (Zero-Code Web Operation)" : "Camera Control & Zero-Code Surveillance Operations"}</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-slate-600 dark:text-zinc-400">
          <div className="bg-slate-50 dark:bg-zinc-900/60 p-3 rounded-xl border border-slate-200/60 dark:border-zinc-800">
            <div className="font-semibold text-slate-800 dark:text-zinc-200 mb-1 flex items-center gap-1.5">
              <CameraIcon className="w-3.5 h-3.5 text-blue-500" />
              <span>{language === "th" ? "1. เชื่อมต่อง่ายในคลิกเดียว" : "1. One-Click Node Onboarding"}</span>
            </div>
            <p className="text-[11px] leading-relaxed">
              {language === "th"
                ? "รองรับทั้ง Webcam ในเครื่อง (Index 0), IP Camera ผ่าน RTSP, และ HTTP Stream โดยสามารถกดปุ่มเชื่อมต่อด่วนได้ทันที"
                : "Supports local webcams (Index 0), RTSP IP cameras, and HTTP MJPEG streams with instant quick-connect onboarding."}
            </p>
          </div>
          <div className="bg-slate-50 dark:bg-zinc-900/60 p-3 rounded-xl border border-slate-200/60 dark:border-zinc-800">
            <div className="font-semibold text-slate-800 dark:text-zinc-200 mb-1 flex items-center gap-1.5">
              <Play className="w-3.5 h-3.5 text-red-500 fill-current" />
              <span>{language === "th" ? "2. ตรวจจับ AI สดทันที" : "2. Instant Live AI Inference"}</span>
            </div>
            <p className="text-[11px] leading-relaxed">
              {language === "th"
                ? "คลิกปุ่ม \"ดูภาพสด & ตรวจจับ AI\" บนการ์ดกล้อง เพื่อเปิดจอวิเคราะห์โครงสร้างร่างกายและตรวจจับการทะเลาะวิวาทสดๆ"
                : "Click \"Live Feed & AI Detection\" on any camera card to launch real-time pose estimation and violence classification."}
            </p>
          </div>
          <div className="bg-slate-50 dark:bg-zinc-900/60 p-3 rounded-xl border border-slate-200/60 dark:border-zinc-800">
            <div className="font-semibold text-slate-800 dark:text-zinc-200 mb-1 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span>{language === "th" ? "3. แจ้งเตือนอัตโนมัติ" : "3. Automated SOC Alerting"}</span>
            </div>
            <p className="text-[11px] leading-relaxed">
              {language === "th"
                ? "เมื่อตรวจพบการต่อสู้ ระบบจะบันทึกหลักฐาน Snapshot และกระจายสัญญาณเตือนภัยสีแดงบนเว็บแบบ Real-time"
                : "When violence is detected, the system automatically captures evidence snapshots and broadcasts real-time SOC alerts."}
            </p>
          </div>
        </div>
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
                    <span>{localizeEntityText(activeStreamCam.name, language)}</span>
                    <span className="text-[10px] font-mono uppercase bg-red-100 dark:bg-red-950/80 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800 px-2 py-0.5 rounded-md">
                      LIVE AI MONITORING
                    </span>
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 font-mono mt-0.5">
                    {localizeEntityText(activeStreamCam.location, language) || (language === "th" ? "ตำแหน่งกล้อง" : "Camera Location")} • {language === "th" ? "เกณฑ์ตรวจจับ" : "Threshold"}: {(activeStreamCam.threshold * 100).toFixed(0)}%
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href={`/test?camera_id=${activeStreamCam.id}&autostart=1`}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 rounded-lg text-xs font-medium transition-all"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{language === "th" ? "ไปที่ห้องทดสอบเชิงลึก" : "Open In-Depth Test Lab"}</span>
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
              {IS_DEMO_MODE ? (
                <video
                  src={getDemoCameraFeed(activeStreamCam.id).video}
                  poster={getDemoCameraFeed(activeStreamCam.id).poster}
                  autoPlay
                  loop
                  muted
                  controls
                  playsInline
                  className="w-full h-full object-contain"
                />
              ) : (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={withAuthToken(`${getApiBaseUrl()}/api/stream/video?video_path=${encodeURIComponent(activeStreamCam.id)}&session_id=${modalSessionId}&threshold=${activeStreamCam.threshold}`)}
                  alt={`Live Feed - ${activeStreamCam.name}`}
                  className="w-full h-full object-contain"
                />
              )}
              <div className="absolute top-3 left-3 bg-black/70 backdrop-blur-md px-2.5 py-1 rounded-md text-[11px] font-mono text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5 pointer-events-none">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>REAL-TIME POSE &amp; FIGHT CLASSIFIER ACTIVE</span>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3 border-t border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 flex items-center justify-between text-xs text-slate-600 dark:text-zinc-400">
              <span className="font-mono text-[11px]">
                {language === "th"
                  ? "หากตรวจพบเหตุการณ์ต่อสู้ ระบบจะบันทึก Snapshot และสร้างประวัติในหน้า Incident อัตโนมัติ"
                  : "Detected fight events automatically capture evidence snapshots and log records to Incident History."}
              </span>
              <button
                onClick={handleCloseLiveModal}
                className="px-4 py-1.5 bg-slate-200 dark:bg-zinc-800 hover:bg-slate-300 dark:hover:bg-zinc-700 text-slate-800 dark:text-zinc-200 rounded-lg text-xs font-medium transition-colors"
              >
                {language === "th" ? "ปิดหน้าต่าง (Close)" : "Close"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
