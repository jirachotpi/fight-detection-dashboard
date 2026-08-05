"use client";

import { useState, useEffect, useCallback } from "react";
import { api } from "@/lib/api";
import type { Camera, Incident, Stats, WSEvent } from "@/types";
import { useWebSocket } from "@/lib/useWebSocket";
import Link from "next/link";
import {
  Video,
  AlertOctagon,
  Activity,
  Clock,
  Plus,
  ChevronRight,
  ShieldAlert,
  Sliders,
  Radio,
  CheckCircle2
} from "lucide-react";

export default function DashboardPage() {
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [recentIncidents, setRecentIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);

  async function loadData() {
    try {
      const [cams, s, inc] = await Promise.all([
        api.cameras.list(),
        api.incidents.stats(),
        api.incidents.list({ limit: 10 }),
      ]);
      setCameras(cams);
      setStats(s);
      setRecentIncidents(inc.items);
    } catch (err) {
      console.error("Failed to load dashboard data:", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  // Poll every 30s
  useEffect(() => {
    const t = setInterval(loadData, 30000);
    return () => clearInterval(t);
  }, []);

  const handleWsEvent = useCallback((event: WSEvent) => {
    if (event.type === "fight_detected") {
      setStats(prev => prev ? { ...prev, today_incidents: prev.today_incidents + 1 } : null);
      loadData();
    } else if (event.type === "camera_status") {
      setCameras(prev => prev.map(c =>
        c.id === event.camera_id ? { ...c, status: event.status } : c
      ));
    }
  }, []);

  useWebSocket(handleWsEvent);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex items-center gap-3 text-slate-400 text-sm font-mono animate-pulse">
          <Activity className="w-5 h-5 text-red-500 animate-spin" />
          <span>กำลังเชื่อมต่อฐานข้อมูลศูนย์ปฏิบัติการ...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <Radio className="w-5 h-5 text-red-500 animate-pulse" />
            <span>ศูนย์ควบคุมระบบเฝ้าระวังแบบเรียลไทม์</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1 font-mono">SOC LIVE OPERATIONS & MONITORING</p>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "เหตุการณ์วันนี้", value: stats?.today_incidents ?? 0, icon: AlertOctagon, color: "text-red-400", border: "border-red-500/30", bg: "bg-red-950/20" },
          { label: "รอการตรวจสอบ", value: stats?.unreviewed_incidents ?? 0, icon: Clock, color: "text-amber-400", border: "border-amber-500/30", bg: "bg-amber-950/20" },
          { label: "สถานะกล้องออนไลน์", value: `${stats?.cameras_online ?? 0}/${stats?.cameras_total ?? 0}`, icon: Video, color: "text-emerald-400", border: "border-emerald-500/30", bg: "bg-emerald-950/20" },
          { label: "เหตุการณ์สะสมทั้งหมด", value: stats?.total_incidents ?? 0, icon: ShieldAlert, color: "text-blue-400", border: "border-blue-500/30", bg: "bg-blue-950/20" },
        ].map(s => {
          const Icon = s.icon;
          return (
            <div key={s.label} className={`bg-slate-900/60 backdrop-blur-xl border ${s.border} rounded-2xl p-4 shadow-lg flex items-center justify-between`}>
              <div>
                <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider">{s.label}</div>
                <div className={`text-2xl font-bold font-mono mt-1 ${s.color}`}>{s.value}</div>
              </div>
              <div className={`w-11 h-11 rounded-xl ${s.bg} border ${s.border} flex items-center justify-center ${s.color}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Camera Grid Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-slate-200 uppercase tracking-wider">กล้อง CCTV ในระบบ</h2>
            <span className="text-[11px] font-mono text-slate-500">({cameras.length} UNITS)</span>
          </div>
          <Link href="/cameras" className="text-xs text-red-400 hover:text-red-300 font-medium flex items-center gap-1 transition-colors">
            <span>จัดการกล้องทั้งหมด</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {cameras.length === 0 ? (
          <div className="bg-slate-900/40 border border-slate-800 border-dashed rounded-2xl p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-950 border border-slate-800 text-slate-600 mx-auto flex items-center justify-center">
              <Video className="w-6 h-6" />
            </div>
            <p className="text-sm text-slate-400">ยังไม่มีการลงทะเบียนกล้อง CCTV ในระบบ</p>
            <Link href="/cameras" className="inline-flex items-center gap-2 text-xs text-red-400 hover:text-red-300 font-medium border border-red-500/30 bg-red-950/20 px-4 py-2 rounded-xl">
              <Plus className="w-4 h-4" />
              <span>เพิ่มกล้องแรก</span>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {cameras.map(camera => (
              <CameraCard key={camera.id} camera={camera} />
            ))}
            <Link
              href="/cameras"
              className="border border-dashed border-slate-800 hover:border-slate-700 bg-slate-900/20 hover:bg-slate-900/40 rounded-2xl p-6 flex flex-col items-center justify-center text-slate-500 hover:text-slate-300 transition-all group min-h-[180px]"
            >
              <div className="w-10 h-10 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center group-hover:border-slate-700 transition-colors mb-2">
                <Plus className="w-5 h-5" />
              </div>
              <span className="text-xs font-medium">เพิ่มกล้องใหม่</span>
            </Link>
          </div>
        )}
      </div>

      {/* Incidents Table Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-200 uppercase tracking-wider">บันทึกการตรวจพบเหตุการณ์ล่าสุด</h2>
          <Link href="/incidents" className="text-xs text-red-400 hover:text-red-300 font-medium flex items-center gap-1 transition-colors">
            <span>ดูประวัติทั้งหมด</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {recentIncidents.length === 0 ? (
          <div className="bg-slate-900/40 border border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-500 font-mono">
            ไม่พบเหตุการณ์ทะเลาะวิวาทในช่วงเวลานี้
          </div>
        ) : (
          <div className="bg-slate-900/60 backdrop-blur-xl border border-slate-800/80 rounded-2xl overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-950/80 border-b border-slate-800 text-slate-400 font-mono uppercase text-[10px]">
                  <tr>
                    <th className="px-4 py-3">วันและเวลา</th>
                    <th className="px-4 py-3">กล้องและสถานที่</th>
                    <th className="px-4 py-3 text-center">ค่าความมั่นใจ (Confidence)</th>
                    <th className="px-4 py-3 text-center">สถานะการตรวจสอบ</th>
                    <th className="px-4 py-3 text-right">ดำเนินการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50">
                  {recentIncidents.map((inc, i) => (
                    <tr key={inc.id} className={`hover:bg-slate-800/40 transition-colors ${i === 0 ? "bg-red-950/10" : ""}`}>
                      <td className="px-4 py-3 text-slate-300 font-mono whitespace-nowrap">
                        {new Date(inc.timestamp).toLocaleString("th-TH")}
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-slate-100 font-medium">{inc.camera_name}</div>
                        <div className="text-slate-500 text-[11px]">{inc.location}</div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`font-mono font-bold ${inc.confidence > 0.8 ? "text-red-400" : "text-amber-400"}`}>
                          {(inc.confidence * 100).toFixed(1)}%
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-medium ${
                          inc.reviewed
                            ? "bg-emerald-950/50 text-emerald-400 border border-emerald-500/30"
                            : "bg-amber-950/50 text-amber-400 border border-amber-500/30"
                        }`}>
                          {inc.reviewed ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                          <span>{inc.reviewed ? "ตรวจสอบแล้ว" : "รอตรวจสอบ"}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link href={`/incidents/${inc.id}`} className="text-red-400 hover:text-red-300 font-medium text-xs">
                          ดูรายละเอียด →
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
    </div>
  );
}

function CameraCard({ camera }: { camera: Camera }) {
  const isOnline = camera.status === "online";
  const isError = camera.status === "error";

  return (
    <div className={`bg-slate-900/60 backdrop-blur-xl border rounded-2xl p-4 transition-all flex flex-col justify-between ${
      isError ? "border-red-500/60 bg-red-950/20 shadow-lg shadow-red-950/30" :
      isOnline ? "border-slate-800 hover:border-emerald-500/40" :
      "border-slate-800/80 opacity-75"
    }`}>
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-md bg-slate-950 text-slate-400 border border-slate-800">
            {camera.source_type}
          </span>
          <span className={`inline-flex items-center gap-1.5 text-[10px] font-mono px-2 py-0.5 rounded-full ${
            isOnline ? "bg-emerald-950/60 text-emerald-400 border border-emerald-500/30" :
            isError ? "bg-red-950/60 text-red-400 border border-red-500/30 animate-pulse" :
            "bg-slate-950 text-slate-500 border border-slate-800"
          }`}>
            <span className={`w-1.5 h-1.5 rounded-full ${
              isOnline ? "bg-emerald-400 shadow-sm shadow-emerald-400" :
              isError ? "bg-red-500 shadow-sm shadow-red-500" :
              "bg-slate-600"
            }`} />
            <span>{camera.status.toUpperCase()}</span>
          </span>
        </div>

        {/* Video Preview Frame Placeholder */}
        <div className={`rounded-xl aspect-video flex items-center justify-center mb-3 relative overflow-hidden border ${
          isError ? "bg-red-950/40 border-red-500/40" : "bg-slate-950 border-slate-800/80"
        }`}>
          {isError ? (
            <div className="text-center space-y-1">
              <ShieldAlert className="w-8 h-8 text-red-500 mx-auto animate-bounce" />
              <div className="text-red-400 text-xs font-bold tracking-wider">FIGHT DETECTED</div>
            </div>
          ) : isOnline ? (
            <div className="text-center space-y-1 text-slate-600">
              <Video className="w-7 h-7 mx-auto" />
              <div className="text-[10px] font-mono tracking-widest text-slate-500">LIVE FEED Active</div>
            </div>
          ) : (
            <div className="text-slate-700 text-xs font-mono">SIGNAL OFFLINE</div>
          )}
        </div>

        <div className="space-y-0.5">
          <div className="text-slate-100 font-medium text-xs truncate">{camera.name}</div>
          {camera.location && (
            <div className="text-slate-400 text-[11px] truncate">{camera.location}</div>
          )}
        </div>
      </div>

      <div className="mt-3 pt-2 border-t border-slate-800/60 flex items-center justify-between text-[10px] font-mono text-slate-500">
        <span>THRESHOLD</span>
        <span className="text-slate-300 font-bold">{(camera.threshold * 100).toFixed(0)}%</span>
      </div>
    </div>
  );
}
