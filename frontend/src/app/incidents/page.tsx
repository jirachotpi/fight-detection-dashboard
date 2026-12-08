"use client";

import { useState, useEffect } from "react";
import { api, getApiBaseUrl, withAuthToken } from "@/lib/api";
import { localizeEntityText } from "@/lib/i18nUtils";
import type { Incident, Camera } from "@/types";
import Link from "next/link";
import {
  ClipboardList,
  Filter,
  Calendar,
  Video,
  CheckCircle2,
  Clock,
  ChevronLeft,
  ChevronRight,
  Eye,
  AlertTriangle,
  MailCheck,
  RotateCcw,
  Download,
  Loader2,
  Trash2,
  FlaskConical
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

export default function IncidentsPage() {
  const { language } = useLanguage();
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState<number>(() => {
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search);
      const p = urlParams.get("page");
      if (p && parseInt(p) > 0) return parseInt(p);
      const savedPage = sessionStorage.getItem("incidents_page");
      if (savedPage && parseInt(savedPage) > 0) return parseInt(savedPage);
    }
    return 1;
  });
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState(() => {
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search);
      const savedFilters = sessionStorage.getItem("incidents_filters");
      let initialFilters = {
        camera_id: urlParams.get("camera_id") || "",
        reviewed: urlParams.get("reviewed") || "",
        start_date: urlParams.get("start_date") || "",
        end_date: urlParams.get("end_date") || "",
        source_type: urlParams.get("source_type") || "all",
      };
      if (savedFilters && !urlParams.get("camera_id") && !urlParams.get("reviewed") && !urlParams.get("start_date") && !urlParams.get("end_date") && !urlParams.get("source_type")) {
        try {
          initialFilters = JSON.parse(savedFilters);
        } catch {}
      }
      return initialFilters;
    }
    return {
      camera_id: "",
      reviewed: "",
      start_date: "",
      end_date: "",
      source_type: "all",
    };
  });

  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [clearingTest, setClearingTest] = useState(false);

  const isFilterActive = Boolean(
    filters.camera_id ||
    filters.reviewed ||
    filters.start_date ||
    filters.end_date ||
    (filters.source_type && filters.source_type !== "all")
  );

  function handleResetFilters() {
    const resetF = {
      camera_id: "",
      reviewed: "",
      start_date: "",
      end_date: "",
      source_type: "all",
    };
    setFilters(resetF);
    setPage(1);
    if (typeof window !== "undefined") {
      sessionStorage.removeItem("incidents_page");
      sessionStorage.removeItem("incidents_filters");
      window.history.replaceState(null, "", window.location.pathname);
    }
  }

  // ซิงก์ตำแหน่งหน้าและตัวกรองไปยัง sessionStorage และ URL Search Params
  useEffect(() => {
    if (typeof window !== "undefined") {
      sessionStorage.setItem("incidents_page", String(page));
      sessionStorage.setItem("incidents_filters", JSON.stringify(filters));
      
      const qs = new URLSearchParams();
      if (page > 1) qs.set("page", String(page));
      if (filters.camera_id) qs.set("camera_id", filters.camera_id);
      if (filters.reviewed) qs.set("reviewed", filters.reviewed);
      if (filters.start_date) qs.set("start_date", filters.start_date);
      if (filters.end_date) qs.set("end_date", filters.end_date);
      if (filters.source_type && filters.source_type !== "all") qs.set("source_type", filters.source_type);
      
      const newUrl = window.location.pathname + (qs.toString() ? `?${qs.toString()}` : "");
      window.history.replaceState(null, "", newUrl);
    }
  }, [page, filters]);

  async function loadData() {
    setLoading(true);
    try {
      const result = await api.incidents.list({
        page,
        limit: 20,
        camera_id: filters.camera_id || undefined,
        reviewed: filters.reviewed === "" ? undefined : filters.reviewed === "true",
        start_date: filters.start_date || undefined,
        end_date: filters.end_date || undefined,
        source_type: filters.source_type === "all" ? undefined : filters.source_type,
      });
      setIncidents(result.items);
      setTotal(result.total);
      setTotalPages(result.pages);
    } catch (err) {
      console.error("Failed to load incidents:", err);
    } finally {
      setLoading(false);
    }
  }

  async function handleDeleteIncident(id: string) {
    if (!confirm(language === "th" ? "ต้องการลบประวัติเหตุการณ์นี้ และไฟล์หลักฐานที่เกี่ยวข้องออกจากระบบใช่หรือไม่?" : "Delete this incident and its media files?")) return;
    setDeletingId(id);
    try {
      await api.incidents.delete(id);
      await loadData();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : (language === "th" ? "ลบไม่สำเร็จ" : "Failed to delete incident"));
    } finally {
      setDeletingId(null);
    }
  }

  async function handleClearTestIncidents() {
    if (!confirm(language === "th" ? "ต้องการล้างประวัติการตรวจจับจากการทดสอบ (Test Lab) ทั้งหมดใช่หรือไม่? ข้อมูลของกล้องจริงจะไม่ได้รับผลกระทบ" : "Clear all test incidents? Real camera incidents will not be affected.")) return;
    setClearingTest(true);
    try {
      const res = await api.incidents.clearTest();
      alert(language === "th" ? `ล้างประวัติการทดสอบเรียบร้อยแล้ว (${res.deleted_count || 0} รายการ)` : `Test history cleared (${res.deleted_count || 0} items)`);
      await loadData();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : (language === "th" ? "ล้างประวัติไม่สำเร็จ" : "Failed to clear test history"));
    } finally {
      setClearingTest(false);
    }
  }

  useEffect(() => {
    async function loadCameras() {
      try {
        const cams = await api.cameras.list();
        setCameras(cams);
      } catch (err) {
        console.error("Failed to load cameras:", err);
      }
    }
    loadCameras();
  }, []);

  useEffect(() => {
    loadData();
  }, [page, filters]);

  const [exporting, setExporting] = useState(false);

  async function exportToCsv() {
    setExporting(true);
    try {
      // ดึงข้อมูลทั้งหมดที่ตรงกับตัวกรองปัจจุบัน (สูงสุด 1000 รายการ)
      const data = await api.incidents.list({
        page: 1,
        limit: 1000,
        camera_id: filters.camera_id || undefined,
        reviewed: filters.reviewed === "" ? undefined : filters.reviewed === "true",
        start_date: filters.start_date || undefined,
        end_date: filters.end_date || undefined,
        source_type: filters.source_type === "all" ? undefined : filters.source_type,
      });

      const items = data.items || [];
      if (items.length === 0) {
        alert(language === "th" ? "ไม่พบข้อมูลเหตุการณ์สำหรับส่งออก" : "No incident records found for export");
        return;
      }

      // Headers
      const headers = language === "th"
        ? [
            "รหัสเหตุการณ์ (Incident ID)",
            "วัน-เวลา (Timestamp)",
            "ชื่อกล้อง (Camera)",
            "ตำแหน่งติดตั้ง (Location)",
            "ความเชื่อมั่น AI (Confidence %)",
            "โมเดล AI (Model Used)",
            "สถานะตรวจสอบ (Review Status)",
            "ผู้ตรวจสอบ (Reviewed By)",
            "บันทึกเพิ่มเติม (Note)",
            "ส่งการแจ้งเตือน (Alert Sent)",
            "Track IDs"
          ]
        : [
            "Incident ID",
            "Timestamp",
            "Camera",
            "Location",
            "AI Confidence (%)",
            "Model Used",
            "Review Status",
            "Reviewed By",
            "Audit Note",
            "Alert Sent",
            "Track IDs"
          ];

      const csvRows = [headers.join(",")];

      for (const item of items) {
        const row = [
          `"${item.id}"`,
          `"${new Date(item.timestamp).toLocaleString(language === "th" ? "th-TH" : "en-US")}"`,
          `"${(item.camera_name || "").replace(/"/g, '""')}"`,
          `"${(item.location || "").replace(/"/g, '""')}"`,
          `"${(item.confidence * 100).toFixed(1)}%"`,
          `"${(item.model_used || "").replace(/"/g, '""')}"`,
          `"${item.reviewed ? (language === "th" ? "ตรวจสอบแล้ว" : "Reviewed") : (language === "th" ? "ยังไม่ตรวจสอบ" : "Unreviewed")}"`,
          `"${(item.reviewed_by || "-").replace(/"/g, '""')}"`,
          `"${(item.review_note || "-").replace(/"/g, '""')}"`,
          `"${item.alert_sent ? (language === "th" ? "ส่งแล้ว" : "Sent") : (language === "th" ? "ยังไม่ส่ง" : "Not Sent")}"`,
          `"${(item.track_ids || []).join(";")}"`
        ];
        csvRows.push(row.join(","));
      }

      // Add UTF-8 BOM so Excel opens Thai text properly
      const csvString = "\uFEFF" + csvRows.join("\r\n");
      const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const fileName = `fight_incidents_export_${new Date().toISOString().slice(0, 10)}.csv`;
      link.setAttribute("href", url);
      link.setAttribute("download", fileName);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Export CSV failed:", err);
      alert(language === "th" ? "เกิดข้อผิดพลาดในการส่งออกไฟล์ CSV" : "Failed to export CSV file");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-red-500" />
            <span>{language === "th" ? "ประวัติและบันทึกการตรวจพบเหตุการณ์ทั้งหมด" : "Fight Incident Logs & History"}</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono">INCIDENT LOGS & AUDIT TRAIL</p>
        </div>

        <button
          onClick={exportToCsv}
          disabled={exporting || total === 0}
          className="inline-flex items-center gap-2 px-4 py-2 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700 text-slate-700 dark:text-zinc-200 rounded-xl text-xs font-semibold shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer self-start sm:self-auto"
          title={language === "th" ? "ดาวน์โหลดประวัติเหตุการณ์เป็นไฟล์ CSV" : "Download incidents history as CSV"}
        >
          {exporting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-red-500" />
              <span>{language === "th" ? "กำลังส่งออก CSV..." : "Exporting CSV..."}</span>
            </>
          ) : (
            <>
              <Download className="w-4 h-4 text-emerald-500" />
              <span>{language === "th" ? "ส่งออกข้อมูล (Export CSV)" : "Export CSV"}</span>
            </>
          )}
        </button>
      </div>

      {/* Source Type Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-100/80 dark:bg-zinc-900 p-1.5 rounded-2xl border border-slate-200 dark:border-zinc-800">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "all", label: language === "th" ? "ทั้งหมด" : "All Incidents", icon: ClipboardList },
            { id: "camera", label: language === "th" ? "กล้องวงจรปิดจริง (Live CCTV)" : "Live CCTV Cameras", icon: Video },
            { id: "test", label: language === "th" ? "การทดสอบ (Test Lab)" : "Test Lab Videos", icon: FlaskConical },
          ].map(tab => {
            const TabIcon = tab.icon;
            const isActive = (filters.source_type || "all") === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setFilters(f => ({ ...f, source_type: tab.id }));
                  setPage(1);
                }}
                className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? "bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-sm border border-slate-200/90 dark:border-zinc-700"
                    : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <TabIcon className={`w-3.5 h-3.5 ${isActive ? "text-red-500" : ""}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {(filters.source_type === "test" || filters.source_type === "all") && (
          <button
            onClick={handleClearTestIncidents}
            disabled={clearingTest || loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-900/50 border border-red-200 dark:border-red-800/40 rounded-xl transition-all font-medium disabled:opacity-50 cursor-pointer"
            title={language === "th" ? "ล้างข้อมูลการทดสอบทั้งหมดออกจากฐานข้อมูล" : "Clear all test incident logs from the database"}
          >
            {clearingTest ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
            <span>{language === "th" ? "ล้างประวัติการทดสอบ (Clear Test)" : "Clear Test History"}</span>
          </button>
        )}
      </div>

      {/* Filter Bar */}
      <div className="bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-4 sm:p-5 space-y-4 shadow-sm shadow-slate-200/50 dark:shadow-none">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800/80 pb-3">
          <div className="flex items-center gap-2 text-xs font-mono font-bold text-slate-700 dark:text-zinc-300 uppercase">
            <Filter className="w-4 h-4 text-red-600 dark:text-red-400" />
            <span>{language === "th" ? "กรองรายการ (Filter Parameters)" : "Filter Parameters"}</span>
          </div>
          {isFilterActive && (
            <button
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 text-xs text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-600/30 px-2.5 py-1 rounded-lg transition-colors font-medium cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{language === "th" ? "ล้างตัวกรอง (Reset)" : "Reset Filters"}</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Filter 1: Camera */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-slate-600 dark:text-zinc-400 flex items-center gap-1.5">
              <Video className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 shrink-0" />
              <span>{language === "th" ? "กล้อง CCTV (Camera)" : "CCTV Camera"}</span>
            </label>
            <select
              value={filters.camera_id}
              onChange={e => { setFilters(f => ({ ...f, camera_id: e.target.value })); setPage(1); }}
              className="w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-500/50 hover:border-slate-300 dark:hover:border-zinc-700 transition-colors"
            >
              <option value="">{language === "th" ? "ทั้งหมด (All Cameras)" : "All Cameras"}</option>
              {cameras.map(c => <option key={c.id} value={c.id}>{localizeEntityText(c.name, language)}</option>)}
            </select>
          </div>

          {/* Filter 2: Review Status */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-slate-600 dark:text-zinc-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 shrink-0" />
              <span>{language === "th" ? "สถานะการตรวจสอบ (Status)" : "Review Status"}</span>
            </label>
            <select
              value={filters.reviewed}
              onChange={e => { setFilters(f => ({ ...f, reviewed: e.target.value })); setPage(1); }}
              className="w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-500/50 hover:border-slate-300 dark:hover:border-zinc-700 transition-colors"
            >
              <option value="">{language === "th" ? "ทั้งหมด (All Status)" : "All Statuses"}</option>
              <option value="false">{language === "th" ? "รอการตรวจสอบ (Unreviewed)" : "Pending Review"}</option>
              <option value="true">{language === "th" ? "ตรวจสอบแล้ว (Reviewed)" : "Reviewed"}</option>
            </select>
          </div>

          {/* Filter 3: Start Date */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-slate-600 dark:text-zinc-400 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 shrink-0" />
              <span>{language === "th" ? "ตั้งแต่วันที่ (From Date)" : "From Date"}</span>
            </label>
            <input
              type="date"
              value={filters.start_date}
              onChange={e => { setFilters(f => ({ ...f, start_date: e.target.value })); setPage(1); }}
              className="w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-white [color-scheme:light] dark:[color-scheme:dark] rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-500/50 hover:border-slate-300 dark:hover:border-zinc-700 transition-colors"
            />
          </div>

          {/* Filter 4: End Date */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-slate-600 dark:text-zinc-400 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 shrink-0" />
              <span>{language === "th" ? "ถึงวันที่ (To Date)" : "To Date"}</span>
            </label>
            <input
              type="date"
              value={filters.end_date}
              onChange={e => { setFilters(f => ({ ...f, end_date: e.target.value })); setPage(1); }}
              className="w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-white [color-scheme:light] dark:[color-scheme:dark] rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-500/50 hover:border-slate-300 dark:hover:border-zinc-700 transition-colors"
            />
          </div>
        </div>

        {/* Filter Summary Footer */}
        <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-zinc-800/80 text-[11px] font-mono text-slate-500 dark:text-zinc-400">
          <div className="flex items-center gap-2">
            <span>{language === "th" ? "พบข้อมูลที่ตรงตามเงื่อนไข:" : "Matching Records:"}</span>
            <span className="font-bold text-slate-900 dark:text-white font-mono bg-slate-100 dark:bg-zinc-900 px-2 py-0.5 rounded border border-slate-200 dark:border-zinc-800">
              {language === "th" ? `${total} รายการ` : `${total} records`}
            </span>
          </div>
          {isFilterActive && (
            <span className="text-amber-600 dark:text-amber-400 font-medium">{language === "th" ? "กำลังใช้งานเงื่อนไขตัวกรอง" : "Filters Active"}</span>
          )}
        </div>
      </div>

      {/* Table Section */}
      <div className="bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-sm shadow-slate-200/50 dark:shadow-none">
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-600 dark:text-zinc-400 font-mono animate-pulse">
            {language === "th" ? "กำลังโหลดรายการเหตุการณ์..." : "Loading incident records..."}
          </div>
        ) : incidents.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-600 dark:text-zinc-400 font-mono">
            {language === "th" ? "ไม่พบข้อมูลการตรวจจับตามเงื่อนไขที่เลือก" : "No incident detections match the selected filters"}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-100/90 dark:bg-zinc-900 border-b border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 font-mono uppercase text-[10px] font-semibold">
                <tr>
                  <th className="px-4 py-3">{language === "th" ? "ภาพย่อ" : "Snapshot"}</th>
                  <th className="px-4 py-3">{language === "th" ? "วันและเวลา" : "Timestamp"}</th>
                  <th className="px-4 py-3">{language === "th" ? "กล้อง / แหล่งที่มา" : "Camera / Source"}</th>
                  <th className="px-4 py-3 text-center">{language === "th" ? "ค่าความมั่นใจ" : "Confidence"}</th>
                  <th className="px-4 py-3 text-center">{language === "th" ? "สถานะ" : "Status"}</th>
                  <th className="px-4 py-3 text-center">Email Alert</th>
                  <th className="px-4 py-3 text-right">{language === "th" ? "การจัดการ" : "Actions"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-zinc-800/80">
                {incidents.map(inc => (
                  <tr key={inc.id} className="hover:bg-slate-50 dark:hover:bg-zinc-900/60 transition-colors">
                    <td className="px-4 py-3">
                      <div className="w-14 h-9 rounded-lg bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 flex items-center justify-center text-slate-400 dark:text-zinc-500 overflow-hidden relative">
                        <Video className="w-4 h-4 shrink-0 text-slate-500 dark:text-zinc-400" />
                        {inc.thumbnail_path && (
                          <img
                            src={inc.thumbnail_path.startsWith("http") || inc.thumbnail_path.startsWith("/images/") ? inc.thumbnail_path : withAuthToken(`${getApiBaseUrl()}/${inc.thumbnail_path}`)}
                            alt="Incident thumbnail"
                            className="absolute inset-0 w-full h-full object-cover"
                            onError={(e) => {
                              e.currentTarget.style.display = "none";
                            }}
                          />
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-800 dark:text-zinc-300 font-mono whitespace-nowrap">
                      {new Date(inc.timestamp).toLocaleString(language === "th" ? "th-TH" : "en-US")}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-slate-900 dark:text-white font-medium">{localizeEntityText(inc.camera_name, language)}</span>
                        {inc.source_type === "test" ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                            <FlaskConical className="w-2.5 h-2.5" />
                            {language === "th" ? "ห้องทดสอบ" : "Test Lab"}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                            <Video className="w-2.5 h-2.5" />
                            {language === "th" ? "กล้องจริง" : "CCTV"}
                          </span>
                        )}
                      </div>
                      <div className="text-slate-600 dark:text-zinc-400 text-[11px] mt-0.5">{localizeEntityText(inc.location, language)}</div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`font-mono font-bold text-sm ${inc.confidence > 0.8 ? "text-red-700 dark:text-red-400" : "text-amber-700 dark:text-amber-400"}`}>
                        {(inc.confidence * 100).toFixed(1)}%
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium ${
                        inc.reviewed
                          ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-600/40"
                          : "bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-600/40"
                      }`}>
                        {inc.reviewed ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                        <span>{inc.reviewed ? (language === "th" ? "ตรวจสอบแล้ว" : "Reviewed") : (language === "th" ? "รอตรวจสอบ" : "Pending")}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center text-slate-500 dark:text-zinc-400">
                      {inc.alert_sent ? (
                        <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 dark:text-emerald-400 font-mono font-bold">
                          <MailCheck className="w-3 h-3" /> {language === "th" ? "ส่งแล้ว" : "Sent"}
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-500 dark:text-zinc-400 font-mono">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={`/incidents/${inc.id}`}
                          className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 font-medium text-xs transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{language === "th" ? "รายละเอียด" : "Details"}</span>
                        </Link>
                        <button
                          onClick={() => handleDeleteIncident(inc.id)}
                          disabled={deletingId === inc.id}
                          className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors cursor-pointer"
                          title={language === "th" ? "ลบเหตุการณ์นี้" : "Delete incident"}
                        >
                          {deletingId === inc.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-red-500" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1}
            className="flex items-center gap-1 px-3 py-1.5 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 rounded-xl text-xs disabled:opacity-30 hover:bg-slate-100 dark:hover:bg-zinc-800 hover:text-slate-900 dark:hover:text-white transition-all font-mono shadow-sm"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>{language === "th" ? "ก่อนหน้า" : "Previous"}</span>
          </button>
          <span className="text-slate-700 dark:text-zinc-300 text-xs font-mono font-medium">
            {language === "th" ? `หน้า ${page} / ${totalPages}` : `Page ${page} / ${totalPages}`}
          </span>
          <button
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="flex items-center gap-1 px-3 py-1.5 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 rounded-xl text-xs disabled:opacity-30 hover:bg-slate-100 dark:hover:bg-zinc-800 hover:text-slate-900 dark:hover:text-white transition-all font-mono shadow-sm"
          >
            <span>{language === "th" ? "ถัดไป" : "Next"}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
