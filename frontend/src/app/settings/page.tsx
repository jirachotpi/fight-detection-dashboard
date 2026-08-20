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
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [activatingId, setActivatingId] = useState<string | null>(null);

  // Form states
  const [displayName, setDisplayName] = useState("");
  const [architecture, setArchitecture] = useState<string>("BiGRU");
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
    setDeletingId(id);
    try {
      await api.models.delete(id);
      await loadModels();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "ลบไม่สำเร็จ");
    } finally {
      setDeletingId(null);
    }
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;

    // M-04 Fix: ตรวจสอบนามสกุลไฟล์ฝั่ง Client ก่อนอัปโหลด
    if (!file.name.endsWith('.keras') && !file.name.endsWith('.h5')) {
      setUploadError("รองรับเฉพาะไฟล์ .keras หรือ .h5 เท่านั้น");
      return;
    }

    setUploading(true);
    setUploadError("");
    setUploadSuccess("");

    try {
      // H-06 Fix: ใช้ API client กลางแทน fetch ตรงๆ เพื่อจัดการ Auth + Error อัตโนมัติ
      await api.models.upload(file, displayName, architecture, accuracy);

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
        <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Sliders className="w-5 h-5 text-red-500" />
          <span>ตั้งค่าระบบและจัดการโมเดล AI (Model Engine & System Settings)</span>
        </h1>
        <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 font-mono">MODEL DEPLOYMENT & ALERTS CONFIGURATION</p>
      </div>

      {/* Model List Section */}
      <div className="bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-6 space-y-4 shadow-sm shadow-slate-200/50 dark:shadow-none">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-zinc-800 pb-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
            <Cpu className="w-4 h-4 text-red-500" />
            <span>โมเดล AI ในระบบ (AI Engine Registry)</span>
          </h2>
          <span className="text-[10px] font-mono bg-slate-100 dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border border-slate-200 dark:border-zinc-800 px-2.5 py-1 rounded-full">
            HOT-SWAP ENABLED
          </span>
        </div>

        {loading ? (
          <div className="text-center py-8 text-xs text-slate-500 dark:text-zinc-400 font-mono animate-pulse">
            กำลังโหลดรายการโมเดล...
          </div>
        ) : models.length === 0 ? (
          <div className="bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 border-dashed rounded-xl p-6 text-center text-xs text-slate-500 dark:text-zinc-400 font-mono">
            ยังไม่มีข้อมูลโมเดลใน DB (ระบบใช้โมเดล Default บนดิสก์: <code className="text-red-500 font-bold">BiGRU_leatest.keras</code>)
          </div>
        ) : (
          <div className="space-y-3">
            {models.map((m) => (
              <div
                key={m.id}
                className={`border rounded-xl p-4 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  m.is_active
                    ? "bg-red-50/60 dark:bg-red-950/30 border-red-300 dark:border-red-600/50 shadow-sm"
                    : "bg-slate-50 dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700"
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900 dark:text-white text-sm">{m.display_name}</span>
                    {m.is_active && (
                      <span className="inline-flex items-center gap-1 bg-red-600 text-white text-[10px] font-mono px-2 py-0.5 rounded-full font-bold">
                        <CheckCircle2 className="w-3 h-3" /> ACTIVE
                      </span>
                    )}
                    <span className="bg-slate-200 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 text-[10px] font-mono px-2 py-0.5 rounded-md">
                      {m.architecture}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-500 dark:text-zinc-400 font-mono">{m.filename} ({m.file_size_mb} MB)</p>

                  <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-zinc-400 pt-1">
                    {m.metrics?.accuracy && (
                      <span>Accuracy: <strong className="text-emerald-600 dark:text-emerald-400 font-mono">{(m.metrics.accuracy * 100).toFixed(2)}%</strong></span>
                    )}
                    {m.metrics?.auc_roc && (
                      <span>AUC: <strong className="text-blue-600 dark:text-blue-400 font-mono">{m.metrics.auc_roc}</strong></span>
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
                        className="px-3.5 py-1.5 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 text-white text-xs font-semibold rounded-xl transition-all disabled:opacity-50 flex items-center gap-1.5 shadow-sm"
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
                        disabled={deletingId === m.id}
                        className="p-1.5 bg-white dark:bg-zinc-900 hover:bg-red-50 dark:hover:bg-red-950/60 text-slate-400 dark:text-zinc-500 hover:text-red-600 dark:hover:text-red-400 rounded-xl transition-all border border-slate-200 dark:border-zinc-800 disabled:opacity-50"
                        title="ลบโมเดล"
                      >
                        {deletingId === m.id ? (
                          <Loader2 className="w-4 h-4 animate-spin text-red-500" />
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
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
      <div className="bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-6 space-y-4 shadow-sm shadow-slate-200/50 dark:shadow-none">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2 border-b border-slate-200 dark:border-zinc-800 pb-3">
          <Upload className="w-4 h-4 text-red-500" />
          <span>อัปโหลดโมเดล AI ใหม่ (.keras)</span>
        </h2>

        <form onSubmit={handleUpload} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">ชื่อเรียกโมเดล *</label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="เช่น BiGRU v2 (New Dataset)"
                className="w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-500/50"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">สถาปัตยกรรม (Architecture)</label>
              <select
                value={architecture}
                onChange={(e) => setArchitecture(e.target.value as "BiGRU" | "BiLSTM" | "BiLSTM-Attn" | "Transformer")}
                className="w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-500/50"
              >
                <option value="BiGRU">BiGRU (Keras)</option>
                <option value="BiLSTM">BiLSTM (Keras)</option>
                <option value="BiLSTM-Attn">BiLSTM + Attention (PyTorch)</option>
                <option value="Transformer">Transformer</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">Accuracy ประมาณการ (เช่น 0.9596)</label>
              <input
                type="number"
                step="0.0001"
                min="0"
                max="1"
                value={accuracy}
                onChange={(e) => setAccuracy(e.target.value)}
                placeholder="0.9596"
                className="w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-500/50"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">เลือกไฟล์โมเดล (.keras, .h5, .pt, .pth) *</label>
              <input
                type="file"
                required
                accept=".keras,.h5,.pt,.pth"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-slate-600 dark:text-zinc-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-slate-100 dark:file:bg-zinc-900 file:text-slate-700 dark:file:text-zinc-200 hover:file:bg-slate-200 dark:hover:file:bg-zinc-800 cursor-pointer"
              />
            </div>
          </div>

          {uploadError && (
            <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/50 text-red-600 dark:text-red-400 px-3 py-2 rounded-xl text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{uploadError}</span>
            </div>
          )}

          {uploadSuccess && (
            <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 text-emerald-600 dark:text-emerald-400 px-3 py-2 rounded-xl text-xs flex items-center gap-2">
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
      <div className="bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-6 space-y-3 shadow-sm shadow-slate-200/50 dark:shadow-none">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2 border-b border-slate-200 dark:border-zinc-800 pb-3">
          <Mail className="w-4 h-4 text-red-500" />
          <span>คำแนะนำการตั้งค่า Email Alert (SMTP Configuration Guide)</span>
        </h2>
        <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
          การตั้งค่านี้ต้องแก้ไขในไฟล์ <code className="text-red-500 font-bold">backend/.env</code> ของ Backend โดยตรง:
        </p>

        <div className="bg-slate-900 dark:bg-black p-4 rounded-xl border border-slate-800 dark:border-zinc-800 font-mono text-xs text-slate-300 dark:text-zinc-300 space-y-1 overflow-x-auto">
          <p className="text-slate-500 dark:text-zinc-500"># GMAIL SMTP CONFIGURATION</p>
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
