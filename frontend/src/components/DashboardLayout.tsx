"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { clearToken } from "@/lib/api";
import { useWebSocket } from "@/lib/useWebSocket";
import type { WSEvent } from "@/types";
import { useTheme } from "@/components/ThemeProvider";
import { useLanguage } from "@/components/LanguageProvider";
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
  Activity,
  Sun,
  Moon,
  Volume2,
  VolumeX,
  Languages,
  Search
} from "lucide-react";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const { language, toggleLanguage, t } = useLanguage();
  const [user, setUser] = useState<{ username: string; role: string } | null>(null);
  const [alerts, setAlerts] = useState<Array<{ id: number; camera_name: string; confidence: number; incident_id: string; timestamp: string }>>([]);
  const [unread, setUnread] = useState(0);
  const [currentTime, setCurrentTime] = useState("");
  const [soundEnabled, setSoundEnabled] = useState(true);

  const NAV = [
    { href: "/dashboard", label: t.nav_dashboard,    icon: LayoutDashboard, roles: ["admin", "viewer"] },
    { href: "/search",    label: t.nav_search,       icon: Search,          roles: ["admin", "viewer"] },
    { href: "/incidents", label: t.nav_incidents,    icon: ClipboardList,   roles: ["admin", "viewer"] },
    { href: "/cameras",   label: t.nav_cameras,      icon: Video,           roles: ["admin"] },
    { href: "/test",      label: t.nav_test,         icon: FlaskConical,    roles: ["admin", "viewer"] },
    { href: "/settings",  label: t.nav_settings,     icon: Sliders,         roles: ["admin"] },
  ];

  useEffect(() => {
    const savedSound = localStorage.getItem("sound_enabled");
    if (savedSound !== null) {
      setSoundEnabled(savedSound === "true");
    }
  }, []);

  const playAlertSound = useCallback(() => {
    const isMuted = localStorage.getItem("sound_enabled") === "false";
    if (isMuted) return;

    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        if (ctx.state === "suspended") {
          ctx.resume();
        }
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(587, ctx.currentTime + 0.25);
        gain.gain.setValueAtTime(0.35, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.25);
        return;
      }
    } catch {}

    try {
      const audio = new Audio("/alert.mp3");
      audio.volume = 0.5;
      audio.play().catch(() => {});
    } catch {}
  }, []);

  const toggleSound = () => {
    const nextState = !soundEnabled;
    setSoundEnabled(nextState);
    localStorage.setItem("sound_enabled", String(nextState));

    if (nextState) {
      // Test beep to immediately unlock browser audio autoplay restriction
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.frequency.setValueAtTime(880, ctx.currentTime);
          gain.gain.setValueAtTime(0.15, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + 0.1);
        }
      } catch {}
    }
  };

  useEffect(() => {
    if (pathname === "/" || pathname === "/login") return;
    const stored = localStorage.getItem("user");
    if (!stored) {
      router.push("/login");
      return;
    }
    try {
      setUser(JSON.parse(stored));
    } catch {
      localStorage.removeItem("user");
      router.push("/login");
    }
  }, [router, pathname]);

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

  // รับ Event คำสั่งเคลียร์การแจ้งเตือนของการทดสอบวิดีโอ (เมื่อผู้ใช้กด Pause หรือ Stop ในหน้า /test)
  useEffect(() => {
    const handleClearTestAlerts = () => {
      setAlerts(prev => prev.filter(a => !(a as any).is_test_stream));
    };
    window.addEventListener("clear_test_alerts", handleClearTestAlerts);
    return () => window.removeEventListener("clear_test_alerts", handleClearTestAlerts);
  }, []);

  const handleWsEvent = useCallback((event: WSEvent) => {
    if (event.type === "fight_detected") {
      // หากเหตุการณ์มาจากการทดสอบวิดีโอ (test stream) และผู้ใช้อยู่ที่หน้า /test อยู่แล้ว
      // หน้า /test มีแบนเนอร์แจ้งเตือนเฉพาะของตนเองอยู่แล้ว จึงไม่ต้องแสดง Toast ซ้ำซ้อนที่มุมจอ
      if ((event as any).is_test_stream && pathname === "/test") {
        return;
      }

      const formattedTime = new Date(event.timestamp).toLocaleTimeString("th-TH", { hour12: false });
      const camName = event.camera_name || "ตรวจพบเหตุการณ์";

      setAlerts(prev => {
        // Smart Deduplication: หากมีแถบแจ้งเตือนของกล้อง/วิดีโอนี้อยู่แล้ว ให้อัปเดตข้อมูลในการ์ดเดิมแทนการสร้างการ์ดซ้ำซ้อน
        const existingIndex = prev.findIndex(a => 
          a.camera_name === camName || (event.incident_id && a.incident_id === event.incident_id)
        );

        if (existingIndex >= 0) {
          const updated = [...prev];
          updated[existingIndex] = {
            ...updated[existingIndex],
            confidence: Math.max(updated[existingIndex].confidence, event.confidence),
            timestamp: formattedTime,
            incident_id: event.incident_id || updated[existingIndex].incident_id
          };
          return updated;
        }

        // เพิ่มแถบแจ้งเตือนด้านข้าง (จำกัดสูงสุด 3 การ์ด เพื่อความสบายตา)
        const newAlert = {
          id: Date.now(),
          camera_name: camName,
          confidence: event.confidence,
          incident_id: event.incident_id,
          timestamp: formattedTime,
          is_test_stream: !!(event as any).is_test_stream
        };

        // ซ่อนแถบแจ้งเตือนอัตโนมัติใน 10 วินาที
        setTimeout(() => {
          setAlerts(curr => curr.filter(a => a.id !== newAlert.id));
        }, 10000);

        return [newAlert, ...prev.slice(0, 2)];
      });

      setUnread(u => u + 1);
      playAlertSound();
    }
  }, [playAlertSound, pathname]);

  useWebSocket(handleWsEvent);

  function logout() {
    clearToken();
    localStorage.removeItem("user");
    localStorage.removeItem("token");
    setUser(null);
    router.push("/");
  }

  function dismissAlert(id: number) {
    setAlerts(prev => prev.filter(a => a.id !== id));
  }

  if (pathname === "/" || pathname === "/login") {
    return <>{children}</>;
  }

  // H-02 Fix: ป้องกัน Flash of Unauthenticated Content
  // แสดง Loading แทนการ render Dashboard ก่อนที่จะตรวจสอบ session เสร็จ
  if (!user) {
    return (
      <div className="h-screen flex items-center justify-center bg-white dark:bg-black">
        <div className="flex flex-col items-center gap-3">
          <ShieldAlert className="w-8 h-8 text-red-500 animate-pulse" />
          <span className="text-xs font-mono text-slate-500 dark:text-zinc-500">{t.nav_authenticating}</span>
        </div>
      </div>
    );
  }

  const filteredNav = NAV.filter(n => user && n.roles.includes(user.role));

  return (
    <div className="flex h-screen bg-slate-100 dark:bg-black text-slate-900 dark:text-zinc-100 overflow-hidden font-sans transition-colors duration-200">
      {/* Sidebar */}
      <aside className="w-60 bg-white/95 dark:bg-[#050505] border-r border-slate-200/90 dark:border-zinc-800/80 flex flex-col shrink-0 backdrop-blur-xl z-20 shadow-md shadow-slate-200/30 dark:shadow-none">
        {/* Brand Header */}
        <div className="p-4 border-b border-slate-200/90 dark:border-zinc-800/80">
          <Link href="/dashboard" className="flex items-center gap-3 group cursor-pointer">
            <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-600/40 group-hover:border-red-600 flex items-center justify-center text-red-600 dark:text-red-500 shadow-sm shadow-red-500/10 transition-all">
              <ShieldAlert className="w-5 h-5 group-hover:scale-110 transition-transform" />
            </div>
            <div>
              <div className="font-bold text-sm text-slate-900 dark:text-white group-hover:text-red-600 dark:group-hover:text-red-500 transition-colors tracking-wide">FIGHT DETECTION</div>
              <div className="text-[10px] text-red-600 dark:text-red-500 font-mono tracking-wider uppercase flex items-center gap-1">
                <Activity className="w-3 h-3 animate-pulse" /> SOC MONITORING
              </div>
            </div>
          </Link>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          <div className="text-[10px] font-mono uppercase tracking-widest text-slate-400 dark:text-zinc-500 px-3 mb-2">
            {t.nav_main_ops}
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
                    ? "bg-red-50/90 dark:bg-red-950/50 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-600/50 shadow-sm shadow-red-500/5 font-semibold"
                    : "text-slate-600 dark:text-zinc-400 hover:bg-slate-100/80 dark:hover:bg-zinc-900 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <Icon className={`w-4 h-4 transition-transform group-hover:scale-110 ${isActive ? "text-red-600 dark:text-red-500" : "text-slate-400 dark:text-zinc-500"}`} />
                <span>{item.label}</span>
                {isActive && (
                  <span className="absolute right-2 w-1.5 h-1.5 rounded-full bg-red-600 dark:bg-red-500 shadow-sm shadow-red-500"></span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* User Info & Logout */}
        <div className="p-3 border-t border-slate-200/90 dark:border-zinc-800/80 bg-slate-50/80 dark:bg-zinc-950">
          <div className="flex items-center gap-2.5 px-2 py-1.5 mb-2">
            <div className="w-8 h-8 rounded-lg bg-slate-200/80 dark:bg-zinc-900 border border-slate-300/80 dark:border-zinc-800 flex items-center justify-center text-slate-700 dark:text-zinc-300">
              <User className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-medium text-slate-900 dark:text-white truncate">{user?.username}</div>
              <div className="text-[10px] text-slate-500 dark:text-zinc-400 uppercase font-mono">{user?.role}</div>
            </div>
          </div>
          <button
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs text-slate-600 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl transition-all"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t.nav_logout}</span>
          </button>
        </div>
      </aside>

      {/* Main Container */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Navbar */}
        <header className="h-14 bg-white/90 dark:bg-[#050505] border-b border-slate-200/90 dark:border-zinc-800/80 flex items-center justify-between px-6 shrink-0 backdrop-blur-md z-10 shadow-sm shadow-slate-200/20 dark:shadow-none">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 dark:bg-zinc-950 border border-emerald-200 dark:border-zinc-800 text-[11px] font-mono text-emerald-700 dark:text-emerald-400 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              {t.nav_system_live}
            </div>
            <div className="text-xs font-mono text-slate-500 dark:text-zinc-400 hidden sm:block">
              {currentTime}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Audio Alarm Siren Toggle */}
            <button
              onClick={toggleSound}
              className={`px-2.5 py-1.5 rounded-xl border text-xs transition-all shadow-sm flex items-center gap-1.5 ${
                soundEnabled
                  ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 font-medium"
                  : "bg-slate-100 dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 text-slate-400 dark:text-zinc-500 hover:text-slate-600 dark:hover:text-zinc-300"
              }`}
              title={soundEnabled ? t.nav_siren_on : t.nav_siren_off}
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
              <span className="text-[10px] font-mono font-semibold hidden sm:inline">
                {soundEnabled ? "SIREN ON" : "MUTED"}
              </span>
            </button>

            {/* Language Switcher Button (TH / EN) */}
            <button
              onClick={toggleLanguage}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 hover:text-red-600 dark:hover:text-red-400 transition-all shadow-sm font-mono text-xs"
              title={language === "th" ? "Switch to English (สลับเป็นภาษาอังกฤษ)" : "เปลี่ยนเป็นภาษาไทย (Switch to Thai)"}
            >
              <Languages className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
              <span className={language === "th" ? "text-red-600 dark:text-red-400 font-bold" : "text-slate-400"}>TH</span>
              <span className="text-slate-300 dark:text-zinc-700">/</span>
              <span className={language === "en" ? "text-red-600 dark:text-red-400 font-bold" : "text-slate-400"}>EN</span>
            </button>

            {/* Theme Toggle Button */}
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 hover:text-amber-500 dark:hover:text-amber-400 transition-all shadow-sm"
              title={theme === "dark" ? t.theme_light : t.theme_dark}
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notification Bell Button */}
            <button
              onClick={() => setUnread(0)}
              className="relative p-2 rounded-xl bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white transition-all shadow-sm"
              title={t.nav_notifications}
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
        <main className="flex-1 overflow-auto p-6 bg-slate-100/70 dark:bg-black text-slate-900 dark:text-zinc-100 transition-colors duration-200">
          {children}
        </main>
      </div>

      {/* Alert Banner Container (Crimson SOC Banners) */}
      <div className="fixed top-16 right-6 z-[9999] pointer-events-auto space-y-3 max-w-sm">
        {alerts.map(alert => (
          <div
            key={alert.id}
            className="bg-white/95 dark:bg-slate-900/90 backdrop-blur-xl border border-red-500/50 rounded-2xl p-4 shadow-xl shadow-red-500/10 dark:shadow-red-950/60 animate-in slide-in-from-right duration-300 relative overflow-hidden"
          >
            <div className="absolute top-0 left-0 bottom-0 w-1.5 bg-red-600"></div>

            <div className="flex items-start justify-between gap-2 pl-2">
              <div className="flex items-center gap-2 text-red-600 dark:text-red-400 font-bold text-xs">
                <AlertTriangle className="w-4 h-4 animate-bounce" />
                <span>{t.alert_fight_detected}</span>
              </div>
              <button
                onClick={() => dismissAlert(alert.id)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="mt-2 pl-2 space-y-1 text-xs">
              <div className="text-slate-900 dark:text-slate-200 font-medium">{alert.camera_name}</div>
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                <span>{t.alert_confidence}</span>
                <span className="text-red-600 dark:text-red-400 font-bold">{(alert.confidence * 100).toFixed(1)}%</span>
              </div>
              <div className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">{alert.timestamp}</div>
            </div>

            <div className="mt-3 pl-2">
              <Link
                href={`/incidents/${alert.incident_id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 font-medium transition-colors"
              >
                <span>{t.alert_view_incident}</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
