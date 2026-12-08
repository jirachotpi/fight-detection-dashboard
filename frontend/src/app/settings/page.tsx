"use client";

import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import { localizeApiMessage } from "@/lib/i18nUtils";
import type { AIModel } from "@/types";
import { useLanguage } from "@/components/LanguageProvider";
import SystemHealthMonitor from "@/components/SystemHealthMonitor";
import ChangePasswordCard from "@/components/ChangePasswordCard";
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
  AlertCircle,
  Send,
  Key,
  AtSign,
  Eye,
  EyeOff,
  Bell,
  ExternalLink,
  Check,
  User
} from "lucide-react";

export default function SettingsPage() {
  const { language } = useLanguage();
  const [models, setModels] = useState<AIModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploadSuccess, setUploadSuccess] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [activatingId, setActivatingId] = useState<string | null>(null);

  // Form states for Model Upload
  const [displayName, setDisplayName] = useState("");
  const [architecture, setArchitecture] = useState<string>("BiGRU");
  const [accuracy, setAccuracy] = useState("");
  const [file, setFile] = useState<File | null>(null);

  // System SMTP Alert Settings State
  const [smtpSettings, setSmtpSettings] = useState<{
    smtp_host: string;
    smtp_port: number;
    smtp_user: string;
    smtp_password: string;
    smtp_from: string;
    alert_emails: string;
    has_password: boolean;
    dashboard_url: string;
    is_enabled: boolean;
  }>({
    smtp_host: "smtp.gmail.com",
    smtp_port: 465,
    smtp_user: "",
    smtp_password: "",
    smtp_from: "",
    alert_emails: "",
    has_password: false,
    dashboard_url: "http://localhost:3000",
    is_enabled: true
  });
  const [showPassword, setShowPassword] = useState(false);
  const [smtpLoading, setSmtpLoading] = useState(true);
  const [savingSmtp, setSavingSmtp] = useState(false);
  const [smtpSaveSuccess, setSmtpSaveSuccess] = useState("");
  const [smtpSaveError, setSmtpSaveError] = useState("");
  const [testingEmail, setTestingEmail] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [testRecipient, setTestRecipient] = useState("");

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

  async function loadSystemSettings() {
    try {
      const data = await api.system.getSettings();
      setSmtpSettings({
        smtp_host: data.smtp_host || "smtp.gmail.com",
        smtp_port: data.smtp_port || 465,
        smtp_user: data.smtp_user || "",
        smtp_password: "",
        smtp_from: data.smtp_from || "",
        alert_emails: (data.alert_emails || []).join(", "),
        has_password: data.has_password,
        dashboard_url: data.dashboard_url || "http://localhost:3000",
        is_enabled: data.is_enabled ?? true
      });
      if (data.alert_emails && data.alert_emails.length > 0) {
        setTestRecipient(data.alert_emails[0]);
      } else if (data.smtp_user) {
        setTestRecipient(data.smtp_user);
      }
    } catch (err) {
      console.error("Failed to load system settings:", err);
    } finally {
      setSmtpLoading(false);
    }
  }

  useEffect(() => {
    loadModels();
    loadSystemSettings();
  }, []);

  async function handleActivate(id: string) {
    setActivatingId(id);
    try {
      await api.models.activate(id);
      await loadModels();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : (language === "th" ? "เปิดใช้งานไม่สำเร็จ" : "Failed to activate model"));
    } finally {
      setActivatingId(null);
    }
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(language === "th" ? `ต้องการลบโมเดล "${name}" ใช่หรือไม่?` : `Are you sure you want to delete model "${name}"?`)) return;
    setDeletingId(id);
    try {
      await api.models.delete(id);
      await loadModels();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : (language === "th" ? "ลบไม่สำเร็จ" : "Failed to delete model"));
    } finally {
      setDeletingId(null);
    }
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;

    // M-04 Fix: Validate file extension on client before upload
    if (!file.name.endsWith('.keras') && !file.name.endsWith('.h5')) {
      setUploadError(language === "th" ? "รองรับเฉพาะไฟล์ .keras หรือ .h5 เท่านั้น" : "Only .keras or .h5 model files are supported");
      return;
    }

    setUploading(true);
    setUploadError("");
    setUploadSuccess("");

    try {
      // H-06 Fix: Use centralized API client for automatic Auth + Error handling
      await api.models.upload(file, displayName, architecture, accuracy);

      setUploadSuccess(language === "th" ? "อัปโหลดโมเดลใหม่เข้าสู่ระบบสำเร็จ!" : "New AI model uploaded to registry successfully!");
      setDisplayName("");
      setFile(null);
      setAccuracy("");
      await loadModels();
    } catch (err: unknown) {
      setUploadError(err instanceof Error ? err.message : (language === "th" ? "อัปโหลดไม่สำเร็จ" : "Model upload failed"));
    } finally {
      setUploading(false);
    }
  }

  async function handleSaveSmtp(e: React.FormEvent) {
    e.preventDefault();
    setSavingSmtp(true);
    setSmtpSaveError("");
    setSmtpSaveSuccess("");
    setTestResult(null);

    try {
      const emailList = smtpSettings.alert_emails
        .split(",")
        .map(e => e.trim())
        .filter(Boolean);

      const payload: any = {
        smtp_host: smtpSettings.smtp_host,
        smtp_port: Number(smtpSettings.smtp_port),
        smtp_user: smtpSettings.smtp_user,
        smtp_from: smtpSettings.smtp_from || smtpSettings.smtp_user,
        alert_emails: emailList,
        dashboard_url: smtpSettings.dashboard_url,
        is_enabled: smtpSettings.is_enabled
      };
      if (smtpSettings.smtp_password && smtpSettings.smtp_password.trim()) {
        payload.smtp_password = smtpSettings.smtp_password.trim();
      }

      await api.system.updateSettings(payload);
      setSmtpSaveSuccess(language === "th" ? "บันทึกการตั้งค่าระบบและ Email Alert ลงฐานข้อมูลสำเร็จแล้ว!" : "System & Email Alert settings saved to database successfully!");
      await loadSystemSettings();
    } catch (err: unknown) {
      setSmtpSaveError(err instanceof Error ? err.message : (language === "th" ? "บันทึกการตั้งค่าไม่สำเร็จ" : "Failed to save settings"));
    } finally {
      setSavingSmtp(false);
    }
  }

  async function handleTestEmail() {
    setTestingEmail(true);
    setTestResult(null);
    setSmtpSaveError("");
    setSmtpSaveSuccess("");

    try {
      const res = await api.system.testEmail(testRecipient || undefined);
      setTestResult({ ok: true, message: localizeApiMessage(res.message, language) });
    } catch (err: unknown) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? localizeApiMessage(err.message, language) : (language === "th" ? "ทดสอบส่งอีเมลล้มเหลว" : "Test email delivery failed")
      });
    } finally {
      setTestingEmail(false);
    }
  }

  return (
    <div className="w-full space-y-8">
      {/* Title */}
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Sliders className="w-5 h-5 text-red-500" />
          <span>{language === "th" ? "ตั้งค่าระบบและจัดการโมเดล AI (Model Engine & System Settings)" : "System Settings & AI Model Registry"}</span>
        </h1>
        <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 font-mono">MODEL DEPLOYMENT, HARDWARE TELEMETRY & ALERTS CONFIGURATION</p>
      </div>

      {/* Real-time System Telemetry Panel */}
      <SystemHealthMonitor />

      {/* Model List Section */}
      <div className="bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-6 space-y-4 shadow-sm shadow-slate-200/50 dark:shadow-none">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-zinc-800 pb-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
            <Cpu className="w-4 h-4 text-red-500" />
            <span>{language === "th" ? "โมเดล AI ในระบบ (AI Engine Registry)" : "AI Engine Model Registry"}</span>
          </h2>
          <span className="text-[10px] font-mono bg-slate-100 dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border border-slate-200 dark:border-zinc-800 px-2.5 py-1 rounded-full">
            HOT-SWAP ENABLED
          </span>
        </div>

        {loading ? (
          <div className="text-center py-8 text-xs text-slate-500 dark:text-zinc-400 font-mono animate-pulse">
            {language === "th" ? "กำลังโหลดรายการโมเดล..." : "Loading registered models..."}
          </div>
        ) : models.length === 0 ? (
          <div className="bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 border-dashed rounded-xl p-6 text-center text-xs text-slate-500 dark:text-zinc-400 font-mono">
            {language === "th" ? (
              <>ยังไม่มีข้อมูลโมเดลใน DB (ระบบใช้โมเดลหลักบนดิสก์: <code className="text-red-500 font-bold">fight_detection_final_BiGRU.keras</code>)</>
            ) : (
              <>No models registered in DB (using default on-disk weight: <code className="text-red-500 font-bold">fight_detection_final_BiGRU.keras</code>)</>
            )}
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

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-zinc-400 pt-1">
                    {m.metrics?.accuracy && (
                      <span>Accuracy: <strong className="text-emerald-600 dark:text-emerald-400 font-mono">{(m.metrics.accuracy * 100).toFixed(2)}%</strong></span>
                    )}
                    {m.metrics?.f1_fight && (
                      <span>F1-Score: <strong className="text-purple-600 dark:text-purple-400 font-mono">{(m.metrics.f1_fight * 100).toFixed(2)}%</strong></span>
                    )}
                    {m.metrics?.recall_fight && (
                      <span>Recall: <strong className="text-amber-600 dark:text-amber-400 font-mono">{(m.metrics.recall_fight * 100).toFixed(2)}%</strong></span>
                    )}
                    {m.metrics?.precision_fight && (
                      <span>Precision: <strong className="text-cyan-600 dark:text-cyan-400 font-mono">{(m.metrics.precision_fight * 100).toFixed(2)}%</strong></span>
                    )}
                    {m.metrics?.auc_roc && (
                      <span>AUC: <strong className="text-blue-600 dark:text-blue-400 font-mono">{m.metrics.auc_roc}</strong></span>
                    )}
                    <span className="text-[11px]">{language === "th" ? "อัปโหลดโดย:" : "Uploaded by:"} {m.uploaded_by}</span>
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
                            <span>{language === "th" ? "กำลังสลับ..." : "Switching..."}</span>
                          </>
                        ) : (
                          <span>{language === "th" ? "เปิดใช้งาน" : "Activate"}</span>
                        )}
                      </button>
                      <button
                        onClick={() => handleDelete(m.id, m.display_name)}
                        disabled={deletingId === m.id}
                        className="p-1.5 bg-white dark:bg-zinc-900 hover:bg-red-50 dark:hover:bg-red-950/60 text-slate-400 dark:text-zinc-500 hover:text-red-600 dark:hover:text-red-400 rounded-xl transition-all border border-slate-200 dark:border-zinc-800 disabled:opacity-50"
                        title={language === "th" ? "ลบโมเดล" : "Delete model"}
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
          <span>{language === "th" ? "อัปโหลดโมเดล AI ใหม่ (.keras)" : "Upload New AI Model (.keras)"}</span>
        </h2>

        <form onSubmit={handleUpload} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
                {language === "th" ? "ชื่อเรียกโมเดล *" : "Model Display Name *"}
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={language === "th" ? "เช่น BiGRU v2 (New Dataset)" : "e.g. BiGRU v2 (New Dataset)"}
                className="w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-500/50"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
                {language === "th" ? "สถาปัตยกรรม (Architecture)" : "Model Architecture"}
              </label>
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
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
                {language === "th" ? "Accuracy ประมาณการ (เช่น 0.9596)" : "Estimated Accuracy (e.g. 0.9596)"}
              </label>
              <input
                type="number"
                step="0.0001"
                min="0"
                max="1"
                value={accuracy}
                onChange={(e) => setAccuracy(e.target.value)}
                placeholder="0.9596"
                className="w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-500/50"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
                {language === "th" ? "เลือกไฟล์โมเดล (.keras, .h5, .pt, .pth) *" : "Select Model File (.keras, .h5, .pt, .pth) *"}
              </label>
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
                <span>{language === "th" ? "กำลังอัปโหลดไฟล์โมเดล..." : "Uploading model weights..."}</span>
              </>
            ) : (
              <>
                <Upload className="w-4 h-4" />
                <span>{language === "th" ? "อัปโหลดโมเดลขึ้นเซิร์ฟเวอร์" : "Upload Model to Server"}</span>
              </>
            )}
          </button>
        </form>
      </div>

      {/* Email Alert Settings Section */}
      <div className="bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-6 space-y-6 shadow-sm shadow-slate-200/50 dark:shadow-none">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-zinc-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/40 flex items-center justify-center text-red-600 dark:text-red-400">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                <span>{language === "th" ? "ระบบแจ้งเตือนทางอีเมลอัตโนมัติ (Email Alert & SMTP Settings)" : "Automated Email Alert & SMTP Configuration"}</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                {language === "th"
                  ? "ส่งภาพ Snapshot และรายละเอียดเหตุการณ์เมื่อ AI ตรวจพบการต่อสู้ บันทึกเข้าฐานข้อมูลทันทีโดยไม่ต้องแก้ไขโค้ด"
                  : "Automatically dispatches incident snapshots and telemetry upon fight detection. Persisted directly to database with zero code changes."}
              </p>
            </div>
          </div>

          <label className="flex items-center gap-2.5 cursor-pointer bg-slate-50 dark:bg-zinc-900 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-800 text-xs font-medium">
            <input
              type="checkbox"
              checked={smtpSettings.is_enabled}
              onChange={(e) => setSmtpSettings(prev => ({ ...prev, is_enabled: e.target.checked }))}
              className="accent-red-600 w-4 h-4 rounded"
            />
            <span className={smtpSettings.is_enabled ? "text-slate-900 dark:text-white font-semibold" : "text-slate-500 dark:text-zinc-400"}>
              {smtpSettings.is_enabled
                ? (language === "th" ? "เปิดใช้งานระบบแจ้งเตือน" : "Alerts Enabled")
                : (language === "th" ? "ปิดการแจ้งเตือน" : "Alerts Disabled")}
            </span>
          </label>
        </div>

        {smtpLoading ? (
          <div className="py-8 text-center text-xs text-slate-500 dark:text-zinc-400 font-mono animate-pulse">
            {language === "th" ? "กำลังโหลดข้อมูลการตั้งค่าระบบ..." : "Loading system alert configuration..."}
          </div>
        ) : (
          <form onSubmit={handleSaveSmtp} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
                  SMTP Host (Server) *
                </label>
                <input
                  type="text"
                  required
                  value={smtpSettings.smtp_host}
                  onChange={(e) => setSmtpSettings(prev => ({ ...prev, smtp_host: e.target.value }))}
                  placeholder="smtp.gmail.com"
                  className="w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 rounded-xl px-3 py-2 text-xs font-mono focus:outline-none focus:border-red-500/50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
                  SMTP Port *
                </label>
                <select
                  value={smtpSettings.smtp_port}
                  onChange={(e) => setSmtpSettings(prev => ({ ...prev, smtp_port: Number(e.target.value) }))}
                  className="w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-xs font-mono focus:outline-none focus:border-red-500/50"
                >
                  <option value={465}>{language === "th" ? "465 (SSL - แนะนำสำหรับ Gmail)" : "465 (SSL - Recommended for Gmail)"}</option>
                  <option value={587}>587 (TLS / STARTTLS)</option>
                  <option value={25}>25 (Standard Port)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1 flex items-center justify-between">
                <span>{language === "th" ? "ชื่อผู้ส่งที่แสดง (Sender Display Name)" : "Sender Display Name"}</span>
                <span className="text-[10px] text-slate-500 dark:text-zinc-400 font-mono">
                  {language === "th" ? "ชื่อที่ปรากฏในช่อง จาก/From ของผู้รับ" : "Displayed in the recipient's From header"}
                </span>
              </label>
              <div className="relative">
                <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={smtpSettings.smtp_from}
                  onChange={(e) => setSmtpSettings(prev => ({ ...prev, smtp_from: e.target.value }))}
                  placeholder={language === "th" ? "เช่น ระบบเฝ้าระวังความปลอดภัย CCTV (AI SOC)" : "e.g. CCTV Security Operations Center (AI SOC)"}
                  className="w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 rounded-xl pl-8 pr-3 py-2 text-xs focus:outline-none focus:border-red-500/50"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
                  {language === "th" ? "บัญชีผู้ส่ง (Username / Gmail) *" : "Sender Account (Username / Gmail) *"}
                </label>
                <div className="relative">
                  <AtSign className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="email"
                    required
                    value={smtpSettings.smtp_user}
                    onChange={(e) => setSmtpSettings(prev => ({ ...prev, smtp_user: e.target.value }))}
                    placeholder="your-email@gmail.com"
                    className="w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 rounded-xl pl-8 pr-3 py-2 text-xs focus:outline-none focus:border-red-500/50"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1 flex items-center justify-between">
                  <span>{language === "th" ? "รหัสผ่าน App Password *" : "SMTP App Password *"}</span>
                  {smtpSettings.has_password && (
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
                      <Check className="w-3 h-3" />
                      <span>{language === "th" ? "มีรหัสผ่านบันทึกอยู่" : "Password saved"}</span>
                    </span>
                  )}
                </label>
                <div className="relative">
                  <Key className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type={showPassword ? "text" : "password"}
                    value={smtpSettings.smtp_password}
                    onChange={(e) => setSmtpSettings(prev => ({ ...prev, smtp_password: e.target.value }))}
                    placeholder={
                      smtpSettings.has_password
                        ? (language === "th" ? "•••••••••••••••• (กรอกใหม่หากต้องการเปลี่ยน)" : "•••••••••••••••• (Enter new password to replace)")
                        : (language === "th" ? "รหัสผ่าน App Password 16 หลัก" : "16-character App Password")
                    }
                    className="w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 rounded-xl pl-8 pr-9 py-2 text-xs font-mono focus:outline-none focus:border-red-500/50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(p => !p)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-300"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1 flex items-center justify-between">
                <span>{language === "th" ? "รายชื่ออีเมลผู้รับการแจ้งเตือน (Alert Recipient Emails)" : "Alert Recipient Emails"}</span>
                <span className="text-[10px] text-slate-500 dark:text-zinc-400 font-mono">
                  {language === "th" ? "คั่นด้วยเครื่องหมายจุลภาค (,)" : "Comma-separated (,)"}
                </span>
              </label>
              <textarea
                rows={2}
                value={smtpSettings.alert_emails}
                onChange={(e) => setSmtpSettings(prev => ({ ...prev, alert_emails: e.target.value }))}
                placeholder="officer1@company.com, security_room@cctv.com"
                className="w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-500/50"
              />
            </div>

            {/* Status Feedback Messages */}
            {smtpSaveError && (
              <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/50 text-red-600 dark:text-red-400 px-3.5 py-2.5 rounded-xl text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{smtpSaveError}</span>
              </div>
            )}

            {smtpSaveSuccess && (
              <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 text-emerald-600 dark:text-emerald-400 px-3.5 py-2.5 rounded-xl text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{smtpSaveSuccess}</span>
              </div>
            )}

            {testResult && (
              <div className={`p-3.5 rounded-xl text-xs flex items-start gap-2 border ${
                testResult.ok
                  ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/50 text-emerald-700 dark:text-emerald-300"
                  : "bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800/50 text-red-700 dark:text-red-300"
              }`}>
                {testResult.ok ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
                )}
                <div>
                  <div className="font-semibold">
                    {testResult.ok
                      ? (language === "th" ? "ทดสอบส่งอีเมลสำเร็จ" : "Test Email Sent Successfully")
                      : (language === "th" ? "การทดสอบส่งอีเมลล้มเหลว" : "Test Email Delivery Failed")}
                  </div>
                  <div className="mt-0.5 leading-relaxed">{testResult.message}</div>
                </div>
              </div>
            )}

            {/* Action Buttons & Quick Test Bar */}
            <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 border-t border-slate-100 dark:border-zinc-900">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  type="email"
                  value={testRecipient}
                  onChange={(e) => setTestRecipient(e.target.value)}
                  placeholder={language === "th" ? "อีเมลสำหรับรับข้อความทดสอบ" : "Recipient email for test alert"}
                  className="bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-500/50 w-full sm:w-64"
                />
                <button
                  type="button"
                  onClick={handleTestEmail}
                  disabled={testingEmail || !smtpSettings.smtp_user || (!smtpSettings.smtp_password && !smtpSettings.has_password)}
                  className="px-3.5 py-2 bg-slate-100 dark:bg-zinc-900 hover:bg-slate-200 dark:hover:bg-zinc-800 text-slate-800 dark:text-zinc-200 rounded-xl text-xs font-semibold transition-all border border-slate-200 dark:border-zinc-800 flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  title={language === "th" ? "ทดสอบส่งอีเมลไปยังที่อยู่ที่ระบุทันที" : "Send an immediate test email to the specified address"}
                >
                  {testingEmail ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>{language === "th" ? "ทดสอบส่งอีเมล" : "Send Test Email"}</span>
                </button>
              </div>

              <button
                type="submit"
                disabled={savingSmtp}
                className="px-6 py-2 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 text-white text-xs font-semibold rounded-xl transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {savingSmtp ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{language === "th" ? "กำลังบันทึก..." : "Saving..."}</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>{language === "th" ? "บันทึกการตั้งค่าระบบ" : "Save System Settings"}</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* Gmail Setup Instructions Accordion */}
        <div className="bg-slate-50 dark:bg-zinc-900/60 p-4 rounded-xl border border-slate-200/60 dark:border-zinc-800 text-xs text-slate-600 dark:text-zinc-400 space-y-2">
          <div className="font-semibold text-slate-800 dark:text-zinc-200 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>{language === "th" ? "คำแนะนำ: วิธีรับ App Password สำหรับ Gmail ใน 3 ขั้นตอน" : "Guide: How to Generate a Gmail App Password in 3 Steps"}</span>
          </div>
          <ol className="list-decimal list-inside space-y-1 text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">
            <li>
              {language === "th"
                ? "เปิดใช้งานระบบยืนยันตัวตน 2 ขั้นตอน (2-Step Verification) ในบัญชี Google Account"
                : "Enable 2-Step Verification on your Google Account."}
            </li>
            <li>
              {language === "th" ? "เข้าสู่หน้าสร้างรหัสผ่านแอป:" : "Open Google App Passwords:"}{" "}
              <a
                href="https://myaccount.google.com/apppasswords"
                target="_blank"
                rel="noreferrer"
                className="text-red-600 dark:text-red-400 hover:underline inline-flex items-center gap-1 font-mono"
              >
                <span>myaccount.google.com/apppasswords</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </li>
            <li>
              {language === "th"
                ? "ตั้งชื่อแอป เช่น \"CCTV Alert\" แล้วนำรหัสผ่าน 16 ตัวอักษรที่ระบบสร้างให้ มาวางในช่อง \"รหัสผ่าน App Password\" ด้านบน"
                : "Create an app entry (e.g. \"CCTV Alert\") and paste the generated 16-character password into the \"SMTP App Password\" field above."}
            </li>
          </ol>
        </div>
      </div>

      {/* Account Password */}
      <ChangePasswordCard />
    </div>
  );
}
