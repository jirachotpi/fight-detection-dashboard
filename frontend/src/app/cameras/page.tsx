"use client";

import { useState, useEffect } from "react";
import { api } from "@/lib/api";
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
  Pencil
} from "lucide-react";
import { useWebSocket } from "@/lib/useWebSocket";
import { useCallback } from "react";

const SOURCE_TYPES = [
  { value: "rtsp",   label: "RTSP (IP Camera)",       placeholder: "rtsp://192.168.1.100:554/stream" },
  { value: "http",   label: "HTTP Stream (MJPEG)",    placeholder: "http://192.168.1.100:8080/video" },
  { value: "webcam", label: "Webcam (Local)",          placeholder: "0 (หมายเลข 0=กล้องแรก, 1=กล้องสอง)" },
  { value: "file",   label: "Video File (Stream)",     placeholder: "C:\\videos\\test.mp4 หรือ /data/test.mp4" },
];

export default function CamerasPage() {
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
      setError(err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการบันทึกข้อมูล");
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
    if (!confirm(`ต้องการลบการลงทะเบียนกล้อง "${name}" ใช่หรือไม่?`)) return;
    try {
      await api.cameras.delete(id);
      await loadCameras();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "ลบไม่สำเร็จ");
    }
  }

  const selectedType = SOURCE_TYPES.find(t => t.value === form.source_type);

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Video className="w-5 h-5 text-red-500" />
            <span>จัดการการลงทะเบียนกล้อง CCTV</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono">CCTV NODES & STREAM MANAGEMENT</p>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 text-white rounded-xl text-xs font-semibold transition-all shadow-sm"
        >
          <Plus className="w-4 h-4" />
          <span>เพิ่มกล้องใหม่</span>
        </button>
      </div>

      {/* Protocol Options Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {SOURCE_TYPES.map(t => (
          <div key={t.value} className="bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-3.5 space-y-1 shadow-sm shadow-slate-200/50 dark:shadow-none">
            <div className="flex items-center justify-between text-[11px] font-mono font-bold text-slate-700 dark:text-zinc-300">
              <span>{t.label}</span>
              <Radio className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500" />
            </div>
            <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 truncate">{t.placeholder}</div>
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
                <span>{isEditing ? "แก้ไขข้อมูลกล้อง" : "ลงทะเบียนกล้อง CCTV ใหม่"}</span>
              </h2>
              <button onClick={() => { setShowAdd(false); setError(""); setEditingCamera(null); setForm({ name: "", source_type: "rtsp", source_url: "", location: "", threshold: 0.5 }); }} className="text-slate-400 hover:text-slate-600 dark:hover:text-zinc-300">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAdd} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">ชื่อกล้อง (Camera Label) *</label>
                <input
                  required
                  value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  placeholder="เช่น ทางเข้าอาคาร A (Gate 1)"
                  className="w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-500/50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">โปรโตคอลการเชื่อมต่อ (Protocol) *</label>
                <select
                  value={form.source_type}
                  onChange={e => setForm(f => ({ ...f, source_type: e.target.value as "rtsp" | "http" | "webcam" | "file", source_url: "" }))}
                  className="w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-500/50"
                >
                  {SOURCE_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
                  {form.source_type === "webcam" ? "หมายเลข Index *" :
                   form.source_type === "file" ? "Path ไฟล์วิดีโอ *" : "Stream URL *"}
                </label>
                <input
                  required
                  value={form.source_url}
                  onChange={e => setForm(f => ({ ...f, source_url: e.target.value }))}
                  placeholder={selectedType?.placeholder}
                  className="w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-xs font-mono focus:outline-none focus:border-red-500/50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">สถานที่ติดตั้ง (Location)</label>
                <input
                  value={form.location}
                  onChange={e => setForm(f => ({ ...f, location: e.target.value }))}
                  placeholder="เช่น ชั้น 1 โซน A"
                  className="w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-500/50"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
                  <span>เกณฑ์การตรวจจับ (Threshold)</span>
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
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-semibold transition-all disabled:opacity-50"
                >
                  {saving ? "กำลังบันทึก..." : isEditing ? "บันทึกการแก้ไข" : "บันทึกข้อมูลกล้อง"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Camera List */}
      {loading ? (
        <div className="text-center text-xs text-slate-500 dark:text-zinc-400 font-mono py-12 animate-pulse">
          กำลังโหลดข้อมูลกล้องในระบบ...
        </div>
      ) : cameras.length === 0 ? (
        <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 border-dashed rounded-2xl p-12 text-center space-y-3 shadow-sm">
          <Server className="w-10 h-10 text-slate-400 dark:text-zinc-600 mx-auto" />
          <p className="text-sm text-slate-600 dark:text-zinc-400">ยังไม่มีการลงทะเบียนกล้อง CCTV ในระบบ</p>
          <button onClick={() => setShowAdd(true)} className="text-xs text-red-600 dark:text-red-400 hover:text-red-500 font-medium">
            + เพิ่มกล้องแรก
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {cameras.map(camera => (
            <div key={camera.id} className="bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-4 space-y-3 shadow-sm shadow-slate-200/50 dark:shadow-none">
              <div className="flex items-start justify-between">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${
                      camera.status === "online" ? "bg-emerald-500 shadow-sm shadow-emerald-500" :
                      camera.status === "error" ? "bg-red-500 animate-pulse shadow-sm shadow-red-500" :
                      "bg-slate-400 dark:bg-zinc-600"
                    }`} />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">{camera.name}</h3>
                    <span className="text-[10px] font-mono uppercase bg-slate-100 dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border border-slate-200 dark:border-zinc-800 px-2 py-0.5 rounded-md">
                      {camera.source_type}
                    </span>
                  </div>

                  {camera.location && (
                    <div className="flex items-center gap-1 text-slate-500 dark:text-zinc-400 text-xs">
                      <MapPin className="w-3 h-3 text-slate-400 dark:text-zinc-500" />
                      <span>{camera.location}</span>
                    </div>
                  )}

                  <div className="text-[11px] font-mono text-slate-500 dark:text-zinc-400 truncate pt-1">
                    URL: {camera.source_url}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => handleEditClick(camera)}
                    className="p-1.5 rounded-lg text-slate-400 dark:text-zinc-500 hover:text-blue-500 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-zinc-900 transition-all"
                    title="แก้ไขข้อมูลกล้อง"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(camera.id, camera.name)}
                    className="p-1.5 rounded-lg text-slate-400 dark:text-zinc-500 hover:text-red-500 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-zinc-900 transition-all"
                    title="ลบการลงทะเบียนกล้อง"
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
                  ID: <span className="text-slate-700 dark:text-zinc-300 font-mono">{camera.id}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Instructions */}
      <div className="bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-4 space-y-2 shadow-sm shadow-slate-200/50 dark:shadow-none">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white uppercase font-mono">
          <Terminal className="w-4 h-4 text-red-500" />
          <span>วิธีรัน AI Engine สำหรับกล้องที่ลงทะเบียน</span>
        </div>
        <div className="text-xs text-slate-600 dark:text-zinc-400 space-y-1">
          <p>เปิด Terminal แล้วรันคำสั่ง worker สำหรับกล้องที่ต้องการ:</p>
          <code className="block bg-slate-900 dark:bg-black p-3 rounded-xl border border-slate-800 dark:border-zinc-800 text-red-500 dark:text-red-400 font-mono text-[11px] overflow-x-auto">
            python worker.py --camera-id "CAMERA_ID" --source-type rtsp --source-url "rtsp://192.168.1.100:554/stream"
          </code>
        </div>
      </div>
    </div>
  );
}
