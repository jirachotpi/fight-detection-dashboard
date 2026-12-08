"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api, getApiBaseUrl, withAuthToken } from "@/lib/api";
import { localizeEntityText, localizeApiMessage } from "@/lib/i18nUtils";
import type { Incident } from "@/types";
import {
  ArrowLeft,
  ShieldAlert,
  Calendar,
  MapPin,
  Camera,
  Activity,
  CheckCircle2,
  Clock,
  MailCheck,
  UserCheck,
  FileText,
  Save,
  AlertTriangle,
  Cpu,
  Layers,
  ExternalLink,
  Loader2,
  Video,
  Play,
  Download,
  Trash2,
  FlaskConical,
  Send
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

export default function IncidentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { language } = useLanguage();
  const router = useRouter();
  const resolvedParams = use(params);
  const incidentId = resolvedParams.id;

  const [incident, setIncident] = useState<Incident | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);

  // Review Form state
  const [reviewed, setReviewed] = useState(false);
  const [reviewNote, setReviewNote] = useState("");
  const [mediaTab, setMediaTab] = useState<"video" | "snapshot">("video");
  const [imgError, setImgError] = useState(false);

  async function handleDelete() {
    if (!incident) return;
    if (!confirm(language === "th" ? "คุณแน่ใจหรือไม่ว่าต้องการลบประวัติเหตุการณ์นี้ และไฟล์หลักฐานทั้งหมด? (การดำเนินการนี้ไม่สามารถย้อนกลับได้)" : "Permanently delete this incident record and all associated forensic media? (This action cannot be undone)")) return;
    setDeleting(true);
    try {
      await api.incidents.delete(incident.id);
      router.push("/incidents");
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : (language === "th" ? "ลบข้อมูลไม่สำเร็จ" : "Failed to delete incident"));
      setDeleting(false);
    }
  }

  async function handleResendEmail() {
    if (!incident) return;
    setSendingEmail(true);
    try {
      const res = await api.incidents.resendEmail(incident.id);
      setIncident((prev) => (prev ? { ...prev, alert_sent: true } : null));
      alert(localizeApiMessage(res.message || "", language) || (language === "th" ? "ส่งอีเมลแจ้งเตือนสำเร็จเรียบร้อยแล้ว" : "Alert email dispatched successfully"));
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : (language === "th" ? "ส่งอีเมลแจ้งเตือนไม่สำเร็จ กรุณาตรวจสอบการตั้งค่า SMTP" : "Failed to send alert email. Please verify SMTP configuration."));
    } finally {
      setSendingEmail(false);
    }
  }

  useEffect(() => {
    async function loadIncident() {
      setLoading(true);
      setError("");
      try {
        const data = await api.incidents.get(incidentId);
        setIncident(data);
        setReviewed(data.reviewed || false);
        setReviewNote(data.review_note || "");
        if (data.clip_path) {
          setMediaTab("video");
        } else {
          setMediaTab("snapshot");
        }
      } catch (err: unknown) {
        console.error("Failed to load incident:", err);
        setError(err instanceof Error ? err.message : "__NOT_FOUND__");
      } finally {
        setLoading(false);
      }
    }

    if (incidentId) {
      loadIncident();
    }
  }, [incidentId]);

  async function handleSaveReview(e: React.FormEvent) {
    e.preventDefault();
    if (!incident) return;
    setSaving(true);
    setSaveSuccess(false);
    try {
      const updated = await api.incidents.review(incident.id, reviewed, reviewNote);
      setIncident(updated);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 4000);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : (language === "th" ? "เกิดข้อผิดพลาดในการบันทึกผลการตรวจสอบ" : "Failed to save audit review"));
    } finally {
      setSaving(false);
    }
  }

  // Generate thumbnail URL securely
  const getThumbnailSrc = (path?: string | null) => {
    if (!path) return null;
    if (path.startsWith("http") || path.startsWith("/images/")) return path;
    const clean = path.replace(/\\/g, "/");
    const filename = clean.split("/").pop();
    return withAuthToken(`${getApiBaseUrl()}/api/incidents/thumbnail/${filename}`);
  };

  // Generate clip video URL securely
  const getClipSrc = (path?: string | null, download: boolean = false) => {
    if (!path) return null;
    return api.incidents.getClipUrl(path, download);
  };

  if (loading) {
    return (
      <div className="h-[70vh] flex flex-col items-center justify-center space-y-4">
        <Loader2 className="w-8 h-8 text-red-600 animate-spin" />
        <span className="text-xs font-mono text-slate-500 dark:text-zinc-400 uppercase tracking-widest">
          {language === "th" ? "กำลังโหลดข้อมูลเหตุการณ์..." : "Loading incident details..."}
        </span>
      </div>
    );
  }

  if (error || !incident) {
    return (
      <div className="max-w-xl mx-auto mt-12 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl p-8 text-center space-y-4 shadow-sm">
        <div className="w-12 h-12 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-600/40 text-red-600 dark:text-red-400 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h2 className="text-base font-bold text-slate-900 dark:text-white">{language === "th" ? "ไม่พบข้อมูลเหตุการณ์" : "Incident Not Found"}</h2>
        <p className="text-xs text-slate-500 dark:text-zinc-400 font-mono">
          {error === "__NOT_FOUND__"
            ? (language === "th" ? "ไม่พบข้อมูลเหตุการณ์ที่ระบุ (404 Not Found)" : "Incident record not found (404 Not Found)")
            : (error || "Incident ID is invalid or was removed.")}
        </p>
        <Link
          href="/incidents"
          className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 dark:bg-white text-white dark:text-slate-950 rounded-xl text-xs font-semibold hover:opacity-90 transition-opacity"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{language === "th" ? "กลับไปยังหน้ารายการเหตุการณ์" : "Back to Incident Logs"}</span>
        </Link>
      </div>
    );
  }

  function handleBack() {
    if (
      typeof window !== "undefined" &&
      window.history.length > 1 &&
      document.referrer &&
      document.referrer.startsWith(window.location.origin) &&
      !document.referrer.endsWith(window.location.pathname)
    ) {
      router.back();
    } else {
      router.push("/incidents");
    }
  }

  const thumbUrl = getThumbnailSrc(incident.thumbnail_path);

  return (
    <div className="w-full space-y-6">
      {/* Top Navigation & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-zinc-800 pb-4">
        <div className="flex items-center gap-3">
          <button
            onClick={handleBack}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700 text-slate-700 dark:text-zinc-300 rounded-xl text-xs font-semibold transition-all shadow-sm group cursor-pointer"
            title={language === "th" ? "กลับไปยังหน้ารายการเหตุการณ์หน้าที่เปิดล่าสุด" : "Return to previous incident logs view"}
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
            <span>{language === "th" ? "ย้อนกลับ" : "Back"}</span>
          </button>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-bold text-slate-900 dark:text-white">{language === "th" ? "รายละเอียดเหตุการณ์ทะเลาะวิวาท" : "Fight Incident Forensic Report"}</h1>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                incident.reviewed
                  ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-600/40"
                  : "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-600/40"
              }`}>
                {incident.reviewed ? (language === "th" ? "ตรวจสอบแล้ว" : "Reviewed") : (language === "th" ? "รอการตรวจสอบ" : "Pending Review")}
              </span>
              {incident.source_type === "test" ? (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-600/40 flex items-center gap-1">
                  <FlaskConical className="w-3 h-3" />
                  <span>{language === "th" ? "ห้องทดสอบ (Test Lab)" : "Test Lab"}</span>
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-600/40 flex items-center gap-1">
                  <Camera className="w-3 h-3" />
                  <span>{language === "th" ? "กล้องวงจรปิดจริง (Live CCTV)" : "Live CCTV"}</span>
                </span>
              )}
            </div>
            <p className="text-[11px] font-mono text-slate-500 dark:text-zinc-400 mt-0.5">
              INCIDENT ID: <span className="text-red-600 dark:text-red-400 font-bold">{incident.id}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/60 rounded-xl text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
            title={language === "th" ? "ลบเหตุการณ์นี้ออกจากฐานข้อมูลและลบไฟล์สื่อ" : "Delete this incident record and associated media evidence"}
          >
            {deleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
            <span>{language === "th" ? "ลบเหตุการณ์ (Delete)" : "Delete Incident"}</span>
          </button>
          <Link
            href="/incidents"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800 rounded-xl text-xs font-medium transition-colors"
          >
            <span>{language === "th" ? "ดูประวัติทั้งหมด" : "All Incidents"}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Main Grid: Left Evidence & Right Metadata */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Visual Evidence Snapshot & Video Clip (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-4 space-y-3 shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-zinc-800 pb-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                <Video className="w-4 h-4 text-red-500" />
                <span>{language === "th" ? "หลักฐานเหตุการณ์ (Visual Evidence)" : "Visual Evidence"}</span>
              </div>

              {incident.clip_path ? (
                <div className="flex items-center gap-1 bg-slate-100 dark:bg-zinc-900 p-0.5 rounded-lg border border-slate-200 dark:border-zinc-800 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setMediaTab("video")}
                    className={`px-2.5 py-1 rounded-md font-medium transition flex items-center gap-1 ${
                      mediaTab === "video"
                        ? "bg-red-600 text-white shadow-xs"
                        : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>{language === "th" ? "วิดีโอคลิป (.mp4)" : "Video Clip (.mp4)"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMediaTab("snapshot")}
                    className={`px-2.5 py-1 rounded-md font-medium transition flex items-center gap-1 ${
                      mediaTab === "snapshot"
                        ? "bg-slate-800 dark:bg-zinc-800 text-white shadow-xs"
                        : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    <Camera className="w-3 h-3" />
                    <span>{language === "th" ? "ภาพนิ่ง Snapshot" : "Snapshot"}</span>
                  </button>
                </div>
              ) : (
                <span className="text-[10px] font-mono text-slate-500 dark:text-zinc-400">
                  {new Date(incident.timestamp).toLocaleString(language === "th" ? "th-TH" : "en-US")}
                </span>
              )}
            </div>

            <div className="relative aspect-video bg-black rounded-xl overflow-hidden border border-zinc-800 flex items-center justify-center group shadow-inner">
              {mediaTab === "video" && incident.clip_path ? (
                <video
                  src={getClipSrc(incident.clip_path) || ""}
                  poster={thumbUrl || undefined}
                  controls
                  playsInline
                  className="w-full h-full object-contain"
                />
              ) : thumbUrl && !imgError ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={thumbUrl}
                  alt="Incident Evidence"
                  className="w-full h-full object-contain"
                  onError={() => setImgError(true)}
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-zinc-400">
                  <Camera className="w-8 h-8" />
                  <span className="text-xs font-mono">{language === "th" ? "ไม่มีภาพหลักฐาน Snapshot" : "No snapshot evidence available"}</span>
                </div>
              )}

              {/* Confidence Overlay Badge */}
              <div className="absolute bottom-3 left-3 bg-black/85 backdrop-blur-md px-3 py-1.5 rounded-lg border border-red-500/40 text-xs font-mono text-red-400 flex items-center gap-2 pointer-events-none">
                <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
                <span>{language === "th" ? `ความมั่นใจ AI: ${(incident.confidence * 100).toFixed(1)}%` : `AI Confidence: ${(incident.confidence * 100).toFixed(1)}%`}</span>
              </div>
            </div>

            {/* Action Bar: Download Button & Track IDs */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-2 text-xs">
                {incident.track_ids && incident.track_ids.length > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-slate-500 dark:text-zinc-400 font-mono text-[11px]">Track IDs:</span>
                    {incident.track_ids.map(tid => (
                      <span key={tid} className="px-2 py-0.5 rounded-md bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-600/30 text-red-700 dark:text-red-400 text-[10px] font-mono font-bold">
                        #{tid}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                {thumbUrl && (
                  <a
                    href={thumbUrl}
                    download={`snapshot_${incident.id}.jpg`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 border border-slate-200 dark:border-zinc-700 text-xs font-medium transition-colors"
                    title={language === "th" ? "ดาวน์โหลดภาพนิ่งหลักฐาน" : "Download evidence snapshot"}
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>{language === "th" ? "โหลด Snapshot" : "Download Snapshot"}</span>
                  </a>
                )}
                {incident.clip_path && (
                  <a
                    href={getClipSrc(incident.clip_path, true) || "#"}
                    download={`incident_${incident.id}.mp4`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shadow-sm transition-all"
                    title={language === "th" ? "ดาวน์โหลดคลิปวิดีโอเหตุการณ์ (.mp4) สำหรับส่งมอบเป็นหลักฐาน" : "Download incident video clip (.mp4) for forensic evidence"}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{language === "th" ? "ดาวน์โหลดคลิป (.mp4)" : "Download Clip (.mp4)"}</span>
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Incident Information & Review Form (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Metadata Card */}
          <div className="bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-5 space-y-4 shadow-sm">
            <h2 className="text-xs font-mono uppercase tracking-widest text-slate-500 dark:text-zinc-400 font-semibold border-b border-slate-200 dark:border-zinc-800 pb-2">
              {language === "th" ? "ข้อมูลเหตุการณ์ (Incident Metadata)" : "Incident Metadata"}
            </h2>

            <div className="space-y-3.5 text-xs">
              <div className="flex items-start justify-between gap-3">
                <span className="text-slate-500 dark:text-zinc-400 flex items-center gap-1.5 shrink-0 whitespace-nowrap pt-0.5">
                  <MapPin className="w-3.5 h-3.5 text-red-500 shrink-0" />
                  <span>{language === "th" ? "กล้อง / สถานที่:" : "Camera / Location:"}</span>
                </span>
                <div className="text-right min-w-0 flex-1">
                  <div className="font-semibold text-slate-900 dark:text-white truncate" title={localizeEntityText(incident.camera_name, language)}>{localizeEntityText(incident.camera_name, language)}</div>
                  <div className="text-[10px] text-slate-500 dark:text-zinc-400 truncate" title={localizeEntityText(incident.location, language) || (language === "th" ? "ไม่ได้ระบุ" : "Unspecified")}>{localizeEntityText(incident.location, language) || (language === "th" ? "ไม่ได้ระบุ" : "Unspecified")}</div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500 dark:text-zinc-400 flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{language === "th" ? "วันและเวลา:" : "Timestamp:"}</span>
                </span>
                <span className="font-mono text-slate-800 dark:text-zinc-200 text-right whitespace-nowrap">
                  {new Date(incident.timestamp).toLocaleString(language === "th" ? "th-TH" : "en-US")}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500 dark:text-zinc-400 flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                  <Activity className="w-3.5 h-3.5 text-red-500 shrink-0" />
                  <span>{language === "th" ? "ระดับความมั่นใจ (Confidence):" : "Confidence Score:"}</span>
                </span>
                <span className="font-mono font-bold text-red-600 dark:text-red-400 text-sm whitespace-nowrap">
                  {(incident.confidence * 100).toFixed(1)}%
                </span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500 dark:text-zinc-400 flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                  <Cpu className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{language === "th" ? "โมเดล AI ที่ใช้:" : "AI Model:"}</span>
                </span>
                <div className="min-w-0 flex-1 text-right">
                  <span
                    className="font-mono text-slate-800 dark:text-zinc-200 truncate inline-block max-w-[200px] sm:max-w-[250px] bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 px-2 py-0.5 rounded-md text-[11px] align-middle"
                    title={incident.model_used || "BiGRU Fight Detection"}
                  >
                    {incident.model_used || "BiGRU Fight Detection"}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500 dark:text-zinc-400 flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                  <MailCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>{language === "th" ? "การส่ง Email แจ้งเตือน:" : "Email Alert Dispatch:"}</span>
                </span>
                <div className="flex items-center gap-2">
                  <span className={`font-mono text-[11px] font-bold shrink-0 whitespace-nowrap ${incident.alert_sent ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400 dark:text-zinc-500"}`}>
                    {incident.alert_sent ? (language === "th" ? "ส่งแจ้งเตือนแล้ว" : "Dispatched") : (language === "th" ? "ยังไม่ได้ส่ง" : "Not Sent")}
                  </span>
                  <button
                    type="button"
                    onClick={handleResendEmail}
                    disabled={sendingEmail}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-red-50 hover:bg-red-100 dark:bg-red-950/40 dark:hover:bg-red-900/60 text-red-600 dark:text-red-400 text-[11px] font-semibold rounded-lg border border-red-200 dark:border-red-800 transition cursor-pointer disabled:opacity-50"
                    title={language === "th" ? "ส่งอีเมลแจ้งเตือนเหตุการณ์นี้ไปยังรายชื่อผู้รับ" : "Dispatch incident alert email to configured recipients"}
                  >
                    {sendingEmail ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Send className="w-3 h-3" />
                    )}
                    <span>{sendingEmail ? (language === "th" ? "กำลังส่ง..." : "Sending...") : incident.alert_sent ? (language === "th" ? "ส่งซ้ำ" : "Resend") : (language === "th" ? "ส่งเดี๋ยวนี้" : "Send Now")}</span>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500 dark:text-zinc-400 flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                  <Video className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{language === "th" ? "คลิปบันทึกเหตุการณ์:" : "Evidence Clip:"}</span>
                </span>
                <span className={`font-mono text-[11px] font-bold shrink-0 whitespace-nowrap ${incident.clip_path ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400 dark:text-zinc-500"}`}>
                  {incident.clip_path ? (language === "th" ? `มีคลิป MP4 (${incident.duration_seconds || 10}s)` : `MP4 Available (${incident.duration_seconds || 10}s)`) : (language === "th" ? "ไม่มีคลิปวิดีโอ" : "No Video Clip")}
                </span>
              </div>
            </div>
          </div>

          {/* Audit & Review Form */}
          <div className="bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-5 space-y-4 shadow-sm">
            <h2 className="text-xs font-mono uppercase tracking-widest text-slate-500 dark:text-zinc-400 font-semibold border-b border-slate-200 dark:border-zinc-800 pb-2 flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-red-500" />
              <span>{language === "th" ? "การตรวจสอบเหตุการณ์ (Audit & Review)" : "Audit & Review"}</span>
            </h2>

            <form onSubmit={handleSaveReview} className="space-y-4">
              <div className="flex items-center justify-between bg-slate-50 dark:bg-zinc-900 p-3 rounded-xl border border-slate-200 dark:border-zinc-800">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">{language === "th" ? "สถานะการตรวจสอบ" : "Verification Status"}</div>
                  <div className="text-[10px] text-slate-500 dark:text-zinc-400 font-mono">
                    {reviewed ? (language === "th" ? "ระบุว่าเป็นเหตุการณ์ที่ผ่านการตรวจสอบแล้ว" : "Marked as verified by SOC operator") : (language === "th" ? "ระบุว่ายังรอเจ้าหน้าที่ตรวจสอบ" : "Pending operator verification")}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={reviewed}
                  onChange={e => setReviewed(e.target.checked)}
                  className="w-4 h-4 accent-red-600 rounded cursor-pointer"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-zinc-300 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-slate-400" />
                  <span>{language === "th" ? "บันทึกข้อความ / ข้อสังเกตของเจ้าหน้าที่:" : "Operator Audit Notes:"}</span>
                </label>
                <textarea
                  rows={3}
                  value={reviewNote}
                  onChange={e => setReviewNote(e.target.value)}
                  placeholder={language === "th" ? "เช่น ยืนยันพบเหตุการณ์จริง ส่งเจ้าหน้าที่รปภ. เข้าไประงับเหตุแล้ว..." : "e.g. Confirmed true positive; security personnel dispatched to scene..."}
                  className="w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 rounded-xl p-3 text-xs focus:outline-none focus:border-red-500/50 transition-colors resize-none"
                />
              </div>

              {incident.reviewed_by && (
                <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400">
                  {language === "th" ? "ตรวจสอบล่าสุดโดย:" : "Last reviewed by:"} <span className="font-bold text-slate-700 dark:text-zinc-300">{incident.reviewed_by}</span>
                </div>
              )}

              {saveSuccess && (
                <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-600/40 text-emerald-700 dark:text-emerald-400 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{language === "th" ? "บันทึกผลการตรวจสอบเรียบร้อยแล้ว" : "Audit review saved successfully"}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 shadow-md shadow-red-500/10 transition-all disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>{saving ? (language === "th" ? "กำลังบันทึก..." : "Saving...") : (language === "th" ? "บันทึกผลการตรวจสอบ" : "Save Audit Review")}</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
