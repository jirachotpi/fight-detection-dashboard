"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { clearToken } from "@/lib/api";
import { useWebSocket } from "@/lib/useWebSocket";
import type { WSEvent } from "@/types";
import {
  ShieldAlert,
  LayoutDashboard,
  ClipboardList,
  Video,
  FlaskConical,
  Sliders,
  LogOut,
  Bell,
  User,
  AlertTriangle,
  ExternalLink,
  X,
  Activity
} from "lucide-react";

const NAV = [
  { href: "/",          label: "แดชบอร์ดสด",    icon: LayoutDashboard, roles: ["admin", "viewer"] },
  { href: "/incidents", label: "ประวัติเหตุการณ์", icon: ClipboardList,   roles: ["admin", "viewer"] },
  { href: "/cameras",   label: "จัดการกล้อง",   icon: Video,           roles: ["admin"] },
  { href: "/test",      label: "ทดสอบวิดีโอ",   icon: FlaskConical,    roles: ["admin", "viewer"] },
  { href: "/settings",  label: "ตั้งค่าระบบ",     icon: Sliders,         roles: ["admin"] },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<{ username: string; role: string } | null>(null);
  const [alerts, setAlerts] = useState<Array<{ id: number; camera_name: string; confidence: number; incident_id: string; timestamp: string }>>([]);
  const [unread, setUnread] = useState(0);
  const [currentTime, setCurrentTime] = useState("");

  useEffect(() => {
    const stored = localStorage.getItem("user");
    if (!stored) {
      router.push("/login");
      return;
    }
    setUser(JSON.parse(stored));
  }, [router]);

  // Live Clock
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(now.toLocaleTimeString("th-TH", { hour12: false }) + " THA");
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleWsEvent = useCallback((event: WSEvent) => {
    if (event.type === "fight_detected") {
      const alert = {
        id: Date.now(),
        camera_name: event.camera_name,
        confidence: event.confidence,
        incident_id: event.incident_id,
        timestamp: new Date(event.timestamp).toLocaleTimeString("th-TH", { hour12: false })
      };
      setAlerts(prev => [alert, ...prev.slice(0, 4)]);
      setUnread(u => u + 1);

      try {
        new Audio("/alert.mp3").play().catch(() => {});
      } catch {}

      setTimeout(() => {
        setAlerts(prev => prev.filter(a => a.id !== alert.id));
      }, 30000);
    }
  }, []);

  useWebSocket(handleWsEvent);

  function logout() {
    clearToken();
    router.push("/login");
  }

  function dismissAlert(id: number) {
    setAlerts(prev => prev.filter(a => a.id !== id));
  }

  const filteredNav = NAV.filter(n => user && n.roles.includes(user.role));

  return (
    <div className="flex h-screen bg-slate-950 text-slate-100 overflow-hidden font-sans">
      {/* Sidebar */}
      <aside className="w-60 bg-slate-900/80 border-r border-slate-800/80 flex flex-col shrink-0 backdrop-blur-xl z-20">
        {/* Brand Header */}
        <div className="p-4 border-b border-slate-800/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-950 border border-red-500/30 flex items-center justify-center text-red-500 shadow-md">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-sm text-slate-100 tracking-wide">FIGHT DETECTION</div>
              <div className="text-[10px] text-red-400 font-mono tracking-wider uppercase flex items-center gap-1">
                <Activity className="w-3 h-3 animate-pulse" /> SOC MONITORING
              </div>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          <div className="text-[10px] font-mono uppercase tracking-widest text-slate-500 px-3 mb-2">
            Main Operations
          </div>
          {filteredNav.map(item => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all group relative ${
                  isActive
                    ? "bg-gradient-to-r from-red-950/40 to-slate-900 text-red-400 border border-red-500/30 shadow-md"
                    : "text-slate-400 hover:bg-slate-800/50 hover:text-slate-200"
                }`}
              >
                <Icon className={`w-4 h-4 transition-transform group-hover:scale-110 ${isActive ? "text-red-400" : "text-slate-500"}`} />
                <span>{item.label}</span>
                {isActive && (
                  <span className="absolute right-2 w-1.5 h-1.5 rounded-full bg-red-500 shadow-sm shadow-red-500"></span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* User Info & Logout */}
        <div className="p-3 border-t border-slate-800/80 bg-slate-950/50">
          <div className="flex items-center gap-2.5 px-2 py-1.5 mb-2">
            <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-300">
              <User className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-medium text-slate-200 truncate">{user?.username}</div>
              <div className="text-[10px] text-slate-400 uppercase font-mono">{user?.role}</div>
            </div>
          </div>
          <button
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs text-slate-400 hover:text-red-400 hover:bg-slate-900 border border-slate-800/60 rounded-xl transition-all"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>ออกจากระบบ</span>
          </button>
        </div>
      </aside>

      {/* Main Container */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Navbar */}
        <header className="h-14 bg-slate-900/60 border-b border-slate-800/80 flex items-center justify-between px-6 shrink-0 backdrop-blur-md z-10">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-slate-950 border border-slate-800 text-[11px] font-mono text-slate-400">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              SYSTEM LIVE
            </div>
            <div className="text-xs font-mono text-slate-400 hidden sm:block">
              {currentTime}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setUnread(0)}
              className="relative p-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-400 hover:text-slate-200 transition-all"
              title="การแจ้งเตือน"
            >
              <Bell className="w-4 h-4" />
              {unread > 0 && (
                <span className="absolute -top-1 -right-1 bg-red-600 text-white text-[10px] font-mono w-4 h-4 rounded-full flex items-center justify-center animate-pulse">
                  {unread}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Dynamic Page Content */}
        <main className="flex-1 overflow-auto p-6 bg-slate-950 bg-[radial-gradient(ellipse_60%_50%_at_50%_0%,rgba(30,41,59,0.3),rgba(255,255,255,0))]">
          {children}
        </main>
      </div>

      {/* Alert Banner Container (Crimson SOC Banners) */}
      <div className="fixed top-16 right-6 z-50 space-y-3 max-w-sm">
        {alerts.map(alert => (
          <div
            key={alert.id}
            className="bg-slate-900/90 backdrop-blur-xl border border-red-500/50 rounded-2xl p-4 shadow-2xl shadow-red-950/60 animate-in slide-in-from-right duration-300 relative overflow-hidden"
          >
            <div className="absolute top-0 left-0 bottom-0 w-1.5 bg-red-600"></div>

            <div className="flex items-start justify-between gap-2 pl-2">
              <div className="flex items-center gap-2 text-red-400 font-bold text-xs">
                <AlertTriangle className="w-4 h-4 animate-bounce" />
                <span>ตรวจพบการทะเลาะวิวาท!</span>
              </div>
              <button
                onClick={() => dismissAlert(alert.id)}
                className="text-slate-500 hover:text-slate-300 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="mt-2 pl-2 space-y-1 text-xs">
              <div className="text-slate-200 font-medium">{alert.camera_name}</div>
              <div className="flex items-center justify-between text-slate-400 font-mono text-[11px]">
                <span>CONFIDENCE</span>
                <span className="text-red-400 font-bold">{(alert.confidence * 100).toFixed(1)}%</span>
              </div>
              <div className="text-[10px] text-slate-500 font-mono">{alert.timestamp}</div>
            </div>

            <div className="mt-3 pl-2">
              <Link
                href={`/incidents/${alert.incident_id}`}
                className="inline-flex items-center gap-1.5 text-xs text-red-400 hover:text-red-300 font-medium transition-colors"
              >
                <span>ดูรายละเอียดเหตุการณ์</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
