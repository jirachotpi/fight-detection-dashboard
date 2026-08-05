"use client";

import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import type { AIModel } from "@/types";
import {
  Sliders,
  Cpu,
  Upload,
  CheckCircle2,
  Trash2,
  Mail,
  Layers,
  ShieldCheck,
  Loader2,
  AlertCircle
} from "lucide-react";

export default function SettingsPage() {
  const [models, setModels] = useState<AIModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploadSuccess, setUploadSuccess] = useState("");
  const [activatingId, setActivatingId] = useState<string | null>(null);

  // Form
  const [displayName, setDisplayName] = useState("");
  const [architecture, setArchitecture] = useState<"BiGRU" | "BiLSTM" | "Transformer">("BiGRU");
  const [accuracy, setAccuracy] = useState("");
  const [file, setFile] = useState<File | null>(null);

  async function loadModels() {
    try {
      const data = await api.models.list();
      setModels(data);
    } catch (err) {
      console.error("Failed to load models:", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadModels();
  }, []);

  async function handleActivate(id: string) {
    setActivatingId(id);
    try {
      await api.models.activate(id);
      await loadModels();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "เปิดใช้งานไม่สำเร็จ");
    } finally {
      setActivatingId(null);
    }
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`ต้องการลบโมเดล "${name}" ใช่หรือไม่?`)) return;
    try {
      await api.models.delete(id);
      await loadModels();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "ลบไม่สำเร็จ");
    }
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setUploadError("");
    setUploadSuccess("");

    try {
      const token = localStorage.getItem("token");
      const form = new FormData();
      form.append("file", file);
      form.append("display_name", displayName);
      form.append("architecture", architecture);
      if (accuracy) form.append("accuracy", accuracy);

      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}/api/models/upload`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: form,
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.detail || "Upload failed");
      }

      setUploadSuccess("อัปโหลดโมเดลใหม่เข้าสู่ระบบสำเร็จ!");
      setDisplayName("");
      setFile(null);
      setAccuracy("");
      await loadModels();
    } catch (err: unknown) {
      setUploadError(err instanceof Error ? err.message : "อัปโหลดไม่สำเร็จ");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="max-w-4xl space-y-8">
      {/* Title */}
      <div>
        <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
          <Sliders className="w-5 h-5 text-red-500" />
          <span>ตั้งค่าระบบและจัดการโมเดล AI (Model Engine & System Settings)</span>
        </h1>
        <p className="text-xs text-slate-400 mt-1 font-mono">MODEL DEPLOYMENT & ALERTS CONFIGURATION</p>
      </div>

      {/* Model List Section */}
      <div className="bg-slate-900/60 backdrop-blur-xl border border-slate-800 rounded-2xl p-6 space-y-4 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h2 className="text-sm font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
            <Cpu className="w-4 h-4 text-red-500" />
            <span>โมเดล AI ในระบบ (AI Engine Registry)</span>
          </h2>
          <span className="text-[10px] font-mono bg-slate-950 text-slate-400 border border-slate-800 px-2.5 py-1 rounded-full">
            HOT-SWAP ENABLED
          </span>
        </div>

        {loading ? (
          <div className="text-center py-8 text-xs text-slate-400 font-mono animate-pulse">
            ⏳ กำลังโหลดรายการโมเดล...
          </div>
        ) : models.length === 0 ? (
          <div className="bg-slate-950 border border-slate-800 border-dashed rounded-xl p-6 text-center text-xs text-slate-500 font-mono">
            ยังไม่มีข้อมูลโมเดลใน DB (ระบบใช้โมเดล Default บนดิสก์: <code className="text-red-400">BiGRU_leatest.keras</code>)
          </div>
        ) : (
          <div className="space-y-3">
            {models.map((m) => (
              <div
                key={m.id}
                className={`border rounded-xl p-4 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  m.is_active
                    ? "bg-red-950/20 border-red-500/60 shadow-lg shadow-red-950/20"
                    : "bg-slate-950 border-slate-800/80 hover:border-slate-700"
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-100 text-sm">{m.display_name}</span>
                    {m.is_active && (
                      <span className="inline-flex items-center gap-1 bg-red-600 text-white text-[10px] font-mono px-2 py-0.5 rounded-full font-bold">
                        <CheckCircle2 className="w-3 h-3" /> ACTIVE
                      </span>
                    )}
                    <span className="bg-slate-800 text-slate-300 text-[10px] font-mono px-2 py-0.5 rounded-md">
                      {m.architecture}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-500 font-mono">{m.filename} ({m.file_size_mb} MB)</p>

                  <div className="flex items-center gap-4 text-xs text-slate-400 pt-1">
                    {m.metrics?.accuracy && (
                      <span>Accuracy: <strong className="text-emerald-400 font-mono">{(m.metrics.accuracy * 100).toFixed(2)}%</strong></span>
                    )}
                    {m.metrics?.auc_roc && (
                      <span>AUC: <strong className="text-blue-400 font-mono">{m.metrics.auc_roc}</strong></span>
                    )}
                    <span className="text-[11px]">อัปโหลดโดย: {m.uploaded_by}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!m.is_active && (
                    <>
                      <button
                        onClick={() => handleActivate(m.id)}
                        disabled={activatingId === m.id}
                        className="px-3.5 py-1.5 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 text-white text-xs font-semibold rounded-xl transition-all disabled:opacity-50 flex items-center gap-1.5"
                      >
                        {activatingId === m.id ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>กำลังสลับ...</span>
                          </>
                        ) : (
                          <span>เปิดใช้งาน</span>
                        )}
                      </button>
                      <button
                        onClick={() => handleDelete(m.id, m.display_name)}
                        className="p-1.5 bg-slate-900 hover:bg-red-950/60 text-slate-500 hover:text-red-400 rounded-xl transition-all border border-slate-800"
                        title="ลบโมเดล"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Model Upload Form */}
      <div className="bg-slate-900/60 backdrop-blur-xl border border-slate-800 rounded-2xl p-6 space-y-4 shadow-xl">
        <h2 className="text-sm font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2 border-b border-slate-800 pb-3">
          <Upload className="w-4 h-4 text-red-500" />
          <span>อัปโหลดโมเดล AI ใหม่ (.keras)</span>
        </h2>

        <form onSubmit={handleUpload} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">ชื่อเรียกโมเดล *</label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="เช่น BiGRU v2 (New Dataset)"
                className="w-full bg-slate-950 border border-slate-800 text-slate-100 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-500/50"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">สถาปัตยกรรม (Architecture)</label>
              <select
                value={architecture}
                onChange={(e) => setArchitecture(e.target.value as "BiGRU" | "BiLSTM" | "Transformer")}
                className="w-full bg-slate-950 border border-slate-800 text-slate-100 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-500/50"
              >
                <option value="BiGRU">BiGRU (แนะนำ)</option>
                <option value="BiLSTM">BiLSTM</option>
                <option value="Transformer">Transformer</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Accuracy ประมาณการ (เช่น 0.9596)</label>
              <input
                type="number"
                step="0.0001"
                min="0"
                max="1"
                value={accuracy}
                onChange={(e) => setAccuracy(e.target.value)}
                placeholder="0.9596"
                className="w-full bg-slate-950 border border-slate-800 text-slate-100 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-500/50"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">เลือกไฟล์โมเดล (.keras) *</label>
              <input
                type="file"
                required
                accept=".keras"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-slate-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-slate-800 file:text-slate-200 hover:file:bg-slate-700 cursor-pointer"
              />
            </div>
          </div>

          {uploadError && (
            <div className="bg-red-950/40 border border-red-800/50 text-red-400 px-3 py-2 rounded-xl text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{uploadError}</span>
            </div>
          )}

          {uploadSuccess && (
            <div className="bg-emerald-950/40 border border-emerald-800/50 text-emerald-400 px-3 py-2 rounded-xl text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{uploadSuccess}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={uploading || !file || !displayName}
            className="w-full py-2.5 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 text-white text-xs font-semibold rounded-xl transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-md flex items-center justify-center gap-2"
          >
            {uploading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>กำลังอัปโหลดไฟล์โมเดล...</span>
              </>
            ) : (
              <>
                <Upload className="w-4 h-4" />
                <span>อัปโหลดโมเดลขึ้นเซิร์ฟเวอร์</span>
              </>
            )}
          </button>
        </form>
      </div>

      {/* SMTP Info Section */}
      <div className="bg-slate-900/60 backdrop-blur-xl border border-slate-800 rounded-2xl p-6 space-y-3 shadow-xl">
        <h2 className="text-sm font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2 border-b border-slate-800 pb-3">
          <Mail className="w-4 h-4 text-red-500" />
          <span>การตั้งค่าการแจ้งเตือนผ่าน EMAIL ALERT (SMTP)</span>
        </h2>
        <p className="text-xs text-slate-400 leading-relaxed">
          หากต้องการเปิดใช้บริการส่ง Email พร้อมรูปเหตุการณ์อัตโนมัติ ให้กำหนดค่าในไฟล์ <code className="text-red-400">backend/.env</code>:
        </p>

        <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 font-mono text-xs text-slate-300 space-y-1 overflow-x-auto">
          <p className="text-slate-500"># GMAIL SMTP CONFIGURATION</p>
          <p><span className="text-blue-400">SMTP_HOST</span>=smtp.gmail.com</p>
          <p><span className="text-blue-400">SMTP_PORT</span>=465</p>
          <p><span className="text-blue-400">SMTP_USER</span>=your-email@gmail.com</p>
          <p><span className="text-blue-400">SMTP_PASSWORD</span>=your-gmail-app-password</p>
          <p><span className="text-blue-400">ALERT_EMAILS</span>=officer1@example.com,officer2@example.com</p>
        </div>
      </div>
    </div>
  );
}
