"use client";

import { useState, useEffect } from "react";
import { api } from "@/lib/api";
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
  MailCheck
} from "lucide-react";

export default function IncidentsPage() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    camera_id: "",
    reviewed: "",
    start_date: "",
    end_date: "",
  });

  async function loadData() {
    setLoading(true);
    try {
      const [result, cams] = await Promise.all([
        api.incidents.list({
          page,
          limit: 20,
          camera_id: filters.camera_id || undefined,
          reviewed: filters.reviewed === "" ? undefined : filters.reviewed === "true",
          start_date: filters.start_date || undefined,
          end_date: filters.end_date || undefined,
        }),
        api.cameras.list(),
      ]);
      setIncidents(result.items);
      setTotal(result.total);
      setTotalPages(result.pages);
      setCameras(cams);
    } catch (err) {
      console.error("Failed to load incidents:", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [page, filters]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
          <ClipboardList className="w-5 h-5 text-red-500" />
          <span>ประวัติและบันทึกการตรวจพบเหตุการณ์ทั้งหมด</span>
        </h1>
        <p className="text-xs text-slate-400 mt-1 font-mono">INCIDENT LOGS & AUDIT TRAIL</p>
      </div>

      {/* Filter Bar */}
      <div className="bg-slate-900/60 backdrop-blur-xl border border-slate-800 rounded-2xl p-4 space-y-3 shadow-lg">
        <div className="flex items-center gap-2 text-xs font-mono text-slate-400 uppercase">
          <Filter className="w-3.5 h-3.5" />
          <span>กรองรายการ (Filter Parameters)</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <select
              value={filters.camera_id}
              onChange={e => { setFilters(f => ({ ...f, camera_id: e.target.value })); setPage(1); }}
              className="w-full bg-slate-950 border border-slate-800 text-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-500/50"
            >
              <option value="">กล้องทั้งหมด (All Cameras)</option>
              {cameras.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>

          <div>
            <select
              value={filters.reviewed}
              onChange={e => { setFilters(f => ({ ...f, reviewed: e.target.value })); setPage(1); }}
              className="w-full bg-slate-950 border border-slate-800 text-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-500/50"
            >
              <option value="">สถานะทั้งหมด (All Status)</option>
              <option value="false">รอการตรวจสอบ (Unreviewed)</option>
              <option value="true">ตรวจสอบแล้ว (Reviewed)</option>
            </select>
          </div>

          <div>
            <input
              type="date"
              value={filters.start_date}
              onChange={e => { setFilters(f => ({ ...f, start_date: e.target.value })); setPage(1); }}
              className="w-full bg-slate-950 border border-slate-800 text-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-500/50"
            />
          </div>

          <div>
            <input
              type="date"
              value={filters.end_date}
              onChange={e => { setFilters(f => ({ ...f, end_date: e.target.value })); setPage(1); }}
              className="w-full bg-slate-950 border border-slate-800 text-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-500/50"
            />
          </div>
        </div>

        <div className="text-[11px] font-mono text-slate-500">
          พบข้อมูลทั้งหมด {total} รายการ
        </div>
      </div>

      {/* Table Section */}
      <div className="bg-slate-900/60 backdrop-blur-xl border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-400 font-mono animate-pulse">
            ⏳ กำลังโหลดรายการเหตุการณ์...
          </div>
        ) : incidents.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-500 font-mono">
            ไม่พบข้อมูลการตรวจจับตามเงื่อนไขที่เลือก
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-950/80 border-b border-slate-800 text-slate-400 font-mono uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-3">ภาพย่อ</th>
                  <th className="px-4 py-3">วันและเวลา</th>
                  <th className="px-4 py-3">กล้อง / สถานที่</th>
                  <th className="px-4 py-3 text-center">ค่าความมั่นใจ</th>
                  <th className="px-4 py-3 text-center">สถานะ</th>
                  <th className="px-4 py-3 text-center">Email Alert</th>
                  <th className="px-4 py-3 text-right">การจัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {incidents.map(inc => (
                  <tr key={inc.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="px-4 py-3">
                      <div className="w-14 h-9 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-center text-slate-600 overflow-hidden">
                        {inc.thumbnail_path ? (
                          <img
                            src={`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}/${inc.thumbnail_path}`}
                            alt="Incident thumbnail"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Video className="w-4 h-4" />
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-300 font-mono whitespace-nowrap">
                      {new Date(inc.timestamp).toLocaleString("th-TH")}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-slate-100 font-medium">{inc.camera_name}</div>
                      <div className="text-slate-500 text-[11px]">{inc.location}</div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`font-mono font-bold text-sm ${inc.confidence > 0.8 ? "text-red-400" : "text-amber-400"}`}>
                        {(inc.confidence * 100).toFixed(1)}%
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium ${
                        inc.reviewed
                          ? "bg-emerald-950/50 text-emerald-400 border border-emerald-500/30"
                          : "bg-amber-950/50 text-amber-400 border border-amber-500/30"
                      }`}>
                        {inc.reviewed ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                        <span>{inc.reviewed ? "ตรวจสอบแล้ว" : "รอตรวจสอบ"}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center text-slate-400">
                      {inc.alert_sent ? (
                        <span className="inline-flex items-center gap-1 text-[10px] text-emerald-400 font-mono">
                          <MailCheck className="w-3 h-3" /> ส่งแล้ว
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-600 font-mono">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/incidents/${inc.id}`}
                        className="inline-flex items-center gap-1 text-red-400 hover:text-red-300 font-medium text-xs transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>รายละเอียด</span>
                      </Link>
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
            className="flex items-center gap-1 px-3 py-1.5 bg-slate-900 border border-slate-800 text-slate-400 rounded-xl text-xs disabled:opacity-30 hover:bg-slate-800 hover:text-slate-200 transition-all font-mono"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>ก่อนหน้า</span>
          </button>
          <span className="text-slate-400 text-xs font-mono">
            หน้า {page} / {totalPages}
          </span>
          <button
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="flex items-center gap-1 px-3 py-1.5 bg-slate-900 border border-slate-800 text-slate-400 rounded-xl text-xs disabled:opacity-30 hover:bg-slate-800 hover:text-slate-200 transition-all font-mono"
          >
            <span>ถัดไป</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
